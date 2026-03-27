const minGapMs = Number(process.env.RATE_LIMIT_MS) || 1000;

class RateLimiter {
  private lastRequest = new Map<string, number>();

  async throttle(domain: string): Promise<void> {
    const last = this.lastRequest.get(domain) ?? 0;
    const elapsed = Date.now() - last;
    if (elapsed < minGapMs) {
      await new Promise((r) => setTimeout(r, minGapMs - elapsed));
    }
    this.lastRequest.set(domain, Date.now());
  }
}

const globalForRL = globalThis as unknown as { rateLimiter: RateLimiter };
export const rateLimiter =
  globalForRL.rateLimiter ?? new RateLimiter();
if (process.env.NODE_ENV !== "production")
  globalForRL.rateLimiter = rateLimiter;
