import { JobCard } from "./JobCard";
import { ErrorBanner } from "./ErrorBanner";
import type { AggregatedResults, ScraperError } from "@/shared/types/job";
import { SITE_LABELS } from "@/shared/constants/sites";

interface ResultsGridProps {
  data: AggregatedResults;
}

export function ResultsGrid({ data }: ResultsGridProps) {
  const errors = data.results.filter(
    (r): r is ScraperError => r.error !== null
  );
  const allJobs = data.results.flatMap((r) => r.jobs);

  const siteCounts = data.results
    .filter((r) => r.error === null)
    .map((r) => `${SITE_LABELS[r.site]} ${r.jobs.length}건`)
    .join(" · ");

  return (
    <div className="space-y-4">
      <ErrorBanner errors={errors} />

      {allJobs.length > 0 ? (
        <>
          <p className="text-sm text-gray-500">
            총 <strong className="text-gray-800">{allJobs.length}건</strong>{" "}
            {siteCounts && <span>({siteCounts})</span>}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {allJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </>
      ) : errors.length === 0 ? (
        <div className="py-16 text-center text-gray-500">
          <p className="text-lg">검색 결과가 없습니다.</p>
          <p className="text-sm">다른 키워드로 검색해보세요.</p>
        </div>
      ) : null}
    </div>
  );
}
