import { KOWORK } from "./selectors";
import type { JobListing } from "@/shared/types/job";

interface KoworkRawJob {
  id: string | number;
  title?: string;
  deadline?: number; // unix ms
  workPlace?: { address?: string };
  employmentType?: string;
  jobCategory?: string;
  corporation?: { name?: string };
  publishedAt?: number; // unix ms
}

const EMPLOYMENT_LABELS: Record<string, string> = {
  FULL_TIME: "정규직",
  PART_TIME: "파트타임",
  INTERN: "인턴",
  CONTRACT: "계약직",
  FREELANCE: "프리랜서",
};

function msToDateString(ms: number): string {
  return new Date(ms).toISOString().split("T")[0];
}

export function parseKoworkNextData(html: string): JobListing[] | null {
  // Kowork uses Next.js App Router RSC flight format.
  // Job data is serialised as escaped JSON inside __next_f.push([1,"..."]) chunks.
  // Extract each __next_f.push([1,"..."]) payload
  const chunkRe = /self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g;
  const chunks: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = chunkRe.exec(html)) !== null) {
    chunks.push(m[1]);
  }

  for (const chunk of chunks) {
    if (!chunk.includes("initialJobPosts")) continue;

    let unescaped: string;
    try {
      unescaped = JSON.parse(`"${chunk}"`);
    } catch {
      continue;
    }

    const match = unescaped.match(/"initialJobPosts":(\[[\s\S]*?\])(?:,"[a-z]|\})/);
    if (!match) continue;

    let rawJobs: KoworkRawJob[];
    try {
      rawJobs = JSON.parse(match[1]);
    } catch {
      continue;
    }

    const now = new Date().toISOString();
    return rawJobs.map((raw) => {
      const id = String(raw.id);
      const experience = raw.employmentType
        ? (EMPLOYMENT_LABELS[raw.employmentType] ?? raw.employmentType)
        : null;
      const tags = raw.jobCategory ? [raw.jobCategory] : [];

      return {
        id: `kowork-${id}`,
        source: "kowork" as const,
        title: raw.title ?? "",
        company: raw.corporation?.name ?? "",
        location: raw.workPlace?.address ?? null,
        experience,
        salary: null,
        deadline: raw.deadline ? msToDateString(raw.deadline) : null,
        tags,
        url: KOWORK.JOB_URL(id),
        postedAt: raw.publishedAt ? msToDateString(raw.publishedAt) : null,
        scrapedAt: now,
        parseMethod: "selector" as const,
      };
    }).filter((j) => j.title && j.company);
  }

  return null;
}
