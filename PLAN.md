# Korean Job Scraper — Next.js 15 Fullstack

## Overview
Fullstack Next.js 15 app scraping three Korean job sites (JobKorea, Saramin, Kowork), with LLM text + vision fallback for robust parsing, unified search UI, and SQLite persistence via Prisma.

---

## Tech Stack
- **Framework**: Next.js 15 (App Router, TypeScript)
- **Styling**: Tailwind CSS 4
- **Scraping**: `axios` + `cheerio` (primary); Playwright screenshot (vision fallback)
- **LLM / Vision**: Claude API (`claude-haiku-4-5` for cost, `claude-sonnet-4-6` for accuracy)
  - **Text mode**: Send raw page HTML/text to Claude → extract structured job data
  - **Vision mode**: Take Playwright screenshot → send to Claude Vision → extract job data
- **Database**: SQLite + Prisma ORM
- **Saramin API**: Optional (`SARAMIN_API_KEY` env var)

---

## Directory Structure

```
job-scrapper/
├── .env.local / .env.example
├── PLAN.md
├── prisma/
│   └── schema.prisma               # Job model + SQLite datasource
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                # Search UI (client wrapper)
│   │   ├── globals.css
│   │   └── api/
│   │       ├── search/route.ts     # POST — orchestrate scrapers, save to DB
│   │       ├── jobs/route.ts       # GET — query saved jobs
│   │       └── health/route.ts
│   ├── features/
│   │   ├── scrapers/               # Server-only
│   │   │   ├── types.ts
│   │   │   ├── cache.ts            # In-memory TTL cache (5 min)
│   │   │   ├── rateLimiter.ts      # 1s per-domain delay
│   │   │   ├── httpClient.ts       # axios with browser-mimicking headers
│   │   │   ├── llm/
│   │   │   │   ├── client.ts       # Anthropic SDK singleton
│   │   │   │   ├── textExtractor.ts  # HTML → Claude text → JobListing[]
│   │   │   │   └── visionExtractor.ts # Playwright screenshot → Claude vision → JobListing[]
│   │   │   ├── jobkorea/           # scraper.ts, parser.ts, selectors.ts
│   │   │   ├── saramin/            # scraper.ts, htmlParser.ts, selectors.ts, apiClient.ts
│   │   │   └── kowork/             # scraper.ts, nextDataParser.ts, selectors.ts
│   │   ├── search/
│   │   │   ├── components/         # SearchBar, SiteSelector, FilterPanel, SearchForm
│   │   │   └── hooks/useSearch.ts
│   │   └── results/
│   │       └── components/         # ResultsGrid, JobCard, SourceBadge, LoadingSkeleton, ErrorBanner
│   ├── lib/
│   │   └── prisma.ts               # Prisma client singleton
│   ├── shared/
│   │   ├── types/job.ts
│   │   ├── constants/sites.ts
│   │   └── utils/cn.ts
│   └── components/ui/              # Button, Input, Select, Checkbox, Spinner
```

---

## LLM Text + Vision Architecture

### When LLM is triggered
Each scraper has a 3-tier fallback chain:

```
1. Primary: cheerio CSS selectors  →  structured JobListing[]
2. Fallback 1 (text): If selector parse yields 0 results
   → strip HTML to readable text → Claude text prompt → JobListing[]
3. Fallback 2 (vision): If text extraction also fails
   → Playwright screenshot (jpeg, 1280px) → Claude vision prompt → JobListing[]
```

### `src/features/scrapers/llm/client.ts`
```typescript
import Anthropic from '@anthropic-ai/sdk';
// module-level singleton
export const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
```

### `src/features/scrapers/llm/textExtractor.ts`
```typescript
// Takes raw HTML, strips tags to readable text, sends to Claude
// System prompt instructs model to return JSON array of JobListing
export async function extractJobsFromText(
  html: string,
  site: SiteSource,
  keyword: string
): Promise<JobListing[]>

// Prompt structure:
// system: "You are a job listing extractor. Extract all job postings from the
//          provided Korean web page text and return a JSON array..."
// user:   `Site: ${site}\nKeyword searched: ${keyword}\n\nPage content:\n${strippedText}`
// Model:  claude-haiku-4-5-20251001 (fast, cheap for structured extraction)
// Response: parse JSON from assistant message
```

### `src/features/scrapers/llm/visionExtractor.ts`
```typescript
// Launches Playwright (chromium), navigates to URL, takes screenshot
// Sends screenshot bytes as base64 image to Claude Vision
export async function extractJobsFromScreenshot(
  url: string,
  site: SiteSource,
  keyword: string
): Promise<JobListing[]>

// Uses: claude-sonnet-4-6 (vision capable)
// Message content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
//                   { type: 'text', text: 'Extract all job listings visible...' }]
```

### LLM JSON extraction prompt
```
System: You are a Korean job listing data extractor. Given the content of a job search
results page, extract all visible job listings and return ONLY a valid JSON array.
Each object must have these fields (use null if not visible):
{
  "title": string,
  "company": string,
  "location": string | null,
  "experience": string | null,
  "salary": string | null,
  "deadline": string | null,
  "tags": string[],
  "url": string | null
}
Return only the JSON array, no explanation.
```

---

## Data Model (Prisma)

```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Job {
  id          String   @id @default(cuid())
  source      String
  externalId  String?
  title       String
  company     String
  location    String?
  experience  String?
  salary      String?
  deadline    String?
  tags        String   // JSON array as string
  url         String   @unique
  postedAt    String?
  scrapedAt   DateTime @default(now())
  parseMethod String   @default("selector") // 'selector' | 'llm-text' | 'llm-vision'

  @@index([source])
  @@index([scrapedAt])
}
```

---

## Scraper URL Patterns & Selectors

### JobKorea
- Search: `https://www.jobkorea.co.kr/Search/?stype=4&searchTxt={keyword}&Page_No={page}`
- Container: `div.list-default ul.clear`, Item: `li.list-item`
- Title: `.list-title .title`, Company: `.list-company-name`
- Location/exp: `.list-etc-txt`, Tags: `.list-recruitSkill span`, Date: `.list-date`
- Link: `a.list-title-anchor`

### Saramin
- Search: `https://www.saramin.co.kr/zf_user/search/recruit?searchword={keyword}&recruitPage={page}`
- Container: `.list_recruit`, Item: `.item_recruit`
- Title: `.job_tit a`, Company: `.corp_name a`
- Conditions: `.job_condition span`, Tags: `.job_sector a`, Date: `.job_date .date`
- Optional API: `https://oapi.saramin.co.kr/job-search?access-key={KEY}&keywords={keyword}`

### Kowork
- Fetch: `https://kowork.kr/jobs?q={keyword}`
- Primary: Extract `<script id="__NEXT_DATA__">` → JSON.parse → navigate `pageProps`
- Fallback: CSS selectors if `__NEXT_DATA__` path changes
- LLM vision fallback: Playwright screenshot of jobs page

---

## API Routes

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/search` | Scrape sites in parallel (Promise.allSettled), upsert DB, return results |
| GET | `/api/jobs` | Query saved jobs (`?source=&keyword=&page=&limit=`) |
| GET | `/api/health` | `{ status: 'ok', timestamp }` |

---

## Key Interfaces

```typescript
// src/shared/types/job.ts
export type SiteSource = 'jobkorea' | 'saramin' | 'kowork';
export type ParseMethod = 'selector' | 'llm-text' | 'llm-vision';

export interface JobListing {
  id: string;
  source: SiteSource;
  title: string;
  company: string;
  location: string | null;
  experience: string | null;
  salary: string | null;
  deadline: string | null;
  tags: string[];
  url: string;
  postedAt: string | null;
  scrapedAt: string;
  parseMethod: ParseMethod;
}

export interface ScraperResult {
  site: SiteSource; jobs: JobListing[];
  totalCount: number | null; page: number; error: null;
}
export interface ScraperError {
  site: SiteSource; jobs: [];
  totalCount: null; page: number;
  error: { code: 'NETWORK_ERROR' | 'PARSE_ERROR' | 'RATE_LIMITED' | 'AUTH_ERROR' | 'UNKNOWN'; message: string; };
}
export type ScraperResponse = ScraperResult | ScraperError;

export interface SearchParams {
  keyword: string;
  sites: SiteSource[];
  location?: string;
  experience?: string;
  page?: number;
}
```

---

## Environment Variables (`.env.example`)

```
# Claude API (required for LLM text + vision fallback)
ANTHROPIC_API_KEY=

# Saramin optional REST API key
SARAMIN_API_KEY=

# SQLite
DATABASE_URL="file:./dev.db"

# Tuning
CACHE_TTL_MS=300000
RATE_LIMIT_MS=1000

# LLM model selection (defaults shown)
LLM_TEXT_MODEL=claude-haiku-4-5-20251001
LLM_VISION_MODEL=claude-sonnet-4-6
```

---

## NPM Dependencies

```json
{
  "dependencies": {
    "next": "15.x",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "axios": "^1.7.x",
    "cheerio": "^1.0.0",
    "@anthropic-ai/sdk": "^0.x",
    "@prisma/client": "^6.x",
    "playwright": "^1.x",
    "clsx": "^2.x",
    "tailwind-merge": "^2.x"
  },
  "devDependencies": {
    "typescript": "^5.x",
    "@types/node": "^22.x",
    "@types/react": "^19.x",
    "@types/react-dom": "^19.x",
    "tailwindcss": "^4.x",
    "@tailwindcss/postcss": "^4.x",
    "prisma": "^6.x",
    "eslint": "^9.x",
    "eslint-config-next": "15.x"
  }
}
```

---

## Implementation Steps

### Phase 1 — Scaffold
1. `npx create-next-app@15 . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"`
2. `npm install axios cheerio @anthropic-ai/sdk @prisma/client playwright clsx tailwind-merge`
3. `npm install -D prisma`
4. `npx playwright install chromium` (for vision fallback)
5. Clean default boilerplate

### Phase 2 — Database
6. `npx prisma init --datasource-provider sqlite`
7. Write `prisma/schema.prisma` with Job model (include `parseMethod` field)
8. `npx prisma migrate dev --name init`
9. Create `src/lib/prisma.ts` singleton

### Phase 3 — Shared types & infra
10. `src/shared/types/job.ts`, `constants/sites.ts`, `utils/cn.ts`
11. `src/features/scrapers/httpClient.ts` (axios + browser headers)
12. `src/features/scrapers/cache.ts` (TTL cache)
13. `src/features/scrapers/rateLimiter.ts`

### Phase 4 — LLM infrastructure
14. `src/features/scrapers/llm/client.ts` (Anthropic SDK singleton)
15. `src/features/scrapers/llm/textExtractor.ts` (HTML → Claude text → JobListing[])
16. `src/features/scrapers/llm/visionExtractor.ts` (Playwright → screenshot → Claude vision → JobListing[])

### Phase 5 — Scrapers (with 3-tier fallback)
17. JobKorea: selectors → llm-text fallback → llm-vision fallback
18. Saramin: API (if key) or selectors → llm-text fallback → llm-vision fallback
19. Kowork: `__NEXT_DATA__` → selector → llm-text → llm-vision fallback
20. Individual test routes `/api/scrape/[site]`

### Phase 6 — Aggregation API
21. `POST /api/search` — `Promise.allSettled`, cache check, Prisma upsert
22. `GET /api/jobs` — paginated DB query

### Phase 7 — UI
23. Primitive components (`Button`, `Input`, `Select`, `Checkbox`, `Spinner`)
24. `SearchForm` (SearchBar + SiteSelector + FilterPanel)
25. `JobCard` with `SourceBadge` (JobKorea=blue, Saramin=green, Kowork=orange) + parse method indicator
26. `ResultsGrid`, `LoadingSkeleton`, `ErrorBanner`
27. `useSearch` hook → wire to `app/page.tsx`
28. Saved jobs tab using `GET /api/jobs`

### Phase 8 — Config & polish
29. `next.config.ts`: `serverExternalPackages: ['cheerio', 'playwright']`
30. `.gitignore`, `.env.example`

---

## Verification
1. `npm run dev` → app loads at `localhost:3000`
2. Search "개발자" with all 3 sites → results appear with source badges
3. Check `parseMethod` in cards — confirms which tier was used
4. `npx prisma studio` → jobs table populated
5. Kill a site's selectors deliberately → confirm LLM fallback triggers
6. `GET /api/jobs` → returns persisted jobs
