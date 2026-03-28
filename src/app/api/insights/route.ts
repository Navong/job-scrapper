import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { connectDB } from "@/lib/mongoose";
import { Job } from "@/lib/models/Job";
import { InsightsCache } from "@/lib/models/InsightsCache";
import { anthropic } from "@/features/scrapers/llm/client";

function getErrorInfo(e: unknown): { name: string; message: string } {
  if (e instanceof Error) return { name: e.name, message: e.message };
  return { name: "UnknownError", message: String(e) };
}

const INSIGHTS_PROMPT = `다음은 지원자가 저장한 채용공고들의 요약입니다. 한국어로 간결하게 답하세요.

## 추천 포트폴리오 프로젝트
이 포지션들에 맞는 프로젝트 3~5개를 제안하세요.
각 프로젝트: **제목** — 핵심 기술 스택, 왜 이 공고들에 어필되는지 한 줄.

## 우선 개선 역량
공고에서 반복 요구되는 기술/경험 중 집중해야 할 것들을 우선순위 순으로 나열하세요.`;

function computeFingerprint(
  jobs: {
    url: string;
    title?: string | null;
    company?: string | null;
    tags?: string | null;
    experience?: string | null;
    location?: string | null;
    summary?: string | null;
  }[]
) {
  const sorted = [...jobs].sort((a, b) => a.url.localeCompare(b.url));
  const raw = sorted
    .map(
      (j) =>
        [
          j.url,
          j.title ?? "",
          j.company ?? "",
          j.tags ?? "",
          j.experience ?? "",
          j.location ?? "",
          j.summary ?? "",
        ].join("::")
    )
    .join("|");
  return createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

export async function GET(req: NextRequest) {
  const force = req.nextUrl.searchParams.get("force") === "true";

  await connectDB();

  const jobs = await Job.find({ saved: true })
    .select("url title company tags experience location summary scrapedAt")
    .sort({ scrapedAt: -1 })
    .lean();

  if (jobs.length === 0) {
    return NextResponse.json({ error: "no_saved_jobs" }, { status: 400 });
  }

  // Only use jobs that already have summaries (generated on save)
  const summarizedJobs = jobs.filter((j) => (j.summary ?? "").trim().length > 0);

  if (summarizedJobs.length === 0) {
    return NextResponse.json({ error: "no_summaries" }, { status: 400 });
  }

  const fingerprint = computeFingerprint(summarizedJobs);

  if (!force) {
    const cached = await InsightsCache.findOne({ key: "singleton" }).lean();
    if (cached?.fingerprint === fingerprint) {
      return NextResponse.json({
        insights: cached.insights,
        jobCount: cached.jobCount,
        cached: true,
      });
    }
  }

  // Keep prompt bounded; prefer latest jobs (already sorted desc)
  const MAX_JOBS = 30;
  const picked = summarizedJobs.slice(0, MAX_JOBS);

  const context = picked
    .map((j, i) => {
      const summary = (j.summary ?? "").trim();
      return `### ${i + 1}. ${j.title ?? ""} @ ${j.company ?? ""}\n${summary}`;
    })
    .join("\n\n---\n\n");

  const userContent = `${INSIGHTS_PROMPT}\n\n--- 저장된 채용공고 요약 (${picked.length}/${summarizedJobs.length}) ---\n\n${context}`;

  let message: Awaited<ReturnType<typeof anthropic.messages.create>>;
  try {
    message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1200,
      messages: [
        {
          role: "user",
          content: userContent,
        },
      ],
    });
  } catch (e) {
    const err = getErrorInfo(e);
    console.error("[Insights] Anthropic call failed:", err);
    throw e;
  }

  const insights = message.content[0].type === "text" ? message.content[0].text : "";

  await InsightsCache.findOneAndUpdate(
    { key: "singleton" },
    { key: "singleton", fingerprint, insights, jobCount: summarizedJobs.length },
    { upsert: true, new: true }
  );

  return NextResponse.json({ insights, jobCount: summarizedJobs.length, cached: false });
}
