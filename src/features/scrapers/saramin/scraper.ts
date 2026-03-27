import { httpClient } from "../httpClient";
import { rateLimiter } from "../rateLimiter";
import { parseSaraminHtml } from "./htmlParser";
import { fetchSaraminApi } from "./apiClient";
import { SARAMIN } from "./selectors";
import { extractJobsFromText } from "../llm/textExtractor";
import { extractJobsFromScreenshot } from "../llm/visionExtractor";
import type { ScraperResponse, SearchParams } from "@/shared/types/job";

const DOMAIN = "www.saramin.co.kr";

export async function scrapeSaramin(
  params: SearchParams
): Promise<ScraperResponse> {
  const { keyword, page = 1 } = params;

  try {
    // Use official API if key is set
    if (process.env.SARAMIN_API_KEY) {
      await rateLimiter.throttle("oapi.saramin.co.kr");
      const { jobs, totalCount } = await fetchSaraminApi(keyword, page);
      if (jobs.length > 0) {
        return { site: "saramin", jobs, totalCount, page, error: null };
      }
    }

    const url = SARAMIN.SEARCH_URL
      .replace("{keyword}", encodeURIComponent(keyword))
      .replace("{page}", String(page));

    await rateLimiter.throttle(DOMAIN);
    const { data: html } = await httpClient.get<string>(url);

    // Tier 1: CSS selectors
    const { jobs, totalCount } = parseSaraminHtml(html);
    if (jobs.length > 0) {
      return { site: "saramin", jobs, totalCount, page, error: null };
    }

    console.warn("[Saramin] Selector parse yielded 0 results, trying LLM text");

    // Tier 2: LLM text
    if (process.env.ANTHROPIC_API_KEY) {
      const llmJobs = await extractJobsFromText(html, "saramin", keyword);
      if (llmJobs.length > 0) {
        return { site: "saramin", jobs: llmJobs, totalCount: null, page, error: null };
      }

      console.warn("[Saramin] LLM text yielded 0 results, trying LLM vision");

      // Tier 3: LLM vision
      const visionJobs = await extractJobsFromScreenshot(url, "saramin", keyword);
      if (visionJobs.length > 0) {
        return { site: "saramin", jobs: visionJobs, totalCount: null, page, error: null };
      }
    }

    return {
      site: "saramin",
      jobs: [],
      totalCount: null,
      page,
      error: { code: "PARSE_ERROR", message: "No job listings found on page" },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code =
      msg.includes("429") ? "RATE_LIMITED"
      : msg.includes("401") || msg.includes("403") ? "AUTH_ERROR"
      : msg.includes("ECONNREFUSED") || msg.includes("timeout") ? "NETWORK_ERROR"
      : "UNKNOWN";
    return { site: "saramin", jobs: [], totalCount: null, page, error: { code, message: msg } };
  }
}
