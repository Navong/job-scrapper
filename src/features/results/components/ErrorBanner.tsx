import { SITE_LABELS } from "@/shared/constants/sites";
import type { ScraperError } from "@/shared/types/job";

interface ErrorBannerProps {
  errors: ScraperError[];
}

export function ErrorBanner({ errors }: ErrorBannerProps) {
  if (errors.length === 0) return null;
  return (
    <div className="space-y-2">
      {errors.map((e) => (
        <div
          key={e.site}
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="mt-0.5">⚠️</span>
          <span>
            <strong>{SITE_LABELS[e.site]}</strong> 스크래핑 실패:{" "}
            {e.error.code === "RATE_LIMITED"
              ? "요청이 너무 많습니다. 잠시 후 다시 시도하세요."
              : e.error.code === "PARSE_ERROR"
              ? "결과를 찾을 수 없습니다."
              : e.error.code === "NETWORK_ERROR"
              ? "네트워크 오류가 발생했습니다."
              : e.error.message}
          </span>
        </div>
      ))}
    </div>
  );
}
