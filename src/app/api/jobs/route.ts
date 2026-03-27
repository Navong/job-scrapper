import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Job } from "@/generated/prisma/client";
import type { JobListing, SiteSource, ParseMethod } from "@/shared/types/job";

export async function PATCH(req: NextRequest) {
  let body: JobListing & { saved: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }
  const shared = {
    source: body.source,
    title: body.title,
    company: body.company,
    location: body.location ?? null,
    experience: body.experience ?? null,
    salary: body.salary ?? null,
    deadline: body.deadline ?? null,
    tags: JSON.stringify(body.tags ?? []),
    postedAt: body.postedAt ?? null,
    parseMethod: body.parseMethod ?? "selector",
    saved: body.saved,
  };
  const job = await prisma.job.upsert({
    where: { url: body.url },
    update: { saved: body.saved },
    create: { url: body.url, ...shared },
  });
  return NextResponse.json({ saved: job.saved });
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const source = searchParams.get("source") as SiteSource | null;
  const keyword = searchParams.get("keyword");
  const savedOnly = searchParams.get("saved") === "true";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(50, parseInt(searchParams.get("limit") ?? "20", 10));
  const skip = (page - 1) * limit;

  const where = {
    ...(source ? { source } : {}),
    ...(savedOnly ? { saved: true } : {}),
    ...(keyword
      ? {
          OR: [
            { title: { contains: keyword } },
            { company: { contains: keyword } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      orderBy: { scrapedAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  const jobs: JobListing[] = rows.map((row: Job) => ({
    id: row.id,
    source: row.source as SiteSource,
    title: row.title,
    company: row.company,
    location: row.location,
    experience: row.experience,
    salary: row.salary,
    deadline: row.deadline,
    tags: JSON.parse(row.tags || "[]") as string[],
    url: row.url,
    postedAt: row.postedAt,
    scrapedAt: row.scrapedAt.toISOString(),
    parseMethod: row.parseMethod as ParseMethod,
    saved: row.saved,
  }));

  return NextResponse.json({ jobs, total, page, limit });
}
