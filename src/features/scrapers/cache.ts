import type { SiteSource, ScraperResponse } from "@/shared/types/job";

interface CacheEntry {
  value: ScraperResponse;
  expiresAt: number;
}

const ttlMs = Number(process.env.CACHE_TTL_MS) || 5 * 60 * 1000;

class TTLCache {
  private store = new Map<string, CacheEntry>();

  get(key: string): ScraperResponse | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: ScraperResponse): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  buildKey(site: SiteSource, keyword: string, page: number): string {
    return `${site}:${keyword}:${page}`;
  }
}

// Module-level singleton — persists across requests in same Node.js process
const globalForCache = globalThis as unknown as { scraperCache: TTLCache };
export const scraperCache =
  globalForCache.scraperCache ?? new TTLCache();
if (process.env.NODE_ENV !== "production")
  globalForCache.scraperCache = scraperCache;
