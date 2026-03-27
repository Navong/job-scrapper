import type { SiteSource } from "@/shared/types/job";

export const SITE_LABELS: Record<SiteSource, string> = {
  jobkorea: "잡코리아",
  saramin: "사람인",
  kowork: "Kowork",
  wanted: "원티드",
};

export const SITE_BADGE_CLASSES: Record<SiteSource, string> = {
  jobkorea: "bg-blue-100 text-blue-700",
  saramin: "bg-emerald-100 text-emerald-700",
  kowork: "bg-orange-100 text-orange-700",
  wanted: "bg-rose-100 text-rose-700",
};

export const SITE_ACCENT_CLASSES: Record<SiteSource, string> = {
  jobkorea: "bg-blue-500",
  saramin: "bg-emerald-500",
  kowork: "bg-orange-500",
  wanted: "bg-rose-500",
};

export const SITE_ORDER: SiteSource[] = ["jobkorea", "saramin", "kowork", "wanted"];

export const EXPERIENCE_OPTIONS = [
  { value: "", label: "경력 무관" },
  { value: "신입", label: "신입" },
  { value: "1년이상", label: "1년 이상" },
  { value: "3년이상", label: "3년 이상" },
  { value: "5년이상", label: "5년 이상" },
  { value: "10년이상", label: "10년 이상" },
];
