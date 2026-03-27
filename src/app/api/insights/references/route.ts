import { NextResponse } from "next/server";
import { tavily } from "@tavily/core";
import { prisma } from "@/lib/prisma";

export interface ReferenceItem {
  title: string;
  url: string;
  excerpt: string;
  type: "github" | "blog" | "tutorial" | "other";
  source: string; // domain name
}

function classifyUrl(url: string): ReferenceItem["type"] {
  if (url.includes("github.com")) return "github";
  if (url.includes("medium.com") || url.includes("dev.to") || url.includes("hashnode") || url.includes("substack") || url.includes("velog")) return "blog";
  if (url.includes("tutorial") || url.includes("datacamp") || url.includes("towardsdatascience") || url.includes("analyticsvidhya")) return "tutorial";
  return "blog";
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url;
  }
}

// English tech keywords to map common Korean tags
const TAG_MAP: Record<string, string> = {
  "AI(인공지능)": "AI",
  "머신러닝": "machine learning",
  "딥러닝": "deep learning",
  "자연어처리": "NLP",
  "백엔드/서버개발": "backend",
  "데이터엔지니어": "data engineering",
  "데이터분석": "data analysis",
  "소프트웨어개발": "software development",
  "Python": "Python",
  "RAG": "RAG",
  "LLM": "LLM",
  "Docker": "Docker",
  "Kubernetes": "Kubernetes",
};

function buildSearchQueries(jobs: { title: string; tags: string }[]): string[] {
  const rawTags = [...new Set(jobs.flatMap((j) => {
    try { return JSON.parse(j.tags) as string[]; } catch { return []; }
  }))];

  // Translate Korean tags → English, keep already-English ones
  const engTags = [...new Set(rawTags.map((t) => TAG_MAP[t] ?? (/^[A-Za-z]/.test(t) ? t : null)).filter(Boolean))].slice(0, 6) as string[];
  const stack = engTags.length > 0 ? engTags.slice(0, 3).join(" ") : "RAG LLM AI";

  return [
    `${stack} open source GitHub project tutorial 2025 2026`,
    `RAG pipeline LangChain FastAPI production blog post 2026`,
    `LLM fine-tuning LoRA HuggingFace open source 2025 2026`,
    `AI agent LangGraph automation GitHub project 2026`,
  ];
}

export async function GET() {
  if (!process.env.TAVILY_API_KEY) {
    return NextResponse.json({ error: "no_api_key" }, { status: 400 });
  }

  try {
    const jobs = await prisma.job.findMany({
      where: { saved: true },
      select: { title: true, tags: true },
    });

    if (jobs.length === 0) {
      return NextResponse.json({ error: "no_saved_jobs" }, { status: 400 });
    }

    const queries = buildSearchQueries(jobs);
    const client = tavily({ apiKey: process.env.TAVILY_API_KEY });

    const allResults = await Promise.all(
      queries.map((q) =>
        client.search(q, {
          maxResults: 4,
          searchDepth: "basic",
          includeAnswer: false,
        }).catch((e) => { console.warn("[References] Tavily search failed:", e?.message); return { results: [] }; })
      )
    );

    const seen = new Set<string>();
    const references: ReferenceItem[] = [];

    for (const res of allResults) {
      for (const r of (res.results ?? [])) {
        if (seen.has(r.url)) continue;
        seen.add(r.url);
        references.push({
          title: r.title,
          url: r.url,
          excerpt: r.content?.slice(0, 160) ?? "",
          type: classifyUrl(r.url),
          source: extractDomain(r.url),
        });
        if (references.length >= 12) break;
      }
      if (references.length >= 12) break;
    }

    return NextResponse.json({ references, queries });
  } catch (e) {
    console.error("[References] Unexpected error:", e);
    return NextResponse.json({ error: "search_failed" }, { status: 500 });
  }
}
