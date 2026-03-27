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

  function runAnalysis(force: boolean) {
    setLoading(true);
    setError(null);
    fetch(`/api/insights${force ? "?force=true" : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error === "no_summaries") {
          setError("저장된 공고의 AI 요약이 없습니다. 공고 카드에서 먼저 요약을 실행하세요.");
        } else {
          setInsights(d.insights);
          setJobCount(d.jobCount);
        }
      })
      .catch(() => setError("분석 중 오류가 발생했습니다."))
      .finally(() => setLoading(false));
  }

  if (savedCount === 0) return null;

  return (
    <div className="rounded-2xl border border-purple-100 bg-purple-50/60 overflow-hidden">
      {/* Header button */}
      <div className="flex items-center">
        <button
          onClick={analyze}
          className="flex-1 flex items-center gap-2.5 px-5 py-3.5 text-left hover:bg-purple-50 transition-colors"
        >
          <span className="text-purple-500 text-base">✦</span>
          <span className="text-sm font-semibold text-purple-800">AI 인사이트 분석</span>
          {!loading && insights && (
            <span className="text-[11px] text-purple-400 font-normal">공고 {jobCount}건 기반</span>
          )}
          <span className="ml-auto text-purple-400 text-sm">{open ? "▲" : "▼"}</span>
        </button>
        {insights && !loading && (
          <button
            onClick={(e) => { e.stopPropagation(); setOpen(true); runAnalysis(true); }}
            className="shrink-0 mr-4 text-[11px] font-medium text-purple-500 hover:text-purple-700 border border-purple-200 hover:border-purple-300 rounded-lg px-2.5 py-1 transition-colors"
          >
            재분석
          </button>
        )}
      </div>

      {/* Body */}
      {open && (
        <div className="border-t border-purple-100 px-5 py-4">
          {loading && (
            <div className="flex flex-col gap-2.5">
              {[70, 85, 60, 90, 65].map((w, i) => (
                <div
                  key={i}
                  className="h-3 rounded-full bg-purple-200 animate-pulse"
                  style={{ width: `${w}%`, animationDelay: `${i * 80}ms` }}
                />
              ))}
              <p className="text-xs text-purple-400 mt-1 animate-pulse">저장된 공고들을 분석 중입니다...</p>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-500">{error}</p>
          )}

          {insights && (
            <>
            <div className="prose prose-sm max-w-none
              [&_h1]:text-[14px] [&_h1]:font-semibold [&_h1]:text-purple-900 [&_h1]:mt-4 [&_h1]:mb-1.5
              [&_h2]:text-[13px] [&_h2]:font-semibold [&_h2]:text-purple-900 [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h2:first-child]:mt-0
              [&_h3]:text-[12px] [&_h3]:font-semibold [&_h3]:text-gray-700 [&_h3]:mt-3 [&_h3]:mb-1
              [&_ul]:mt-1 [&_ul]:mb-3 [&_ul]:pl-5
              [&_ol]:mt-1 [&_ol]:mb-3 [&_ol]:pl-5
              [&_li]:text-[13px] [&_li]:text-gray-700 [&_li]:leading-relaxed [&_li]:mb-1
              [&_p]:text-[13px] [&_p]:text-gray-700 [&_p]:leading-relaxed
              [&_strong]:text-gray-800 [&_strong]:font-semibold
              [&_hr]:border-purple-100 [&_hr]:my-3
              [&_table]:w-full [&_table]:text-[12px] [&_table]:border-collapse
              [&_th]:text-left [&_th]:font-semibold [&_th]:text-gray-700 [&_th]:border-b [&_th]:border-purple-100 [&_th]:py-1.5 [&_th]:pr-3
              [&_td]:text-gray-600 [&_td]:border-b [&_td]:border-gray-50 [&_td]:py-1.5 [&_td]:pr-3 [&_td]:align-top
              [&_blockquote]:border-l-2 [&_blockquote]:border-purple-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500 [&_blockquote]:italic">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{insights}</ReactMarkdown>
            </div>
            <ReferencesSection />
            </>
          )}
        </div>
      )}
    </div>
  );
}
