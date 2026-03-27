export function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          className="flex overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm animate-pulse"
        >
          {/* Accent bar */}
          <div className="w-1 shrink-0 bg-gray-200" />

          {/* Body */}
          <div className="flex flex-1 flex-col gap-3 p-4">
            {/* Badge row */}
            <div className="flex justify-between">
              <div className="h-4 w-14 rounded-md bg-gray-200" />
              <div className="h-4 w-4 rounded bg-gray-100" />
            </div>

            {/* Title + company */}
            <div className="space-y-2">
              <div className="h-4 w-5/6 rounded bg-gray-200" />
              <div className="h-3 w-1/2 rounded bg-gray-200" />
            </div>

            {/* Meta */}
            <div className="flex gap-2">
              <div className="h-3 w-20 rounded bg-gray-100" />
              <div className="h-3 w-16 rounded bg-gray-100" />
            </div>

            {/* Tags */}
            <div className="flex gap-1.5">
              <div className="h-5 w-10 rounded-lg bg-gray-100" />
              <div className="h-5 w-14 rounded-lg bg-gray-100" />
              <div className="h-5 w-8 rounded-lg bg-gray-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
