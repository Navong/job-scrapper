"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/shared/utils/cn";
import { SITE_ACCENT_CLASSES } from "@/shared/constants/sites";
import { SourceBadge } from "./SourceBadge";
import { useSaved } from "../context/SavedContext";
import type { JobListing } from "@/shared/types/job";

interface JobModalProps {
  job: JobListing;
  onClose: () => void;
}

interface UploadedImage {
  base64: string;
  mimeType: string;
  preview: string;
}

function MetaItem({ icon, text }: { icon: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm text-gray-500">
      <span className="text-base leading-none">{icon}</span>
      <span>{text}</span>
    </span>
  );
}

function UploadZone({ onFiles }: { onFiles: (images: UploadedImage[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function processFiles(files: FileList | File[]) {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith("image/"));
    const results: UploadedImage[] = [];
    let done = 0;
    if (fileArr.length === 0) return;
    fileArr.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        const [header, base64] = result.split(",");
        const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
        results.push({ base64, mimeType, preview: `data:${mimeType};base64,${base64}` });
        done++;
        if (done === fileArr.length) onFiles(results);
      };
      reader.readAsDataURL(file);
    });
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    processFiles(e.dataTransfer.files);
  }, []);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 cursor-pointer transition-colors",
        dragging ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
      )}
    >
      <span className="text-3xl">📸</span>
      <div className="text-center">
        <p className="text-[13px] font-medium text-gray-700">클릭하거나 드래그해서 업로드</p>
        <p className="text-[11px] text-gray-400 mt-0.5">
          여러 장 선택 가능 · <kbd className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-mono text-[10px]">Ctrl+V</kbd> 붙여넣기
        </p>
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { if (e.target.files) processFiles(e.target.files); }}
      />
    </div>
  );
}

export function JobModal({ job, onClose }: JobModalProps) {
  const isSaramin = job.url.includes("saramin.co.kr");
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(job.url) || !!job.saved;

  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isSaramin);
  const [error, setError] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [clipboardChecked, setClipboardChecked] = useState(false);
  const [capturing, setCapturing] = useState(false);

  // Reset all state when job changes
  useEffect(() => {
    setSummary(null);
    setLoading(!isSaramin);
    setError(false);
    setUploadedImages([]);
    setClipboardChecked(false);
    setCapturing(false);
  }, [job.url, isSaramin]);

  // Load cached summary for Saramin on open
  useEffect(() => {
    if (!isSaramin) return;
    fetch(`/api/summarize?url=${encodeURIComponent(job.url)}`)
      .then((r) => r.json())
      .then((d) => { if (d.summary) setSummary(d.summary); })
      .catch(() => {});
  }, [job.url, isSaramin]);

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
              addImage({ base64, mimeType, preview: `data:${mimeType};base64,${base64}` });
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
      const items = Array.from(e.clipboardData?.items ?? []).filter((i) => i.type.startsWith("image/"));
      if (items.length === 0) return;
      items.forEach((item) => {
        const blob = item.getAsFile();
        if (!blob) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const result = ev.target?.result as string;
          const [header, base64] = result.split(",");
          const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
          addImage({ base64, mimeType, preview: `data:${mimeType};base64,${base64}` });
        };
        reader.readAsDataURL(blob);
      });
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

  function addImage(img: UploadedImage) {
    setUploadedImages((prev) => [...prev, img]);
  }

  function removeImage(idx: number) {
    setUploadedImages((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCapture() {
    setCapturing(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({
        video: true,
        preferCurrentTab: true, // Chrome: auto-selects current tab, skips picker
      });
      const video = document.createElement("video");
      video.srcObject = stream;
      await new Promise<void>((resolve) => { video.onloadedmetadata = () => resolve(); });
      await video.play();
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")!.drawImage(video, 0, 0);
      stream.getTracks().forEach((t: MediaStreamTrack) => t.stop());
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      const [header, base64] = dataUrl.split(",");
      const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/jpeg";
      addImage({ base64, mimeType, preview: dataUrl });
    } catch {
      // User cancelled or permission denied — silently ignore
    } finally {
      setCapturing(false);
    }
  }

  function handleSummarize() {
    if (uploadedImages.length === 0) return;
    setLoading(true);
    setError(false);
    fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: job.url,
        title: job.title,
        company: job.company,
        images: uploadedImages.map((img) => ({ data: img.base64, mimeType: img.mimeType })),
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

  // Saramin: use wide layout with iframe + upload panel side by side
  if (isSaramin) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-6xl h-[90vh] flex flex-col rounded-3xl bg-white shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className={cn("h-1 w-full shrink-0", accentClass)} />

          {/* Header */}
          <div className="flex items-start justify-between gap-3 px-6 pt-4 pb-3 border-b border-gray-100 shrink-0">
            <div className="min-w-0">
              <div className="mb-1.5">
                <SourceBadge source={job.source} parseMethod={job.parseMethod} />
              </div>
              <h2 className="text-base font-semibold text-gray-900 leading-snug">{job.title}</h2>
              <p className="mt-0.5 text-sm text-gray-500">{job.company}</p>
            </div>
            <button onClick={onClose} className="shrink-0 mt-0.5 text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none">
              ✕
            </button>
          </div>

          {/* Two-panel body */}
          <div className="flex flex-1 min-h-0">
            {/* Left: iframe — hidden on mobile */}
            <div className="hidden md:flex flex-1 border-r border-gray-100 flex-col min-w-0">
              <div className="px-3 py-2 border-b border-gray-100 shrink-0 flex items-center justify-between">
                <span className="text-[11px] text-gray-400 font-medium">공고 페이지</span>
                <button
                  onClick={handleCapture}
                  disabled={capturing}
                  className="flex items-center gap-1.5 text-[11px] font-medium text-white bg-purple-500 hover:bg-purple-600 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg px-2.5 py-1 transition-colors"
                >
                  {capturing ? (
                    <span className="animate-pulse">캡처 중...</span>
                  ) : (
                    <>📸 캡처</>
                  )}
                </button>
              </div>
              {/* Zoomed iframe: scale 0.65 inside a clipping container */}
              <div className="flex-1 overflow-hidden relative">
                <iframe
                  src={job.url}
                  className="absolute top-0 left-0 border-0"
                  style={{
                    width: `${100 / 0.65}%`,
                    height: `${100 / 0.65}%`,
                    transform: "scale(0.65)",
                    transformOrigin: "0 0",
                  }}
                  title="Job posting"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />
              </div>
            </div>

            {/* Right: upload + summary — full-width on mobile */}
            <div className="w-full md:w-[380px] shrink-0 flex flex-col min-h-0">
              <div className="px-4 py-2 border-b border-gray-100 shrink-0 flex items-center gap-1.5">
                <span className="text-purple-500 text-[11px]">✦</span>
                <span className="text-[11px] text-gray-400 font-medium">AI 요약</span>
                {/* Mobile-only: capture + open-tab buttons (iframe is hidden on mobile) */}
                <div className="ml-auto flex items-center gap-1.5 md:hidden">
                  <button
                    onClick={handleCapture}
                    disabled={capturing}
                    className="flex items-center gap-1 text-[11px] font-medium text-white bg-purple-500 hover:bg-purple-600 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg px-2.5 py-1 transition-colors"
                  >
                    {capturing ? <span className="animate-pulse">캡처 중...</span> : <>📸 캡처</>}
                  </button>
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium text-gray-500 hover:text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1 transition-colors"
                  >
                    열기 ↗
                  </a>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
                {/* Upload zone (always visible unless summary is done) */}
                {!summary && !loading && (
                  <>
                    {!clipboardChecked ? (
                      <p className="text-[12px] text-gray-400 animate-pulse text-center py-4">클립보드 확인 중...</p>
                    ) : (
                      <UploadZone onFiles={(imgs) => setUploadedImages((prev) => [...prev, ...imgs])} />
                    )}

                    {/* Thumbnail grid */}
                    {uploadedImages.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <p className="text-[11px] text-gray-400">{uploadedImages.length}장 업로드됨</p>
                        <div className="grid grid-cols-2 gap-2">
                          {uploadedImages.map((img, i) => (
                            <div key={i} className="relative group rounded-lg overflow-hidden border border-gray-100 bg-gray-50">
                              <img src={img.preview} alt={`스크린샷 ${i + 1}`} className="w-full h-24 object-cover" />
                              <button
                                onClick={() => removeImage(i)}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/50 text-white text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                        <button
                          onClick={handleSummarize}
                          className="w-full text-[13px] font-medium text-white bg-purple-500 hover:bg-purple-600 rounded-lg px-4 py-2 transition-colors"
                        >
                          ✦ {uploadedImages.length}장으로 요약하기
                        </button>
                      </div>
                    )}
                  </>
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
                    <p className="text-xs text-purple-400 mt-1 animate-pulse">스크린샷을 AI로 분석 중입니다...</p>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-500">
                    요약을 불러오는 중 오류가 발생했습니다.
                  </div>
                )}

                {!loading && !error && summary && (
                  <>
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
                    <button
                      onClick={() => { setSummary(null); setUploadedImages([]); setError(false); }}
                      className="text-[11px] text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5 self-start"
                    >
                      다시 분석
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t border-gray-100 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button onClick={onClose} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
                닫기
              </button>
              <button
                onClick={() => toggle(job)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors",
                  saved
                    ? "border-yellow-300 bg-yellow-50 text-yellow-600 hover:bg-yellow-100"
                    : "border-gray-200 text-gray-400 hover:border-gray-300 hover:text-gray-600"
                )}
              >
                {saved ? "★ 저장됨" : "☆ 저장"}
              </button>
            </div>
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium text-white transition-opacity hover:opacity-90",
                accentClass
              )}
            >
              새 탭에서 열기 ↗
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Non-Saramin: original compact modal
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
              <span className="text-[11px] text-gray-400 font-normal">Claude Sonnet 분석</span>
            </div>

            {loading && (
              <div className="flex flex-col gap-2.5">
                {[80, 60, 90, 55, 75].map((w, i) => (
                  <div
                    key={i}
                    className="h-3 rounded-full bg-purple-100 animate-pulse"
                    style={{ width: `${w}%`, animationDelay: `${i * 80}ms` }}
                  />
                ))}
                <p className="text-xs text-purple-400 mt-1 animate-pulse">페이지를 렌더링하고 AI로 분석 중입니다...</p>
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
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
              닫기
            </button>
            <button
              onClick={() => toggle(job)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors",
                saved
                  ? "border-yellow-300 bg-yellow-50 text-yellow-600 hover:bg-yellow-100"
                  : "border-gray-200 text-gray-400 hover:border-gray-300 hover:text-gray-600"
              )}
            >
              {saved ? "★ 저장됨" : "☆ 저장"}
            </button>
          </div>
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
