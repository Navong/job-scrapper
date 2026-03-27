"use client";

import { useState } from "react";
import { SearchForm } from "@/features/search/components/SearchForm";
import { ResultsGrid } from "@/features/results/components/ResultsGrid";
import { LoadingSkeleton } from "@/features/results/components/LoadingSkeleton";
import { SavedJobsView } from "@/features/results/components/SavedJobsView";
import { useSearch } from "@/features/search/hooks/useSearch";
import { SavedProvider } from "@/features/results/context/SavedContext";
import { ProjectView } from "@/features/project/components/ProjectView";

type Tab = "search" | "saved" | "project";

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("search");
  const { status, results, error, search } = useSearch();

  return (
    <SavedProvider>
      <main className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="mx-auto max-w-5xl px-4 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-gray-900">한국 채용공고 검색</h1>
                <p className="text-xs text-gray-500">잡코리아 · 사람인 · Kowork</p>
              </div>
              <div className="flex gap-1">
                {(["search", "saved", "project"] as Tab[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      tab === t
                        ? t === "project"
                          ? "bg-indigo-100 text-indigo-700"
                          : "bg-blue-100 text-blue-700"
                        : "text-gray-500 hover:bg-gray-100"
                    }`}
                  >
                    {t === "search" ? "검색" : t === "saved" ? "저장된 공고" : "내 프로젝트"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
          {tab === "search" ? (
            <>
              <div className="rounded-xl bg-white border border-gray-200 p-5 shadow-sm">
                <SearchForm onSearch={search} isLoading={status === "loading"} />
              </div>

              {status === "loading" && <LoadingSkeleton />}

              {status === "error" && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  오류: {error}
                </div>
              )}

              {status === "success" && results && (
                <ResultsGrid data={results} />
              )}

              {status === "idle" && (
                <div className="py-20 text-center text-gray-400">
                  <p className="text-4xl mb-3">🔍</p>
                  <p className="text-base font-medium text-gray-500">채용공고를 검색해보세요</p>
                  <p className="text-sm">잡코리아, 사람인, Kowork에서 동시에 검색합니다</p>
                </div>
              )}
            </>
          ) : tab === "saved" ? (
            <SavedJobsView />
          ) : (
            <ProjectView />
          )}
        </div>
      </main>
    </SavedProvider>
  );
}
