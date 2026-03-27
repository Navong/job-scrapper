"use client";

import { useState } from "react";
import type { ReferenceItem } from "@/app/api/insights/references/route";

const TYPE_CONFIG: Record<ReferenceItem["type"], { label: string; color: string; icon: string }> = {
  github:   { label: "GitHub",    color: "bg-gray-100 text-gray-700",    icon: "🐙" },
  blog:     { label: "Blog",      color: "bg-blue-50 text-blue-700",     icon: "✍️" },
  tutorial: { label: "Tutorial",  color: "bg-green-50 text-green-700",   icon: "📘" },
  other:    { label: "Article",   color: "bg-orange-50 text-orange-700", icon: "📄" },
};

function ReferenceCard({ item }: { item: ReferenceItem }) {
  const cfg = TYPE_CONFIG[item.type];
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 hover:border-purple-200 hover:shadow-sm transition-all sm:flex-col sm:gap-2"
    >
      {/* Icon pill — left side on mobile, top on desktop */}
      <span className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${cfg.color}`}>
        {cfg.icon} {cfg.label}
      </span>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        {/* Title */}
        <p className="text-[13px] font-semibold text-gray-800 leading-snug line-clamp-2 group-hover:text-purple-700 transition-colors">
          {item.title}
        </p>

        {/* Excerpt — hidden on mobile to save space, visible on desktop */}
        {item.excerpt && (
          <p className="hidden sm:block text-[12px] text-gray-500 leading-relaxed line-clamp-2">
            {item.excerpt}
          </p>
        )}

        <span className="text-[11px] text-purple-400 font-medium group-hover:text-purple-600">
          {item.source} ↗
        </span>
      </div>
    </a>
  );
}

export function ReferencesSection() {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error" | "no_key">("idle");
  const [items, setItems] = useState<ReferenceItem[]>([]);

  function load() {
    if (state === "done") return;
    setState("loading");
    fetch("/api/insights/references")
      .then((r) => r.json())
      .then((d) => {
        if (d.error === "no_api_key") { setState("no_key"); return; }
        if (d.error) { setState("error"); return; }
        setItems(d.references ?? []);
        setState("done");
      })
      .catch(() => setState("error"));
  }

  return (
    <div className="mt-5 pt-4 border-t border-purple-100">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold text-purple-800">🔗 관련 자료</span>
          {state === "done" && (
            <span className="text-[11px] text-purple-400">{items.length}건</span>
          )}
        </div>
        {state === "idle" && (
          <button
            onClick={load}
            className="text-[12px] font-medium text-purple-600 hover:text-purple-800 border border-purple-200 rounded-lg px-2.5 py-1 hover:bg-purple-50 transition-colors"
          >
            검색하기
          </button>
        )}
      </div>

      {state === "loading" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-100 bg-white p-3.5 flex items-start gap-3 animate-pulse">
              <div className="h-6 w-14 rounded-lg bg-gray-100 shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <div className="h-3.5 w-full rounded bg-gray-100" />
                <div className="h-3.5 w-4/5 rounded bg-gray-100" />
                <div className="h-3 w-24 rounded bg-gray-50" />
              </div>
            </div>
          ))}
        </div>
      )}

      {state === "no_key" && (
        <p className="text-[12px] text-gray-400">
          .env에 <code className="bg-gray-100 px-1 rounded">TAVILY_API_KEY</code>를 추가하면 웹 검색이 활성화됩니다.{" "}
          <a href="https://tavily.com" target="_blank" rel="noopener noreferrer" className="text-purple-500 underline">무료 키 발급 →</a>
        </p>
      )}

      {state === "error" && (
        <p className="text-[12px] text-red-400">검색 중 오류가 발생했습니다.</p>
      )}

      {state === "done" && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((item, i) => <ReferenceCard key={i} item={item} />)}
        </div>
      )}
    </div>
  );
}
