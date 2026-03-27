import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { anthropic } from "@/features/scrapers/llm/client";

const INSIGHTS_PROMPT = `다음은 지원자가 저장한 채용공고들의 요약입니다. 한국어로 간결하게 답하세요.

## 추천 포트폴리오 프로젝트
이 포지션들에 맞는 프로젝트 3~5개를 제안하세요.
각 프로젝트: **제목** — 핵심 기술 스택, 왜 이 공고들에 어필되는지 한 줄.

## 우선 개선 역량
공고에서 반복 요구되는 기술/경험 중 집중해야 할 것들을 우선순위 순으로 나열하세요.`;

export async function GET() {
  const jobs = await prisma.job.findMany({
    where: { saved: true, summary: { not: null } },
    select: { title: true, company: true, summary: true },
  });

  if (jobs.length === 0) {
    return NextResponse.json({ error: "no_summaries" }, { status: 400 });
  }

  const context = jobs
    .map((j, i) => `### ${i + 1}. ${j.title} @ ${j.company}\n${j.summary}`)
    .join("\n\n---\n\n");

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1200,
    messages: [
      {
        role: "user",
        content: `${INSIGHTS_PROMPT}\n\n--- 저장된 채용공고 요약 ---\n\n${context}`,
      },
    ],
  });

  const insights = message.content[0].type === "text" ? message.content[0].text : "";
  return NextResponse.json({ insights, jobCount: jobs.length });
}
