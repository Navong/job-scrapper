export const WANTED = {
  BASE_URL: "https://www.wanted.co.kr",
  // Public JSON API — no auth required
  API_URL: "https://www.wanted.co.kr/api/v4/jobs?query={keyword}&job_sort=job.popularity_order&locations=all&years=-1&limit=20&offset={offset}",
  JOB_URL: "https://www.wanted.co.kr/wd/{id}",
} as const;
