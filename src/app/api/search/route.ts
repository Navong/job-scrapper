import { NextRequest, NextResponse } from "next/server";
import { scrapeJobKorea } from "@/features/scrapers/jobkorea/scraper";
import { scrapeSaramin } from "@/features/scrapers/saramin/scraper";
import { scrapeKowork } from "@/features/scrapers/kowork/scraper";
import { scrapeWanted } from "@/features/scrapers/wanted/scraper";
import { scraperCache } from "@/features/scrapers/cache";
import { prisma } from "@/lib/prisma";
import type {
  SearchParams,
  SiteSource,
  ScraperResponse,
  AggregatedResults,
  JobListing,
} from "@/shared/types/job";

const scrapers: Record<SiteSource, (params: SearchParams) => Promise<ScraperResponse>> = {
  jobkorea: scrapeJobKorea,
  saramin: scrapeSaramin,
  kowork: scrapeKowork,
  wanted: scrapeWanted,
};

async function upsertJobs(jobs: JobListing[]) {
  await Promise.all(
    jobs.filter((job) => job.url).map((job) =>
      prisma.job.upsert({
        where: { url: job.url },
        update: {
          title: job.title,
          company: job.company,
          location: job.location,
          experience: job.experience,
          salary: job.salary,
          deadline: job.deadline,
          tags: JSON.stringify(job.tags),
          postedAt: job.postedAt,
          scrapedAt: new Date(),
          parseMethod: job.parseMethod,
        },
        create: {
          source: job.source,
          title: job.title,
          company: job.company,
          location: job.location,
          experience: job.experience,
          salary: job.salary,
          deadline: job.deadline,
          tags: JSON.stringify(job.tags),
          url: job.url,
          postedAt: job.postedAt,
          parseMethod: job.parseMethod,
        },
      }).catch(() => null) // skip URL conflicts silently
    )
  );
}

export async function POST(req: NextRequest) {
  let params: SearchParams;
  try {
    params = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!params.keyword?.trim()) {
    return NextResponse.json({ error: "keyword is required" }, { status: 400 });
  }
  if (!Array.isArray(params.sites) || params.sites.length === 0) {
    return NextResponse.json({ error: "sites array is required" }, { status: 400 });
  }

  const page = params.page ?? 1;

  const scraperPromises = params.sites.map(async (site) => {
    const cacheKey = scraperCache.buildKey(site, params.keyword, page);
    const cached = scraperCache.get(cacheKey);
    if (cached) return cached;

    const scraper = scrapers[site];
    if (!scraper) return null;

    const result = await scraper({ ...params, page });
    scraperCache.set(cacheKey, result);
    return result;
  });

  const settled = await Promise.allSettled(scraperPromises);
  const results: ScraperResponse[] = settled
    .map((s, i) => {
      if (s.status === "fulfilled" && s.value) return s.value;
      return {
        site: params.sites[i],
        jobs: [] as [],
        totalCount: null,
        page,
        error: {
          code: "UNKNOWN" as const,
          message: s.status === "rejected" ? String(s.reason) : "No scraper found",
        },
      };
    });

  // Persist all successfully scraped jobs
  const allJobs = results.flatMap((r) => r.jobs);
  if (allJobs.length > 0) {
    upsertJobs(allJobs).catch((e) => console.error("[DB upsert error]", e));
  }

  const response: AggregatedResults = {
    results,
    searchedAt: new Date().toISOString(),
    keyword: params.keyword,
  };

  return NextResponse.json(response);
}
