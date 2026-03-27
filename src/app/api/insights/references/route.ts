import { NextResponse } from "next/server";
import { tavily } from "@tavily/core";
import { prisma } from "@/lib/prisma";
import { anthropic } from "@/features/scrapers/llm/client";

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

async function getSearchQueries(jobs: { title: string; tags: string }[]): Promise<string[]> {
  const tags = [...new Set(jobs.flatMap((j) => {
    try { return JSON.parse(j.tags) as string[]; } catch { return []; }
  }))].slice(0, 20);
  const titles = jobs.map((j) => j.title).slice(0, 5).join(" / ");

  try {
    const msg = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 200,
      messages: [{
        role: "user",
        content: `Based on these job titles and tags, generate 4 English search queries to find relevant GitHub projects AND blog posts/tutorials published in 2025-2026. Mix GitHub and blog sources.

Job titles: ${titles}
Tags: ${tags.join(", ")}

Return ONLY 4 search queries, one per line, no numbering or explanation.`,
      }],
    });
    const text = msg.content[0].type === "text" ? msg.content[0].text : "";
    const queries = text.split("\n").map((q) => q.trim()).filter(Boolean).slice(0, 4);
    if (queries.length > 0) return queries;
  } catch (e) {
    console.warn("[References] Claude query generation failed, using fallback:", e instanceof Error ? e.message : e);
  }

  // Fallback: use English-only queries relevant to AI/ML engineering roles
  const firstTitle = titles.split("/")[0]?.trim() ?? "AI engineer";
  return [
    `RAG pipeline LangChain FastAPI site:github.com 2026`,
    `LLM fine-tuning LoRA HuggingFace site:github.com 2025 2026`,
    `AI agent LangGraph automation site:github.com 2026`,
    `"${firstTitle}" site:github.com`,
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

    const queries = await getSearchQueries(jobs);
    const client = tavily({ apiKey: process.env.TAVILY_API_KEY });

    const allResults = await Promise.all(
      queries.map((q) =>
        client.search(q, {
          maxResults: 4,
          searchDepth: "basic",
          includeAnswer: false,
          includeDomains: ["github.com"],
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
