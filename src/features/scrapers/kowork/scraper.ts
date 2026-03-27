import { httpClient } from "../httpClient";
import { rateLimiter } from "../rateLimiter";
import { parseKoworkNextData } from "./nextDataParser";
import { KOWORK } from "./selectors";
import { extractJobsFromText } from "../llm/textExtractor";
import { extractJobsFromScreenshot } from "../llm/visionExtractor";
import type { ScraperResponse, SearchParams } from "@/shared/types/job";

const DOMAIN = "kowork.kr";

export async function scrapeKowork(
  params: SearchParams
): Promise<ScraperResponse> {
  const { page = 1 } = params;
  // Kowork: always fetch IT category, keyword is ignored
  const url = KOWORK.SEARCH_URL;

  try {
    await rateLimiter.throttle(DOMAIN);
    const { data: html } = await httpClient.get<string>(url);

    // Tier 1: parse initialJobPosts from RSC flight data
    const jobs = parseKoworkNextData(html);
    if (jobs && jobs.length > 0) {
      return { site: "kowork", jobs, totalCount: jobs.length, page, error: null };
    }

    console.warn("[Kowork] RSC parse yielded 0 results, trying LLM text");

    // Tier 2: LLM text
    if (process.env.ANTHROPIC_API_KEY) {
      const llmJobs = await extractJobsFromText(html, "kowork", "IT jobs");
      if (llmJobs.length > 0) {
        return { site: "kowork", jobs: llmJobs, totalCount: null, page, error: null };
      }

      console.warn("[Kowork] LLM text yielded 0 results, trying vision");

      // Tier 3: Puppeteer vision
      const visionJobs = await extractJobsFromScreenshot(url, "kowork", "IT jobs");
      if (visionJobs.length > 0) {
        return { site: "kowork", jobs: visionJobs, totalCount: null, page, error: null };
      }
    }

    return {
      site: "kowork",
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
    return { site: "kowork", jobs: [], totalCount: null, page, error: { code, message: msg } };
  }
}
