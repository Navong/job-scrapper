"use client";

import { useEffect, useState } from "react";
import { JobCard } from "./JobCard";
import { InsightsPanel } from "./InsightsPanel";
import { Spinner } from "@/components/ui/Spinner";
import { Select } from "@/components/ui/Select";
import { useSaved } from "../context/SavedContext";
import { SITE_ORDER, SITE_LABELS } from "@/shared/constants/sites";
import type { JobListing } from "@/shared/types/job";

interface SavedJobsResponse {
  jobs: JobListing[];
  total: number;
  page: number;
  limit: number;
}

export function SavedJobsView() {
  const [data, setData] = useState<SavedJobsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<string>("");
  const [page, setPage] = useState(1);
  const { seed, isSaved } = useSaved();

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "21", saved: "true" });
    if (source) params.set("source", source);
    fetch(`/api/jobs?${params}`)
      .then((r) => r.json())
      .then((d: SavedJobsResponse) => {
        setData(d);
        seed(d.jobs.map((j) => j.url));
      })
      .finally(() => setLoading(false));
  }, [source, page, seed]);

  const visibleJobs = (data?.jobs ?? []).filter((j) => isSaved(j.url));
  const totalPages = data ? Math.ceil(data.total / 21) : 1;

  return (
    <div className="space-y-4">
      <InsightsPanel savedCount={data?.total ?? 0} />

      <div className="flex items-center gap-3">
        <Select
          value={source}
          onChange={(e) => { setSource(e.target.value); setPage(1); }}
          className="w-36"
        >
          <option value="">전체 사이트</option>
          {SITE_ORDER.map((s) => (
            <option key={s} value={s}>{SITE_LABELS[s]}</option>
          ))}
        </Select>
        {data && (
          <p className="text-sm text-gray-500">저장된 채용공고 {visibleJobs.length}건</p>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : visibleJobs.length === 0 ? (
        <div className="py-16 text-center text-gray-500">
          <p>저장된 채용공고가 없습니다.</p>
          <p className="text-sm">검색을 통해 채용공고를 수집해보세요.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleJobs.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
          {totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded px-3 py-1 text-sm border border-gray-300 disabled:opacity-40 hover:bg-gray-50"
              >
                이전
              </button>
              <span className="px-3 py-1 text-sm text-gray-600">{page} / {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded px-3 py-1 text-sm border border-gray-300 disabled:opacity-40 hover:bg-gray-50"
              >
                다음
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
