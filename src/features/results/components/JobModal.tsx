"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/shared/utils/cn";
import { SITE_ACCENT_CLASSES } from "@/shared/constants/sites";
import { SourceBadge } from "./SourceBadge";
import type { JobListing } from "@/shared/types/job";

interface JobModalProps {
  job: JobListing;
  onClose: () => void;
}

function MetaItem({ icon, text }: { icon: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm text-gray-500">
      <span className="text-base leading-none">{icon}</span>
      <span>{text}</span>
    </span>
  );
}

function UploadZone({ onFile }: { onFile: (base64: string, mimeType: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function processFile(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      const [header, base64] = result.split(",");
      const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
      onFile(base64, mimeType);
    };
    reader.readAsDataURL(file);
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith("image/")) processFile(file);
  }, []);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 cursor-pointer transition-colors",
        dragging ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
      )}
    >
      <span className="text-4xl">📸</span>
      <div className="text-center">
        <p className="text-sm font-medium text-gray-700">클릭하거나 드래그해서 업로드</p>
        <p className="text-xs text-gray-400 mt-1">
          또는 <kbd className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-mono text-[11px]">Ctrl+V</kbd> 로 클립보드에서 붙여넣기
        </p>
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const file = e.target.files?.[0]; if (file) processFile(file); }}
      />
    </div>
  );
}

export function JobModal({ job, onClose }: JobModalProps) {
  const isSaramin = job.url.includes("saramin.co.kr");

  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isSaramin);
  const [error, setError] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [clipboardChecked, setClipboardChecked] = useState(false);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Auto-read clipboard on open for Saramin + listen for paste
  useEffect(() => {
    if (!isSaramin) return;

    async function readClipboard() {
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imageType = item.types.find((t) => t.startsWith("image/"));
          if (imageType) {
            const blob = await item.getType(imageType);
            const reader = new FileReader();
            reader.onload = (e) => {
              const result = e.target?.result as string;
              const [header, base64] = result.split(",");
              const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
              handleFile(base64, mimeType);
            };
            reader.readAsDataURL(blob);
            break;
          }
        }
      } catch {
        // Permission denied or no image — silently ignore
      } finally {
        setClipboardChecked(true);
      }
    }

    readClipboard();

    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      if (!item) return;
      const blob = item.getAsFile();
      if (!blob) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result as string;
        const [header, base64] = result.split(",");
        const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
        handleFile(base64, mimeType);
      };
      reader.readAsDataURL(blob);
    }

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [isSaramin]);

  // Auto-fetch for non-Saramin jobs
  useEffect(() => {
    if (isSaramin) return;
    fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: job.url, title: job.title, company: job.company }),
    })
      .then((r) => r.json())
      .then((d) => setSummary(d.summary ?? null))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [job.url, job.title, job.company, isSaramin]);

  function handleFile(base64: string, mimeType: string) {
    const preview = `data:${mimeType};base64,${base64}`;
    setUploadedImage({ base64, mimeType, preview });
  }

  function handleSummarize() {
    if (!uploadedImage) return;
    setLoading(true);
    setError(false);
    fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: job.url,
        title: job.title,
        company: job.company,
        imageData: uploadedImage.base64,
        imageMimeType: uploadedImage.mimeType,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(true);
        else setSummary(d.summary ?? null);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }

  const hasMeta = job.location || job.experience || job.salary || job.deadline;
  const accentClass = SITE_ACCENT_CLASSES[job.source];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={cn("h-1 w-full shrink-0", accentClass)} />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-gray-100">
          <div className="min-w-0">
            <div className="mb-2">
              <SourceBadge source={job.source} parseMethod={job.parseMethod} />
            </div>
            <h2 className="text-base font-semibold text-gray-900 leading-snug">{job.title}</h2>
            <p className="mt-1 text-sm text-gray-500">{job.company}</p>
          </div>
          <button onClick={onClose} className="shrink-0 mt-0.5 text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none">
            ✕
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {(hasMeta || job.tags.length > 0) && (
            <div className="px-6 py-4 border-b border-gray-100 flex flex-col gap-3">
              {hasMeta && (
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {job.location   && <MetaItem icon="📍" text={job.location} />}
                  {job.experience && <MetaItem icon="💼" text={job.experience} />}
                  {job.salary     && <MetaItem icon="💰" text={job.salary} />}
                  {job.deadline   && <MetaItem icon="⏰" text={job.deadline} />}
                </div>
              )}
              {job.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {job.tags.map((tag) => (
                    <span key={tag} className="rounded-lg bg-gray-50 border border-gray-100 px-2.5 py-0.5 text-[12px] font-medium text-gray-600">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="px-6 py-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-purple-500 text-base">✦</span>
              <span className="text-sm font-semibold text-gray-800">AI 요약</span>
              <span className="text-[11px] text-gray-400 font-normal">
                {isSaramin && !summary ? "공고 스크린샷을 업로드하세요" : "Claude Sonnet 분석"}
              </span>
            </div>

            {/* Saramin: upload flow */}
            {isSaramin && !summary && !loading && (
              !uploadedImage ? (
                !clipboardChecked
                  ? <p className="text-[12px] text-gray-400 animate-pulse text-center py-6">클립보드 확인 중...</p>
                  : <UploadZone onFile={handleFile} />
              ) : (
                <div className="flex flex-col gap-3">
                  <img
                    src={uploadedImage.preview}
                    alt="업로드된 스크린샷"
                    className="rounded-xl border border-gray-100 max-h-56 object-contain w-full bg-gray-50"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => setUploadedImage(null)}
                      className="text-[12px] text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5"
                    >
                      다시 선택
                    </button>
                    <button
                      onClick={handleSummarize}
                      className="flex-1 text-[13px] font-medium text-white bg-purple-500 hover:bg-purple-600 rounded-lg px-4 py-2 transition-colors"
                    >
                      ✦ 요약하기
                    </button>
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex flex-col gap-2.5">
                {[80, 60, 90, 55, 75].map((w, i) => (
                  <div
                    key={i}
                    className="h-3 rounded-full bg-purple-100 animate-pulse"
                    style={{ width: `${w}%`, animationDelay: `${i * 80}ms` }}
                  />
                ))}
                <p className="text-xs text-purple-400 mt-1 animate-pulse">
                  {isSaramin ? "스크린샷을 AI로 분석 중입니다..." : "페이지를 렌더링하고 AI로 분석 중입니다..."}
                </p>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-500">
                요약을 불러오는 중 오류가 발생했습니다.
              </div>
            )}

            {!loading && !error && summary && (
              <div className="prose prose-sm max-w-none
                [&_h1]:text-[14px] [&_h1]:font-semibold [&_h1]:text-gray-800 [&_h1]:mt-4 [&_h1]:mb-1.5
                [&_h2]:text-[13px] [&_h2]:font-semibold [&_h2]:text-gray-800 [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h2:first-child]:mt-0
                [&_h3]:text-[12px] [&_h3]:font-semibold [&_h3]:text-gray-700 [&_h3]:mt-3 [&_h3]:mb-1
                [&_ul]:mt-1 [&_ul]:mb-3 [&_ul]:pl-5
                [&_ol]:mt-1 [&_ol]:mb-3 [&_ol]:pl-5
                [&_li]:text-[13px] [&_li]:text-gray-600 [&_li]:leading-relaxed [&_li]:mb-0.5
                [&_p]:text-[13px] [&_p]:text-gray-600 [&_p]:leading-relaxed
                [&_hr]:border-gray-100 [&_hr]:my-3
                [&_strong]:text-gray-700 [&_strong]:font-semibold">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{summary}</ReactMarkdown>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
          <button onClick={onClose} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
            닫기
          </button>
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium text-white transition-opacity hover:opacity-90",
              accentClass
            )}
          >
            공고 바로가기 ↗
          </a>
        </div>
      </div>
    </div>
  );
}
