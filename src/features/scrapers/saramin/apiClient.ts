import { httpClient } from "../httpClient";
import { SARAMIN } from "./selectors";
import type { JobListing } from "@/shared/types/job";

interface SaraminApiJob {
  id: string;
  url: string;
  active: number;
  company: { detail: { href: string; name: string } };
  position: {
    title: string;
    location: { name: string };
    "job-type": { name: string };
    experience_level: { name: string };
    required_education_level: { name: string };
  };
  salary: { name: string };
  "opening-timestamp": number;
  "expiration-timestamp": number;
  "keyword-code"?: string;
}

interface SaraminApiResponse {
  jobs: {
    count: number;
    total: string;
    job: SaraminApiJob[];
  };
}

export async function fetchSaraminApi(
  keyword: string,
  page: number
): Promise<{ jobs: JobListing[]; totalCount: number | null }> {
  const apiKey = process.env.SARAMIN_API_KEY!;
  const params = new URLSearchParams({
    "access-key": apiKey,
    keywords: keyword,
    start: String((page - 1) * 20),
    count: "20",
    sort: "pd",
  });

  const { data } = await httpClient.get<SaraminApiResponse>(
    `${SARAMIN.API_BASE}?${params}`,
    { headers: { Accept: "application/json" } }
  );

  const now = new Date().toISOString();
  const jobs: JobListing[] = (data.jobs?.job ?? []).map((item) => ({
    id: `saramin-${item.id}`,
    source: "saramin" as const,
    title: item.position?.title ?? "",
    company: item.company?.detail?.name ?? "",
    location: item.position?.location?.name ?? null,
    experience: item.position?.experience_level?.name ?? null,
    salary: item.salary?.name ?? null,
    deadline: item["expiration-timestamp"]
      ? new Date(item["expiration-timestamp"] * 1000).toLocaleDateString("ko-KR")
      : null,
    tags: item["keyword-code"] ? item["keyword-code"].split(",") : [],
    url: item.url ?? "",
    postedAt: item["opening-timestamp"]
      ? new Date(item["opening-timestamp"] * 1000).toISOString()
      : null,
    scrapedAt: now,
    parseMethod: "selector" as const,
  }));

  return { jobs, totalCount: parseInt(data.jobs?.total ?? "0", 10) || null };
}
