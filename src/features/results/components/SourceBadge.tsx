import { cn } from "@/shared/utils/cn";
import { SITE_BADGE_CLASSES, SITE_LABELS } from "@/shared/constants/sites";
import type { SiteSource, ParseMethod } from "@/shared/types/job";

interface SourceBadgeProps {
  source: SiteSource;
  parseMethod?: ParseMethod;
  size?: "sm" | "xs";
}

export function SourceBadge({ source, parseMethod, size = "xs" }: SourceBadgeProps) {
  const px = size === "sm" ? "px-2.5 py-1" : "px-2 py-0.5";
  const text = size === "sm" ? "text-xs" : "text-[11px]";
  return (
    <div className="flex items-center gap-1">
      <span className={cn("rounded-md font-semibold tracking-wide", px, text, SITE_BADGE_CLASSES[source])}>
        {SITE_LABELS[source]}
      </span>
      {parseMethod && parseMethod !== "selector" && (
        <span className={cn("rounded-md bg-violet-100 font-semibold text-violet-700 tracking-wide", px, text)}>
          {parseMethod === "llm-vision" ? "AI 👁" : "AI"}
        </span>
      )}
    </div>
  );
}
