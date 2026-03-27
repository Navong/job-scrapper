export type SiteSource = "jobkorea" | "saramin" | "kowork" | "wanted";
export type ParseMethod = "selector" | "llm-text" | "llm-vision";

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
  saved?: boolean;
}

export interface ScraperResult {
  site: SiteSource;
  jobs: JobListing[];
  totalCount: number | null;
  page: number;
  error: null;
}

export interface ScraperError {
  site: SiteSource;
  jobs: [];
  totalCount: null;
  page: number;
  error: {
    code:
      | "NETWORK_ERROR"
      | "PARSE_ERROR"
      | "RATE_LIMITED"
      | "AUTH_ERROR"
      | "UNKNOWN";
    message: string;
  };
}

export type ScraperResponse = ScraperResult | ScraperError;

export interface SearchParams {
  keyword: string;
  sites: SiteSource[];
  location?: string;
  experience?: string;
  page?: number;
}

export interface AggregatedResults {
  results: ScraperResponse[];
  searchedAt: string;
  keyword: string;
}
