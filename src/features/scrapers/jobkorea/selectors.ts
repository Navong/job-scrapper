export const JOBKOREA = {
  BASE_URL: "https://www.jobkorea.co.kr",
  SEARCH_URL:
    "https://www.jobkorea.co.kr/Search?stext={keyword}&tabType=recruit&careerType=1,4&Page_No={page}",
  // New React-based site structure (2025 redesign)
  JOB_ITEM: '[data-sentry-component="CardJob"]',
  LINK: 'a[href*="GI_Read"]',
  TITLE: ".text-typo-b1-18",
  COMPANY: ".text-typo-b2-16",
  CHIPS: '[data-sentry-component="GrayChip"] .text-typo-b4-14',
  EXPERIENCE: ".text-typo-c1-13.text-gray700",
  DEADLINE: ".text-typo-c1-13.text-blue600",
} as const;
