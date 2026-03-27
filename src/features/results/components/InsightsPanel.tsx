"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";

export function InsightsPanel({ savedCount }: { savedCount: number }) {
  const [open, setOpen] = useState(false);
  const [insights, setInsights] = useState<string | null>(null);
  const [jobCount, setJobCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function analyze() {
    if (insights) { setOpen((o) => !o); return; }
    setOpen(true);
    setLoading(true);
    setError(null);
    fetch("/api/insights")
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
      <button
        onClick={analyze}
        className="w-full flex items-center gap-2.5 px-5 py-3.5 text-left hover:bg-purple-50 transition-colors"
      >
        <span className="text-purple-500 text-base">✦</span>
        <span className="text-sm font-semibold text-purple-800">AI 인사이트 분석</span>
        {!loading && insights && (
          <span className="text-[11px] text-purple-400 font-normal">공고 {jobCount}건 기반</span>
        )}
        <span className="ml-auto text-purple-400 text-sm">{open ? "▲" : "▼"}</span>
      </button>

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
            <div className="prose prose-sm max-w-none
              [&>h2]:text-[13px] [&>h2]:font-semibold [&>h2]:text-purple-900 [&>h2]:mt-4 [&>h2]:mb-1.5 [&>h2]:first:mt-0
              [&>ul]:mt-1 [&>ul]:mb-3 [&>ul]:pl-5
              [&>ul>li]:text-[13px] [&>ul>li]:text-gray-700 [&>ul>li]:leading-relaxed [&>ul>li]:mb-1
              [&>p]:text-[13px] [&>p]:text-gray-700 [&>p]:leading-relaxed
              [&>strong]:text-gray-800 [&>strong]:font-semibold
              [&>ol]:mt-1 [&>ol]:mb-3 [&>ol]:pl-5
              [&>ol>li]:text-[13px] [&>ol>li]:text-gray-700 [&>ol>li]:leading-relaxed [&>ol>li]:mb-1">
              <ReactMarkdown>{insights}</ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
