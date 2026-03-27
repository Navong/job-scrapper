export const SARAMIN = {
  BASE_URL: "https://www.saramin.co.kr",
  SEARCH_URL:
    "https://www.saramin.co.kr/zf_user/search/recruit?searchword={keyword}&recruitPage={page}",
  API_BASE: "https://oapi.saramin.co.kr/job-search",
  LIST_CONTAINER: ".list_recruit",
  JOB_ITEM: ".item_recruit",
  TITLE: ".job_tit a",
  COMPANY: ".corp_name a",
  CONDITIONS: ".job_condition span",
  TAGS: ".job_sector a",
  DEADLINE: ".job_date .date",
  TOTAL_COUNT: ".cnt_result",
} as const;
