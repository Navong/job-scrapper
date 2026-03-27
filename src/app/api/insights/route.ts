import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { anthropic } from "@/features/scrapers/llm/client";

const INSIGHTS_PROMPT = `당신은 채용 전문가이자 커리어 코치입니다. 아래 저장된 채용공고 요약들을 꼼꼼히 분석하여 지원자에게 실질적인 인사이트를 한국어로 제공하세요.

---

## 📊 공고 트렌드 요약
저장된 공고들에서 공통적으로 요구하는 기술 스택, 도메인, 경력 수준을 2~3줄로 요약하세요.

## 🛠 우선 개선 역량 (TOP 5)
공고 전반에서 반복 언급된 기술/경험을 중요도 순으로 나열하세요.
각 항목: **기술명** — 몇 개 공고에서 요구됐는지, 왜 중요한지 한 줄.

## 🚀 추천 포트폴리오 프로젝트
이 공고들에 실제로 어필될 수 있는 프로젝트 4~5개를 구체적으로 제안하세요.
각 프로젝트:
- **프로젝트명**: 무엇을 만드는지 한 줄
- **기술 스택**: 사용할 주요 기술
- **어필 포인트**: 어떤 공고의 어떤 요구사항을 충족하는지
- **핵심 구현 포인트**: 차별화를 위해 반드시 포함할 기능 2~3가지

## 📅 단기 학습 로드맵 (4주)
지금 당장 시작할 수 있는 4주 플랜을 주차별로 제시하세요.
1주차 / 2주차 / 3주차 / 4주차 형식으로 각 주에 집중할 내용 1~2가지.

## ⚠️ 주의사항
지원 시 주의해야 할 점이나 공고들에서 공통적으로 강조하는 우대사항 중 아직 준비되지 않았을 수 있는 부분을 솔직하게 짚어주세요.`;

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
    max_tokens: 2500,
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
