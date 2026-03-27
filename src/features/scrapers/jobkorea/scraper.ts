import { httpClient } from "../httpClient";
import { rateLimiter } from "../rateLimiter";
import { parseJobKoreaHtml } from "./parser";
import { JOBKOREA } from "./selectors";
import { extractJobsFromText } from "../llm/textExtractor";
import { extractJobsFromScreenshot } from "../llm/visionExtractor";
import type { ScraperResponse, SearchParams } from "@/shared/types/job";

const DOMAIN = "www.jobkorea.co.kr";

export async function scrapeJobKorea(
  params: SearchParams
): Promise<ScraperResponse> {
  const { keyword, page = 1 } = params;
  const url = JOBKOREA.SEARCH_URL.replace("{keyword}", encodeURIComponent(keyword)).replace(
    "{page}",
    String(page)
  );

  try {
    await rateLimiter.throttle(DOMAIN);
    const { data: html } = await httpClient.get<string>(url);

    // Tier 1: CSS selectors
    const { jobs, totalCount } = parseJobKoreaHtml(html);
    if (jobs.length > 0) {
      return { site: "jobkorea", jobs, totalCount, page, error: null };
    }

    console.warn("[JobKorea] Selector parse yielded 0 results, trying LLM text");

    // Tier 2: LLM text
    if (process.env.ANTHROPIC_API_KEY) {
      const llmJobs = await extractJobsFromText(html, "jobkorea", keyword);
      if (llmJobs.length > 0) {
        return { site: "jobkorea", jobs: llmJobs, totalCount: null, page, error: null };
      }

      console.warn("[JobKorea] LLM text yielded 0 results, trying LLM vision");

      // Tier 3: LLM vision
      const visionJobs = await extractJobsFromScreenshot(url, "jobkorea", keyword);
      if (visionJobs.length > 0) {
        return { site: "jobkorea", jobs: visionJobs, totalCount: null, page, error: null };
      }
    }

    return {
      site: "jobkorea",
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
    return { site: "jobkorea", jobs: [], totalCount: null, page, error: { code, message: msg } };
  }
}
