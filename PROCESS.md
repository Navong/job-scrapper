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

## Phase 9 — AI Summarizer (`/api/summarize`)

- **Puppeteer** renders each job page, scrolls to trigger lazy loading, extracts DOM text from main frame + child iframes
- **JobKorea CorpEditor images**: job description embedded as a single tall image (`file2.jobkorea.co.kr/Net/Mng/DownImage/CorpEditor`) inside `GI_Read_Comt_Ifrm` — extracted by collecting `<img>` srcs from all frames, downloading images >30KB (up to 4), sending to Claude multimodal
- **Saramin** blocks Puppeteer (relay/view URLs require session, continuous analytics requests prevent `networkidle2`) → use `domcontentloaded` + normalize relay URL to `/zf_user/jobs/view?rec_idx={id}`
- **Wanted** is a React SPA → fetch `wanted.co.kr/api/v4/jobs/{id}` JSON API directly (no Puppeteer), maps `detail.intro/main_tasks/requirements/preferred_points/benefits` to structured text
- **Cache**: `summary` column on `Job` model; `GET /api/summarize?url=` for cache-only check; `POST /api/summarize` saves after generation; skips re-summarize on cache hit unless images uploaded
- `claude-sonnet-4-6`, `max_tokens: 1000`, prompt asks for 3–5 bullets per section in Korean

---

## Phase 10 — Saramin Screenshot Upload

- Saramin jobs can't be auto-scraped → modal shows screenshot upload flow
- **Wide modal layout** (`max-w-6xl`): left panel = embedded iframe (scaled to 65% via CSS transform), right panel = upload + AI summary
- **Multi-screenshot**: `UploadZone` accepts `multiple` files; thumbnails grid with per-image remove; sends `images[]` array to `/api/summarize`
- **Clipboard auto-load**: `navigator.clipboard.read()` on modal open; `paste` event listener for Ctrl+V; appends to image list
- **Capture button**: `navigator.mediaDevices.getDisplayMedia({ preferCurrentTab: true })` — client-side tab capture, one frame grabbed then stream stopped immediately; no server round-trip

---

## Phase 11 — Insights & References

- `GET /api/insights` — fetches saved jobs with non-null summaries, sends to `claude-sonnet-4-6` for portfolio project recommendations + skill gap analysis
- `GET /api/insights/references` — pure keyword logic (Korean→English tag map), 4 hardcoded Tavily search queries, returns up to 12 deduplicated GitHub/blog results
- `InsightsPanel.tsx` — collapsible purple panel in SavedJobsView; "재분석" button re-runs without toggling panel
- `ReferencesSection.tsx` — 2-column card grid with source type badges (GitHub/Blog/Tutorial)
- Markdown rendering: `react-markdown` + `remark-gfm` + `@tailwindcss/typography`; descendant selectors `[&_h2]` override typography defaults to small sizes

---

## Phase 12 — Wanted Scraper

- **Tier 1**: `GET wanted.co.kr/api/v4/jobs?country=kr&query={keyword}&...` — JSON API, maps `company.name`, `address.location`, `reward.formatted_total`, `experience_level.name`, `tags[].title`
- **`country=kr` is required** — API returns 422 without it
- **Tier 2 fallback**: LLM vision screenshot (Wanted is a React SPA, HTML scraping yields nothing)
- Job URL: `wanted.co.kr/wd/{id}`; site color: rose/pink

---

## Phase 13 — UX Polish

- **Favorite button in modal** (`useSaved` context) — star/unsave in footer of both Saramin wide layout and regular modal
- **SavedJobsView unsave fix** — filter displayed jobs by `isSaved(url)` reactively; cards disappear immediately on unsave without refetch
- **State reset per job** — `useEffect` on `job.url` resets all modal state when job changes
- **LLM migration**: `textExtractor` + `visionExtractor` migrated from Claude to Gemini Flash 2.0 (`gemini-2.0-flash`) via `@google/genai`; references route removed LLM entirely (pure string logic)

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
| Saramin iframe embed | No X-Frame-Options headers → can be embedded; used for in-modal job preview |
| `getDisplayMedia` for capture | Cross-origin iframe DOM inaccessible; Puppeteer blocked by Saramin bot detection → browser tab capture is the only reliable client-side option |
| Wanted `country=kr` required | API returns 422 without it; discovered by inspecting the error response body |
| Wanted JSON API over Puppeteer | `/api/v4/jobs/{id}` returns fully structured `detail.*` fields — faster, more reliable than rendering the React SPA |
| `isSaved` filter in SavedJobsView | `job.saved` is stale after toggle; filter by live context state so unsave removes card immediately |
| `[&_tag]` descendant vs `[&>tag]` direct child | Direct child selectors miss bold/italic inside list items — descendant selectors required for prose overrides |
