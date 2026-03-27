import * as cheerio from "cheerio";
import { anthropic } from "./client";
import type { JobListing, SiteSource } from "@/shared/types/job";

const MODEL = process.env.LLM_TEXT_MODEL ?? "claude-haiku-4-5-20251001";

const SYSTEM_PROMPT = `You are a Korean job listing data extractor.
Given the text content of a job search results page, extract all visible job listings.
Return ONLY a valid JSON array. No explanation, no markdown, no code fences.
Each object must follow this shape (use null if not visible):
{
  "title": string,
  "company": string,
  "location": string | null,
  "experience": string | null,
  "salary": string | null,
  "deadline": string | null,
  "tags": string[],
  "url": string | null
}`;

function stripHtml(html: string): string {
  const $ = cheerio.load(html);
  // Remove scripts, styles, nav, footer
  $("script, style, nav, footer, header, aside, noscript").remove();
  return $("body").text().replace(/\s+/g, " ").trim().slice(0, 12000);
}

export async function extractJobsFromText(
  html: string,
  site: SiteSource,
  keyword: string
): Promise<JobListing[]> {
  const text = stripHtml(html);

  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Site: ${site}\nKeyword: ${keyword}\n\nPage content:\n${text}`,
      },
    ],
  });

  const raw =
    message.content[0].type === "text" ? message.content[0].text : "";

  let parsed: unknown[];
  try {
    // Strip any accidental markdown fences
    const jsonStr = raw.replace(/^```[\w]*\n?/, "").replace(/\n?```$/, "");
    parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed)) return [];
  } catch {
    console.error("[LLM text] Failed to parse JSON:", raw.slice(0, 200));
    return [];
  }

  const now = new Date().toISOString();
  return parsed
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item, i) => ({
      id: `${site}-llm-text-${Date.now()}-${i}`,
      source: site,
      title: String(item.title ?? ""),
      company: String(item.company ?? ""),
      location: item.location ? String(item.location) : null,
      experience: item.experience ? String(item.experience) : null,
      salary: item.salary ? String(item.salary) : null,
      deadline: item.deadline ? String(item.deadline) : null,
      tags: Array.isArray(item.tags) ? (item.tags as string[]).map(String) : [],
      url: item.url ? String(item.url) : "",
      postedAt: null,
      scrapedAt: now,
      parseMethod: "llm-text" as const,
    }))
    .filter((j) => j.title && j.company);
}
