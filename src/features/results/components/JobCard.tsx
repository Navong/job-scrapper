"use client";

import { useState } from "react";
import { cn } from "@/shared/utils/cn";
import { SITE_ACCENT_CLASSES } from "@/shared/constants/sites";
import { SourceBadge } from "./SourceBadge";
import { useSaved } from "../context/SavedContext";
import { JobModal } from "./JobModal";
import type { JobListing } from "@/shared/types/job";

interface JobCardProps {
  job: JobListing;
}

function MetaItem({ icon, text }: { icon: string; text: string }) {
  return (
    <span className="flex items-center gap-1 text-gray-500">
      <span className="text-[13px] leading-none">{icon}</span>
      <span>{text}</span>
    </span>
  );
}

export function JobCard({ job }: JobCardProps) {
  const hasMeta = job.location || job.experience || job.salary || job.deadline;
  const { isSaved, toggle } = useSaved();
  const saved = job.saved || isSaved(job.url);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-200 hover:shadow-md hover:border-gray-200">
        {/* Clickable card area */}
        <a
          href={job.url || "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1"
        >
          <div className={cn("w-1 shrink-0", SITE_ACCENT_CLASSES[job.source])} />

          <div className="flex flex-1 flex-col gap-3 p-4 min-w-0">
            {/* Top row */}
            <div className="flex items-center justify-between">
              <SourceBadge source={job.source} parseMethod={job.parseMethod} />
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(job); }}
                  disabled={!job.url}
                  title={saved ? "저장 취소" : "저장"}
                  className={cn(
                    "text-lg leading-none transition-colors disabled:opacity-40",
                    saved ? "text-yellow-400 hover:text-yellow-500" : "text-gray-200 hover:text-yellow-400"
                  )}
                >
                  ★
                </button>
                <span className="text-gray-300 transition-colors group-hover:text-gray-400 text-sm">↗</span>
              </div>
            </div>

            {/* Title + company */}
            <div>
              <h3 className="text-[15px] font-semibold leading-snug text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2">
                {job.title}
              </h3>
              <p className="mt-1 text-sm text-gray-500 truncate">{job.company}</p>
            </div>

            {/* Meta */}
            {hasMeta && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
                {job.location   && <MetaItem icon="📍" text={job.location} />}
                {job.experience && <MetaItem icon="💼" text={job.experience} />}
                {job.salary     && <MetaItem icon="💰" text={job.salary} />}
                {job.deadline   && <MetaItem icon="⏰" text={job.deadline} />}
              </div>
            )}

            {/* Tags */}
            {job.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {job.tags.slice(0, 5).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg bg-gray-50 border border-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600"
                  >
                    {tag}
                  </span>
                ))}
                {job.tags.length > 5 && (
                  <span className="rounded-lg bg-gray-50 border border-gray-100 px-2 py-0.5 text-[11px] text-gray-400">
                    +{job.tags.length - 5}
                  </span>
                )}
              </div>
            )}
          </div>
        </a>

        {/* AI Summarize button */}
        {job.url && (
          <>
            <div className="mx-4 border-t border-gray-100" />
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-[12px] font-medium text-gray-400 hover:text-purple-600 hover:bg-purple-50 transition-all"
            >
              <span className="text-[13px]">✦</span>
              <span>AI로 공고 요약하기</span>
            </button>
          </>
        )}
      </div>

      {modalOpen && <JobModal job={job} onClose={() => setModalOpen(false)} />}
    </>
  );
}
