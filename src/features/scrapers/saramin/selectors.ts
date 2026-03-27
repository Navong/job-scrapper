export const SARAMIN = {
  BASE_URL: "https://www.saramin.co.kr",
  SEARCH_URL:
    "https://www.saramin.co.kr/zf_user/search?searchType=search&searchword={keyword}&loc_mcd=101000&company_cd=0%2C1%2C2%2C3%2C4%2C5%2C6%2C7%2C9%2C10&exp_cd=1&exp_none=y&panel_type=&search_optional_item=y&search_done=y&panel_count=y&preview=y&recruitPage={page}",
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
