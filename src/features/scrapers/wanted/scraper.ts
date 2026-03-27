import { rateLimiter } from "../rateLimiter";
import { fetchWantedApi } from "./apiClient";
import { extractJobsFromScreenshot } from "../llm/visionExtractor";
import { WANTED } from "./selectors";
import type { ScraperResponse, SearchParams } from "@/shared/types/job";

const DOMAIN = "www.wanted.co.kr";

export async function scrapeWanted(params: SearchParams): Promise<ScraperResponse> {
  const { keyword, page = 1 } = params;

  try {
    await rateLimiter.throttle(DOMAIN);

    // Tier 1: JSON API
    const { jobs, totalCount } = await fetchWantedApi(keyword, page);
    if (jobs.length > 0) {
      return { site: "wanted", jobs, totalCount, page, error: null };
    }

    console.warn("[Wanted] API returned 0 results, trying LLM vision");

    // Tier 2: LLM vision (Wanted is a React SPA — text scraping won't work)
    const searchUrl = `${WANTED.BASE_URL}/search?query=${encodeURIComponent(keyword)}&search_method=direct&tab=position`;
    const visionJobs = await extractJobsFromScreenshot(searchUrl, "wanted", keyword);
    if (visionJobs.length > 0) {
      return { site: "wanted", jobs: visionJobs, totalCount: null, page, error: null };
    }

    return {
      site: "wanted",
      jobs: [],
      totalCount: null,
      page,
      error: { code: "PARSE_ERROR", message: "No job listings found" },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code =
      msg.includes("429") ? "RATE_LIMITED"
      : msg.includes("401") || msg.includes("403") ? "AUTH_ERROR"
      : msg.includes("ECONNREFUSED") || msg.includes("timeout") ? "NETWORK_ERROR"
      : "UNKNOWN";
    return { site: "wanted", jobs: [], totalCount: null, page, error: { code, message: msg } };
  }
}
