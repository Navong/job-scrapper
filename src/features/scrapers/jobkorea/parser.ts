import * as cheerio from "cheerio";
import { JOBKOREA } from "./selectors";
import type { JobListing } from "@/shared/types/job";

export function parseJobKoreaHtml(html: string): {
  jobs: JobListing[];
  totalCount: number | null;
} {
  const $ = cheerio.load(html);
  const now = new Date().toISOString();
  const jobs: JobListing[] = [];

  $(JOBKOREA.JOB_ITEM).each((_, el) => {
    const $el = $(el);

    const title = $el.find(JOBKOREA.TITLE).first().text().trim();
    if (!title) return;

    const company = $el.find(JOBKOREA.COMPANY).first().text().trim();

    // Extract job URL from anchor tag
    const linkHref = $el.find(JOBKOREA.LINK).first().attr("href") ?? "";
    const url = linkHref.startsWith("http")
      ? linkHref
      : linkHref
      ? `${JOBKOREA.BASE_URL}${linkHref}`
      : "";

    // Chips contain location and category info
    const chips: string[] = [];
    $el.find(JOBKOREA.CHIPS).each((_, chip) => {
      const t = $(chip).text().trim();
      if (t) chips.push(t);
    });

    // First chip is typically location, rest are tags
    const location = chips[0] ?? null;
    const tags = chips.slice(1);

    const experience = $el.find(JOBKOREA.EXPERIENCE).first().text().trim() || null;
    const deadline = $el.find(JOBKOREA.DEADLINE).first().text().trim() || null;

    jobs.push({
      id: `jobkorea-${Buffer.from(url || title).toString("base64").slice(0, 16)}`,
      source: "jobkorea",
      title,
      company,
      location,
      experience,
      salary: null,
      deadline,
      tags,
      url,
      postedAt: null,
      scrapedAt: now,
      parseMethod: "selector",
    });
  });

  return { jobs, totalCount: null };
}
