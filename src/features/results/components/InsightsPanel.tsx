"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ReferencesSection } from "./ReferencesSection";

export function InsightsPanel({ savedCount }: { savedCount: number }) {
  const [open, setOpen] = useState(false);
  const [insights, setInsights] = useState<string | null>(null);
  const [jobCount, setJobCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function analyze() {
    if (insights) { setOpen((o) => !o); return; }
    setOpen(true);
    runAnalysis(false);
  }

  async function runAnalysis(force: boolean) {
    setLoading(true);
    setError(null);
    try {
      const d = await fetch(`/api/insights${force ? "?force=true" : ""}`).then((r) => r.json());
      if (d.error === "no_saved_jobs") {
        setError("저장된 공고가 없습니다.");
      } else if (d.error === "no_summaries") {
        setError("아직 요약이 생성되지 않았습니다. 공고를 저장하면 자동으로 요약이 생성됩니다.");
      } else {
        setInsights(d.insights);
        setJobCount(d.jobCount);
      }
    } catch {
      setError("분석 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  if (savedCount === 0) return null;

  return (
    <div className="rounded-2xl border border-purple-100 bg-purple-50/60 overflow-hidden">
      {/* Header */}
      <button
        onClick={analyze}
        className="w-full flex items-center gap-3 px-4 sm:px-5 py-4 text-left hover:bg-purple-50/80 transition-colors min-h-[52px]"
      >
        <span className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg bg-purple-100 text-purple-600 text-sm">✦</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-purple-900 leading-tight">AI 인사이트 분석</p>
          {!loading && insights && (
            <p className="text-[11px] text-purple-400 mt-0.5">공고 {jobCount}건 기반 · 탭하여 {open ? "접기" : "펼치기"}</p>
          )}
        </div>
        <span className="shrink-0 text-purple-400 text-xs">{open ? "▲" : "▼"}</span>
      </button>

      {/* Body */}
      {open && (
        <div className="border-t border-purple-100 px-4 sm:px-5 py-4 space-y-4">
          {loading && (
            <div className="flex flex-col gap-2.5">
              {[70, 85, 60, 90, 65].map((w, i) => (
                <div
                  key={i}
                  className="h-3 rounded-full bg-purple-200 animate-pulse"
                  style={{ width: `${w}%`, animationDelay: `${i * 80}ms` }}
                />
              ))}
              <p className="text-xs text-purple-400 animate-pulse">저장된 공고들을 분석 중입니다...</p>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-500">{error}</p>
          )}

          {insights && !loading && (
            <>
              <div className="prose prose-sm max-w-none
                [&_h1]:text-[14px] [&_h1]:font-semibold [&_h1]:text-purple-900 [&_h1]:mt-4 [&_h1]:mb-1.5
                [&_h2]:text-[13px] [&_h2]:font-semibold [&_h2]:text-purple-900 [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h2:first-child]:mt-0
                [&_h3]:text-[12px] [&_h3]:font-semibold [&_h3]:text-gray-700 [&_h3]:mt-3 [&_h3]:mb-1
                [&_ul]:mt-1 [&_ul]:mb-3 [&_ul]:pl-4
                [&_ol]:mt-1 [&_ol]:mb-3 [&_ol]:pl-4
                [&_li]:text-[13px] [&_li]:text-gray-700 [&_li]:leading-relaxed [&_li]:mb-1
                [&_p]:text-[13px] [&_p]:text-gray-700 [&_p]:leading-relaxed
                [&_strong]:text-gray-800 [&_strong]:font-semibold
                [&_hr]:border-purple-100 [&_hr]:my-3
                [&_blockquote]:border-l-2 [&_blockquote]:border-purple-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500 [&_blockquote]:italic">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{insights}</ReactMarkdown>
              </div>

              {/* Reanalyze — bottom of body, full-width on mobile */}
              <div className="pt-1 flex justify-end">
                <button
                  onClick={(e) => { e.stopPropagation(); runAnalysis(true); }}
                  className="text-[12px] font-medium text-purple-500 hover:text-purple-700 border border-purple-200 hover:border-purple-300 rounded-xl px-4 py-2 transition-colors active:bg-purple-50 w-full sm:w-auto"
                >
                  ↺ 재분석
                </button>
              </div>

              <ReferencesSection />
            </>
          )}
        </div>
      )}
    </div>
  );
}
