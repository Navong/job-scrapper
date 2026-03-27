export const KOWORK = {
  BASE_URL: "https://kowork.kr",
  SEARCH_URL: "https://kowork.kr/?job-category=IT",
  JOB_URL: (id: string) => `https://kowork.kr/post/${id}`,
} as const;
