import * as cheerio from "cheerio";
import { SARAMIN } from "./selectors";
import type { JobListing } from "@/shared/types/job";

export function parseSaraminHtml(html: string): {
  jobs: JobListing[];
  totalCount: number | null;
} {
  const $ = cheerio.load(html);
  const now = new Date().toISOString();
  const jobs: JobListing[] = [];

  $(SARAMIN.JOB_ITEM).each((_, el) => {
    const $el = $(el);

    const titleEl = $el.find(SARAMIN.TITLE);
    const title = titleEl.text().trim();
    if (!title) return;

    const company = $el.find(SARAMIN.COMPANY).text().trim();

    const linkHref = titleEl.attr("href") ?? "";
    const url = linkHref.startsWith("http")
      ? linkHref
      : `${SARAMIN.BASE_URL}${linkHref}`;

    // conditions: [location, experience, education, employment_type, salary]
    const conditions: string[] = [];
    $el.find(SARAMIN.CONDITIONS).each((_, span) => {
      conditions.push($(span).text().trim());
    });

    const location = conditions[0] || null;
    const experience = conditions[1] || null;
    const salary = conditions[4] || null;

    const deadline = $el.find(SARAMIN.DEADLINE).text().trim() || null;

    const tags: string[] = [];
    $el.find(SARAMIN.TAGS).each((_, tag) => {
      const t = $(tag).text().trim();
      if (t) tags.push(t);
    });

    jobs.push({
      id: `saramin-${Buffer.from(url).toString("base64").slice(0, 16)}`,
      source: "saramin",
      title,
      company,
      location,
      experience,
      salary,
      deadline,
      tags,
      url,
      postedAt: null,
      scrapedAt: now,
      parseMethod: "selector",
    });
  });

  const totalText = $(SARAMIN.TOTAL_COUNT).text().replace(/[^0-9]/g, "");
  const totalCount = totalText ? parseInt(totalText, 10) : null;

  return { jobs, totalCount };
}
