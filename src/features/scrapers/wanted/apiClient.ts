import { WANTED } from "./selectors";
import type { JobListing } from "@/shared/types/job";

interface WantedJob {
  id: number;
  position: string;
  company_name: string | null;
  company: { name: string } | null;
  address: { location?: string; district?: string } | null;
  due_time: string | null;
  reward: { formatted_total?: string } | null;
  tags: { title: string }[];
  experience_level: { min: number; max: number; name?: string } | null;
}

interface WantedApiResponse {
  data: WantedJob[];
  links: { next?: string };
  meta: { total?: number };
}

export async function fetchWantedApi(
  keyword: string,
  page: number
): Promise<{ jobs: JobListing[]; totalCount: number | null }> {
  const offset = (page - 1) * 20;
  const url = WANTED.API_URL
    .replace("{keyword}", encodeURIComponent(keyword))
    .replace("{offset}", String(offset));

  const res = await fetch(url, {
    headers: {
      "Accept": "application/json, text/plain, */*",
      "Accept-Language": "ko-KR,ko;q=0.9",
      "Referer": "https://www.wanted.co.kr/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "x-wanted-locale": "ko",
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Wanted API ${res.status}: ${body.slice(0, 200)}`);
  }
  const json: WantedApiResponse = await res.json();

  const jobs: JobListing[] = (json.data ?? []).map((item) => {
    const expName = item.experience_level?.name;
    const experience = expName && expName !== "경력무관" ? expName : null;

    return {
      id: String(item.id),
      source: "wanted" as const,
      title: item.position,
      company: item.company?.name ?? item.company_name ?? "",
      location: item.address?.location ?? null,
      experience,
      salary: item.reward?.formatted_total ?? null,
      deadline: item.due_time ? item.due_time.slice(0, 10) : null,
      tags: item.tags?.map((t) => t.title) ?? [],
      url: WANTED.JOB_URL.replace("{id}", String(item.id)),
      postedAt: null,
      scrapedAt: new Date().toISOString(),
      parseMethod: "selector" as const,
    };
  });

  return { jobs, totalCount: json.meta?.total ?? null };
}
