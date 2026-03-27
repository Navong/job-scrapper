"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/utils/cn";

// ─── Mermaid diagram renderer ─────────────────────────────────────────────────

function MermaidDiagram({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ref.current || !code.trim()) return;
    let cancelled = false;
    import("mermaid").then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, theme: "neutral", securityLevel: "loose" });
      const id = `mermaid-${Math.random().toString(36).slice(2)}`;
      mermaid.render(id, code.trim()).then(({ svg }) => {
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg;
          setError(null);
        }
      }).catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "파싱 오류");
      });
    });
    return () => { cancelled = true; };
  }, [code]);

  if (!code.trim()) return null;
  if (error) return (
    <p className="text-[11px] text-red-400 px-3 py-2 bg-red-50 rounded-xl border border-red-100">
      Mermaid 오류: {error}
    </p>
  );
  return <div ref={ref} className="overflow-x-auto rounded-xl bg-white border border-gray-100 p-3 [&_svg]:max-w-full" />;
}

// ─── types ────────────────────────────────────────────────────────────────────

interface LogEntry {
  id: string;
  content: string;
  createdAt: string;
}

interface Project {
  id: string;
  title: string;
  status: string;
  description: string;
  techStack: string;
  architectureMermaid: string;
  githubUrl: string;
  resumeBullets: string;
  totalMinutes: number;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  logs: LogEntry[];
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function parseBullets(raw: string): string[] {
  if (!raw) return [];
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

function parseTechStack(raw: string): string[] {
  if (!raw.trim()) return [];
  try {
    const arr = JSON.parse(raw) as string[];
    if (Array.isArray(arr)) return arr.filter(Boolean);
  } catch { /* fallthrough */ }
  return raw.split(",").map((t) => t.trim()).filter(Boolean);
}

function daysBetween(a: string, b: string) {
  const diff = new Date(b).getTime() - new Date(a).getTime();
  return Math.max(0, Math.round(diff / 86_400_000));
}

function parseInsightsProjects(markdown: string): { title: string; description: string }[] {
  const section = markdown.split(/##\s*추천\s*포트폴리오\s*프로젝트/i)[1] ?? "";
  const body = section.split(/##\s/)[0];
  const results: { title: string; description: string }[] = [];
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/(?:\d+\.\s*)?\*\*(.+?)\*\*\s*[—\-–]\s*(.+)/);
    if (m) results.push({ title: m[1].trim(), description: m[2].trim() });
  }
  return results;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  planning:    { label: "계획중",  color: "bg-gray-100 text-gray-600",    dot: "bg-gray-400"   },
  in_progress: { label: "진행중",  color: "bg-blue-100 text-blue-700",    dot: "bg-blue-500"   },
  done:        { label: "완료",    color: "bg-green-100 text-green-700",  dot: "bg-green-500"  },
};
const STATUS_ORDER = ["planning", "in_progress", "done"] as const;

// ─── sub-components ───────────────────────────────────────────────────────────

function TechChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 text-[12px] font-medium text-indigo-700">
      {label}
      <button onClick={onRemove} className="text-indigo-400 hover:text-indigo-600 leading-none text-[10px]">✕</button>
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="shrink-0 text-[10px] px-2 py-0.5 rounded border border-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
    >
      {copied ? "✓" : "복사"}
    </button>
  );
}

// ─── ProjectCard ──────────────────────────────────────────────────────────────

function ProjectCard({
  project,
  expanded,
  onToggle,
  onUpdate,
  onDelete,
}: {
  project: Project;
  expanded: boolean;
  onToggle: () => void;
  onUpdate: (id: string, data: Partial<Project>) => void;
  onDelete: (id: string) => void;
}) {
  const [logInput, setLogInput] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>(project.logs);
  const [bullets, setBullets] = useState<string[]>(parseBullets(project.resumeBullets));
  const [generatingResume, setGeneratingResume] = useState(false);
  const [techStack, setTechStack] = useState<string[]>(parseTechStack(project.techStack));
  const [techInput, setTechInput] = useState("");
  const [archMode, setArchMode] = useState<"edit" | "preview">("edit");
  const [archValue, setArchValue] = useState(project.architectureMermaid ?? "");
  const titleRef = useRef<HTMLInputElement>(null);
  const archRef = useRef<HTMLTextAreaElement>(null);
  const githubRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);

  const status = STATUS_CONFIG[project.status] ?? STATUS_CONFIG.planning;

  function patch(data: Record<string, unknown>) {
    fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then((r) => r.json()).then((d) => onUpdate(project.id, d.project));
  }

  function cycleStatus() {
    const idx = STATUS_ORDER.indexOf(project.status as typeof STATUS_ORDER[number]);
    const next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
    patch({ status: next });
  }

  function addTech(tag: string) {
    const updated = [...techStack, tag];
    setTechStack(updated);
    patch({ techStack: updated.join(", ") });
  }

  function removeTech(tag: string) {
    const updated = techStack.filter((t) => t !== tag);
    setTechStack(updated);
    patch({ techStack: updated.join(", ") });
  }

  async function addLog() {
    if (!logInput.trim()) return;
    const res = await fetch(`/api/projects/${project.id}/logs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: logInput.trim() }),
    });
    const d = await res.json();
    setLogs((prev) => [...prev, d.log]);
    setLogInput("");
  }

  async function removeLog(logId: string) {
    await fetch(`/api/projects/${project.id}/logs?logId=${logId}`, { method: "DELETE" });
    setLogs((prev) => prev.filter((l) => l.id !== logId));
  }

  async function generateResume() {
    setGeneratingResume(true);
    const res = await fetch(`/api/projects/${project.id}/resume`, { method: "POST" });
    const d = await res.json();
    if (d.bullets) setBullets(d.bullets);
    setGeneratingResume(false);
  }

  const durationDays =
    project.startedAt && project.finishedAt
      ? daysBetween(project.startedAt, project.finishedAt)
      : null;

  return (
    <div className={cn(
      "rounded-2xl border bg-white overflow-hidden transition-shadow",
      expanded ? "border-indigo-200 shadow-md" : "border-gray-100 hover:border-gray-200 hover:shadow-sm"
    )}>
      {/* Card header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-start gap-3">
          {/* Status dot + toggle */}
          <button
            onClick={cycleStatus}
            title="클릭하여 상태 변경"
            className={cn("mt-0.5 shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-medium flex items-center gap-1.5 transition-colors", status.color)}
          >
            <span className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
            {status.label}
          </button>

          {/* Title */}
          <input
            ref={titleRef}
            defaultValue={project.title}
            onBlur={(e) => { if (e.target.value.trim()) patch({ title: e.target.value.trim() }); }}
            className="flex-1 min-w-0 text-[14px] font-semibold text-gray-900 bg-transparent outline-none placeholder-gray-300 border-b border-transparent focus:border-indigo-200"
            placeholder="프로젝트 제목"
          />

          {/* Expand / delete */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onToggle}
              className="text-[11px] text-indigo-500 hover:text-indigo-700 font-medium px-2 py-0.5 rounded-lg hover:bg-indigo-50 transition-colors"
            >
              {expanded ? "접기 ▲" : "상세 ▼"}
            </button>
            <button
              onClick={() => { if (confirm("삭제하시겠습니까?")) onDelete(project.id); }}
              className="text-gray-300 hover:text-red-400 text-sm px-1 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Tech stack chips */}
        {techStack.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {techStack.map((t) => (
              <TechChip key={t} label={t} onRemove={() => removeTech(t)} />
            ))}
          </div>
        )}

        {/* GitHub link */}
        {project.githubUrl && (
          <a
            href={project.githubUrl.startsWith("http") ? project.githubUrl : `https://${project.githubUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1 text-[12px] text-indigo-500 hover:text-indigo-700"
          >
            🐙 {project.githubUrl.replace(/^https?:\/\//, "")} ↗
          </a>
        )}
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-gray-100 px-4 py-4 space-y-5">

          {/* Description */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1">설명</label>
            <textarea
              ref={descRef}
              defaultValue={project.description}
              onBlur={(e) => patch({ description: e.target.value })}
              rows={2}
              placeholder="프로젝트 설명을 입력하세요"
              className="w-full text-[13px] text-gray-800 bg-gray-50 rounded-xl border border-gray-100 px-3 py-2 outline-none focus:border-indigo-200 focus:bg-white resize-none transition"
            />
          </div>

          {/* Tech stack input */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">기술 스택</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {techStack.map((t) => (
                <TechChip key={t} label={t} onRemove={() => removeTech(t)} />
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === ",") && techInput.trim()) {
                    e.preventDefault();
                    addTech(techInput.trim().replace(/,$/, ""));
                    setTechInput("");
                  }
                }}
                placeholder="기술 입력 후 Enter"
                className="flex-1 text-[13px] text-gray-800 bg-gray-50 rounded-xl border border-gray-100 px-3 py-1.5 outline-none focus:border-indigo-200 focus:bg-white transition"
              />
              <button
                onClick={() => { if (techInput.trim()) { addTech(techInput.trim()); setTechInput(""); } }}
                className="text-[12px] text-white bg-indigo-500 hover:bg-indigo-600 rounded-xl px-3 py-1.5 transition-colors"
              >
                추가
              </button>
            </div>
          </div>

          {/* GitHub */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1">GitHub 링크</label>
            <input
              ref={githubRef}
              defaultValue={project.githubUrl}
              onBlur={(e) => patch({ githubUrl: e.target.value.trim() })}
              placeholder="https://github.com/..."
              className="w-full text-[13px] text-gray-800 bg-gray-50 rounded-xl border border-gray-100 px-3 py-2 outline-none focus:border-indigo-200 focus:bg-white transition"
            />
          </div>

          {/* Architecture diagram (Mermaid) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">아키텍처 다이어그램</label>
              <div className="flex rounded-lg border border-gray-200 overflow-hidden text-[11px] font-medium">
                <button
                  onClick={() => setArchMode("edit")}
                  className={cn("px-2.5 py-0.5 transition-colors", archMode === "edit" ? "bg-indigo-500 text-white" : "text-gray-500 hover:bg-gray-50")}
                >
                  편집
                </button>
                <button
                  onClick={() => setArchMode("preview")}
                  className={cn("px-2.5 py-0.5 transition-colors", archMode === "preview" ? "bg-indigo-500 text-white" : "text-gray-500 hover:bg-gray-50")}
                >
                  미리보기
                </button>
              </div>
            </div>
            {archMode === "edit" ? (
              <textarea
                ref={archRef}
                value={archValue}
                onChange={(e) => setArchValue(e.target.value)}
                onBlur={() => patch({ architectureMermaid: archValue })}
                rows={6}
                placeholder={`flowchart LR\n  Browser --> NextJS\n  NextJS --> Scraper\n  NextJS --> DB[(SQLite)]`}
                className="w-full text-[12px] font-mono text-gray-800 bg-gray-50 rounded-xl border border-gray-100 px-3 py-2.5 outline-none focus:border-indigo-200 focus:bg-white resize-y transition"
              />
            ) : (
              <MermaidDiagram code={archValue} />
            )}
            <p className="text-[10px] text-gray-400 mt-1">
              <a href="https://mermaid.js.org/syntax/flowchart.html" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Mermaid</a> 문법 지원 (flowchart, sequenceDiagram 등)
            </p>
          </div>

          {/* Resume bullets */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">이력서 문장</label>
              <button
                onClick={generateResume}
                disabled={generatingResume}
                className="flex items-center gap-1.5 text-[11px] font-medium text-white bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 rounded-lg px-2.5 py-1 transition-colors"
              >
                {generatingResume ? <span className="animate-pulse">생성 중...</span> : "✦ AI 생성"}
              </button>
            </div>
            {bullets.length > 0 ? (
              <ul className="space-y-2">
                {bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px] text-gray-700 leading-relaxed bg-gray-50 rounded-xl px-3 py-2">
                    <span className="text-indigo-400 mt-0.5 shrink-0">•</span>
                    <span className="flex-1">{b}</span>
                    <CopyButton text={b} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-gray-400 text-center py-3 bg-gray-50 rounded-xl">
                AI 생성 버튼을 눌러 이력서 문장을 만드세요
              </p>
            )}
          </div>

          {/* Problem solving logs */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">문제 해결 로그</label>
            {logs.length > 0 && (
              <ul className="space-y-2 mb-2">
                {logs.map((log) => (
                  <li key={log.id} className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                    <span className="text-amber-400 text-[11px] mt-0.5 shrink-0">🔧</span>
                    <p className="flex-1 text-[12px] text-gray-700 leading-relaxed whitespace-pre-wrap">{log.content}</p>
                    <button
                      onClick={() => removeLog(log.id)}
                      className="shrink-0 text-gray-300 hover:text-red-400 text-[11px] transition-colors"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <input
                value={logInput}
                onChange={(e) => setLogInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addLog(); } }}
                placeholder="문제 상황 또는 해결 방법 입력 후 Enter"
                className="flex-1 text-[13px] text-gray-800 bg-gray-50 rounded-xl border border-gray-100 px-3 py-1.5 outline-none focus:border-amber-200 focus:bg-white transition"
              />
              <button
                onClick={addLog}
                className="text-[12px] text-white bg-amber-500 hover:bg-amber-600 rounded-xl px-3 py-1.5 transition-colors"
              >
                추가
              </button>
            </div>
          </div>

          {/* Time to finish */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">기간</label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-gray-500">시작</span>
                <input
                  type="date"
                  defaultValue={project.startedAt ?? ""}
                  onBlur={(e) => patch({ startedAt: e.target.value || null })}
                  className="text-[12px] text-gray-800 bg-gray-50 border border-gray-100 rounded-lg px-2 py-1 outline-none focus:border-indigo-200 transition"
                />
              </div>
              <span className="text-gray-400">→</span>
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-gray-500">완료</span>
                <input
                  type="date"
                  defaultValue={project.finishedAt ?? ""}
                  onBlur={(e) => patch({ finishedAt: e.target.value || null })}
                  className="text-[12px] text-gray-800 bg-gray-50 border border-gray-100 rounded-lg px-2 py-1 outline-none focus:border-indigo-200 transition"
                />
              </div>
              {durationDays !== null && (
                <span className="text-[12px] font-semibold text-indigo-600 bg-indigo-50 rounded-lg px-2.5 py-1">
                  {durationDays}일
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ImportPanel ──────────────────────────────────────────────────────────────

function ImportPanel({ onImport }: { onImport: (title: string, description: string) => void }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "empty">("idle");
  const [items, setItems] = useState<{ title: string; description: string }[]>([]);
  const [added, setAdded] = useState<Set<string>>(new Set());

  function load() {
    setState("loading");
    fetch("/api/insights")
      .then((r) => r.json())
      .then((d) => {
        if (!d.insights) { setState("empty"); return; }
        const parsed = parseInsightsProjects(d.insights);
        if (parsed.length === 0) { setState("empty"); return; }
        setItems(parsed);
        setState("done");
      })
      .catch(() => setState("empty"));
  }

  function handleAdd(item: { title: string; description: string }) {
    onImport(item.title, item.description);
    setAdded((prev) => new Set(prev).add(item.title));
  }

  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-indigo-800">✦ 인사이트 추천 프로젝트</p>
        {state === "idle" && (
          <button
            onClick={load}
            className="text-[12px] font-medium text-indigo-600 border border-indigo-200 hover:bg-indigo-50 rounded-lg px-3 py-1 transition-colors"
          >
            불러오기
          </button>
        )}
      </div>

      {state === "loading" && (
        <p className="text-[12px] text-indigo-400 animate-pulse">인사이트 분석 결과를 불러오는 중...</p>
      )}
      {state === "empty" && (
        <p className="text-[12px] text-gray-500">
          저장된 공고 탭에서 AI 인사이트 분석을 먼저 실행해주세요.
        </p>
      )}
      {state === "done" && items.map((item) => (
        <div key={item.title} className="flex items-start gap-3 bg-white rounded-xl border border-indigo-100 px-3 py-2.5">
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-gray-800">{item.title}</p>
            <p className="text-[12px] text-gray-500 mt-0.5 line-clamp-2">{item.description}</p>
          </div>
          <button
            onClick={() => handleAdd(item)}
            disabled={added.has(item.title)}
            className={cn(
              "shrink-0 text-[12px] font-medium rounded-lg px-2.5 py-1 transition-colors",
              added.has(item.title)
                ? "text-green-600 bg-green-50 border border-green-100"
                : "text-indigo-600 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100"
            )}
          >
            {added.has(item.title) ? "✓ 추가됨" : "+ 추가"}
          </button>
        </div>
      ))}
    </div>
  );
}

// ─── ProjectView (main) ───────────────────────────────────────────────────────

export function ProjectView() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjects(d.projects ?? []))
      .finally(() => setLoading(false));
  }, []);

  async function createProject(title: string, description = "") {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });
    const d = await res.json();
    if (d.project) {
      setProjects((prev) => [d.project, ...prev]);
      setExpandedId(d.project.id);
    }
  }

  async function handleAdd() {
    if (!newTitle.trim()) return;
    setAdding(true);
    await createProject(newTitle.trim());
    setNewTitle("");
    setAdding(false);
  }

  function handleUpdate(id: string, updated: Partial<Project>) {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...updated } : p)));
  }

  async function handleDelete(id: string) {
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (expandedId === id) setExpandedId(null);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-0 flex gap-2">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleAdd(); }}
            placeholder="새 프로젝트 이름 입력 후 Enter"
            className="flex-1 min-w-0 text-[13px] text-gray-800 bg-white border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-300 transition"
          />
          <button
            onClick={handleAdd}
            disabled={adding || !newTitle.trim()}
            className="shrink-0 text-[13px] font-medium text-white bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 rounded-xl px-4 py-2 transition-colors"
          >
            + 추가
          </button>
        </div>
        <button
          onClick={() => setShowImport((v) => !v)}
          className={cn(
            "shrink-0 text-[12px] font-medium rounded-xl px-3 py-2 border transition-colors",
            showImport
              ? "bg-indigo-50 border-indigo-200 text-indigo-700"
              : "bg-white border-gray-200 text-gray-500 hover:border-indigo-200 hover:text-indigo-600"
          )}
        >
          ✦ 인사이트에서 가져오기
        </button>
      </div>

      {/* Import panel */}
      {showImport && (
        <ImportPanel
          onImport={(title, description) => createProject(title, description)}
        />
      )}

      {/* Projects */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="rounded-2xl border border-gray-100 bg-white p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="h-5 w-14 rounded-lg bg-gray-100" />
                <div className="flex-1 h-5 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-3xl mb-3">🗂️</p>
          <p className="text-sm font-medium text-gray-600">아직 프로젝트가 없습니다</p>
          <p className="text-[12px] text-gray-400 mt-1">위에서 직접 추가하거나 인사이트에서 가져오세요</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              expanded={expandedId === p.id}
              onToggle={() => setExpandedId((id) => (id === p.id ? null : p.id))}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
