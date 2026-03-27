# Implementation Process

## What We Built

### Project
A Next.js 15 fullstack app that scrapes three Korean job sites simultaneously, persists results to SQLite, and exposes a unified search UI.

---

## Phase 1 — Scaffold
- Ran `create-next-app@15` with TypeScript, Tailwind CSS 4, ESLint, App Router, `src/` dir
- Installed additional packages: `axios`, `cheerio`, `@anthropic-ai/sdk`, `@prisma/client`, `playwright`, `clsx`, `tailwind-merge`
- Installed dev deps: `prisma`, `@types/better-sqlite3`
- Ran `npx playwright install chromium` for the vision fallback
- Renamed app from `temp-scaffold` → `korean-job-scraper` in `package.json`
- Switched build script from `--turbopack` to webpack (Turbopack broke on `@libsql/hrana-client` LICENSE file)

---

## Phase 2 — Database (Prisma 7 + SQLite)
- Ran `npx prisma init --datasource-provider sqlite`
- Discovered Prisma 7 no longer supports `url` in `schema.prisma` — URL moved to `prisma.config.ts`
- Defined `Job` model in `prisma/schema.prisma` with fields: `id`, `source`, `title`, `company`, `location`, `experience`, `salary`, `deadline`, `tags` (JSON string), `url` (unique), `postedAt`, `scrapedAt`, `parseMethod`
- Ran `npx prisma migrate dev --name init` → created `prisma/dev.db`
- Prisma 7 client requires a driver adapter — installed `@prisma/adapter-libsql` + `@libsql/client`
- Created `src/lib/prisma.ts` singleton using `PrismaLibSql` adapter with `DATABASE_URL` from env
- Imported from `@/generated/prisma/client` (no `index.ts` in generated dir)

---

## Phase 3 — Shared Types & Scraper Infrastructure
- `src/shared/types/job.ts` — `JobListing`, `ScraperResult`, `ScraperError`, `ScraperResponse`, `SearchParams`, `AggregatedResults`, `SiteSource`, `ParseMethod`
- `src/shared/constants/sites.ts` — labels, badge Tailwind classes, site order, experience options
- `src/shared/utils/cn.ts` — `clsx` + `tailwind-merge` helper
- `src/features/scrapers/httpClient.ts` — axios instance with browser-mimicking headers (User-Agent, Accept-Language ko-KR, Referer google.com)
- `src/features/scrapers/cache.ts` — module-level TTL cache (`Map` with `expiresAt`), 5-min default, keyed by `{site}:{keyword}:{page}`
- `src/features/scrapers/rateLimiter.ts` — per-domain minimum gap (1s default), prevents hammering sites

---

## Phase 4 — LLM Text + Vision Extractors
- `src/features/scrapers/llm/client.ts` — Anthropic SDK singleton
- `src/features/scrapers/llm/textExtractor.ts`
  - Strips HTML with cheerio (removes scripts, nav, footer), truncates to 12,000 chars
  - Sends to `claude-haiku-4-5-20251001` with system prompt instructing JSON array output
  - Parses JSON, strips accidental markdown fences, maps to `JobListing[]`
- `src/features/scrapers/llm/visionExtractor.ts`
  - Launches Playwright Chromium headless, navigates to URL, takes JPEG screenshot (1280×900)
  - Sends base64 image to `claude-sonnet-4-6` vision
  - Same JSON extraction and mapping as text extractor

---

## Phase 5 — Scrapers (3-tier fallback each)

### JobKorea (`src/features/scrapers/jobkorea/`)
- Search URL: `https://www.jobkorea.co.kr/Search/?stype=4&searchTxt={keyword}&Page_No={page}`
- Selectors: `li.list-item` → title `.list-title .title`, company `.list-company-name a`, tags `.list-recruitSkill span`, deadline `.list-date`
- Fallback chain: selectors → LLM text → LLM vision

### Saramin (`src/features/scrapers/saramin/`)
- Optional REST API via `SARAMIN_API_KEY` env var (`oapi.saramin.co.kr`)
- Search URL: `https://www.saramin.co.kr/zf_user/search/recruit?searchword={keyword}&recruitPage={page}`
- Selectors: `.item_recruit` → title `.job_tit a`, company `.corp_name a`, conditions `.job_condition span`
- Fallback chain: API (if key set) → selectors → LLM text → LLM vision

### Kowork (`src/features/scrapers/kowork/`)
- Primary: extracts `<script id="__NEXT_DATA__">` JSON, tries multiple `pageProps` paths
- Fallback: scans all `pageProps` values for arrays of job-like objects
- Fallback chain: `__NEXT_DATA__` → LLM text → LLM vision

---

## Phase 6 — API Routes
- `POST /api/search` — validates params, checks TTL cache, runs scrapers in parallel via `Promise.allSettled`, upserts all jobs to SQLite (fire-and-forget), returns `AggregatedResults`
- `GET /api/jobs` — paginated DB query with optional `source` and `keyword` filters
- `GET /api/health` — returns `{ status: "ok", timestamp }`
- `GET /api/scrape/{jobkorea|saramin|kowork}` — individual test endpoints (accepts `?keyword=&page=`)

---

## Phase 7 — UI
- `src/components/ui/` — `Button`, `Input`, `Select`, `Spinner` primitives
- `src/features/search/components/SiteSelector.tsx` — toggle buttons (pill style, colored when active)
- `src/features/search/components/FilterPanel.tsx` — experience dropdown
- `src/features/search/components/SearchForm.tsx` — composes the above with keyword input and submit
- `src/features/search/hooks/useSearch.ts` — client-side state machine (`idle → loading → success/error`)
- `src/features/results/components/SourceBadge.tsx` — color-coded badge (JobKorea=blue, Saramin=green, Kowork=orange) + purple AI badge when `parseMethod` is `llm-text` or `llm-vision`
- `src/features/results/components/JobCard.tsx` — card with title, company, location, experience, salary, deadline, tags (max 5 shown)
- `src/features/results/components/LoadingSkeleton.tsx` — 9 animated placeholder cards
- `src/features/results/components/ErrorBanner.tsx` — per-site Korean error messages
- `src/features/results/components/ResultsGrid.tsx` — 3-col responsive grid with result count
- `src/features/results/components/SavedJobsView.tsx` — paginated saved jobs from DB with source filter
- `src/app/page.tsx` — two-tab layout: 검색 (search) / 저장된 공고 (saved jobs)

---

## Phase 8 — Config & Polish
- `next.config.ts` — `serverExternalPackages` for cheerio, playwright, @libsql/* family to prevent client bundling
- `.env.local` — `DATABASE_URL`, placeholders for `ANTHROPIC_API_KEY`, `SARAMIN_API_KEY`
- `.env.example` — documents all env vars with defaults
- `.gitignore` — keeps `.env.local`, `prisma/*.db`, `src/generated/prisma` out of git
- `package.json` name corrected to `korean-job-scraper`

---

## Key Decisions & Lessons Learned

| Decision | Reason |
|----------|--------|
| Webpack over Turbopack | Turbopack parses LICENSE files as JS — broke `@libsql/hrana-client` |
| Prisma 7 driver adapter required | Prisma 7 removed `url` from `schema.prisma`; now needs `@prisma/adapter-libsql` |
| Import from `@/generated/prisma/client` | Generated dir has no `index.ts`; must import the specific file |
| `Promise.allSettled` in search route | One site failing shouldn't block results from the others |
| LLM fallback as tier 2+3 | Scraper selectors break when sites update; LLM provides a resilient backup |
| Korean UI text | All three sites are Korean; user confirmed Korean-only output |
