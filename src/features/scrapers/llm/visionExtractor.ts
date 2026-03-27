import puppeteer from "puppeteer";
import { anthropic } from "./client";
import type { JobListing, SiteSource } from "@/shared/types/job";

const MODEL = process.env.LLM_VISION_MODEL ?? "claude-sonnet-4-6";

const VISION_PROMPT = `This is a screenshot of a Korean job search results page.
Extract all visible job listings and return ONLY a valid JSON array. No explanation, no markdown fences.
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

export async function extractJobsFromScreenshot(
  url: string,
  site: SiteSource,
  keyword: string
): Promise<JobListing[]> {
  let screenshotBuffer: Buffer;

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });
    // Wait a bit for JS-rendered content
    await new Promise((r) => setTimeout(r, 3000));
    screenshotBuffer = (await page.screenshot({ type: "jpeg", quality: 80 })) as Buffer;
  } finally {
    await browser.close();
  }

  const base64 = screenshotBuffer.toString("base64");

  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/jpeg", data: base64 },
          },
          {
            type: "text",
            text: `Site: ${site}\nKeyword: ${keyword}\n\n${VISION_PROMPT}`,
          },
        ],
      },
    ],
  });

  const raw =
    message.content[0].type === "text" ? message.content[0].text : "";

  let parsed: unknown[];
  try {
    const jsonStr = raw.replace(/^```[\w]*\n?/, "").replace(/\n?```$/, "");
    parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed)) return [];
  } catch {
    console.error("[LLM vision] Failed to parse JSON:", raw.slice(0, 200));
    return [];
  }

  const now = new Date().toISOString();
  return parsed
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item, i) => ({
      id: `${site}-llm-vision-${Date.now()}-${i}`,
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
      parseMethod: "llm-vision" as const,
    }))
    .filter((j) => j.title && j.company);
}
