export const WANTED = {
  BASE_URL: "https://www.wanted.co.kr",
  API_URL: "https://www.wanted.co.kr/api/v4/jobs?country=kr&query={keyword}&job_sort=job.popularity_order&limit=20&offset={offset}",
  JOB_URL: "https://www.wanted.co.kr/wd/{id}",
} as const;
