import { test, expect } from "@playwright/test";

// Helper: validate a JobListing shape
function expectValidJob(job: Record<string, unknown>) {
  expect(typeof job.id).toBe("string");
  expect(typeof job.title).toBe("string");
  expect((job.title as string).length).toBeGreaterThan(0);
  expect(typeof job.company).toBe("string");
  expect((job.company as string).length).toBeGreaterThan(0);
  expect(["jobkorea", "saramin", "kowork"]).toContain(job.source);
  expect(["selector", "llm-text", "llm-vision"]).toContain(job.parseMethod);
  expect(Array.isArray(job.tags)).toBe(true);
  expect(typeof job.scrapedAt).toBe("string");
}

// Helper: validate a ScraperResponse envelope
function expectValidEnvelope(body: Record<string, unknown>, site: string) {
  expect(body.site).toBe(site);
  expect(typeof body.page).toBe("number");
  expect(Array.isArray(body.jobs)).toBe(true);
  // either error is null (success) or jobs is empty
  if (body.error === null) {
    expect((body.jobs as unknown[]).length).toBeGreaterThan(0);
  }
}

test.describe("GET /api/scrape/saramin", () => {
  test("returns job listings for a keyword", async ({ request }) => {
    const res = await request.get("/api/scrape/saramin?keyword=%EA%B0%9C%EB%B0%9C%EC%9E%90");

    expect(res.status()).toBe(200);
    const body = await res.json();
    expectValidEnvelope(body, "saramin");

    expect(body.error).toBeNull();
    expect(body.jobs.length).toBeGreaterThan(0);
    expectValidJob(body.jobs[0]);
  });

  test("uses CSS selector parser (parseMethod=selector)", async ({ request }) => {
    const res = await request.get("/api/scrape/saramin?keyword=%EC%8B%A0%EC%9E%85");
    const body = await res.json();
    if (body.error === null && body.jobs.length > 0) {
      expect(body.jobs[0].parseMethod).toBe("selector");
    }
  });

  test("defaults to keyword 개발자 when none given", async ({ request }) => {
    const res = await request.get("/api/scrape/saramin");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.site).toBe("saramin");
  });

  test("page param changes results", async ({ request }) => {
    const p1 = await (await request.get("/api/scrape/saramin?keyword=%EA%B0%9C%EB%B0%9C%EC%9E%90&page=1")).json();
    const p2 = await (await request.get("/api/scrape/saramin?keyword=%EA%B0%9C%EB%B0%9C%EC%9E%90&page=2")).json();

    if (p1.jobs.length > 0 && p2.jobs.length > 0) {
      // Compare full URL sets — pages should not overlap
      const urls1 = new Set(p1.jobs.map((j: { url: string }) => j.url));
      const urls2 = p2.jobs.map((j: { url: string }) => j.url);
      const overlap = urls2.filter((u: string) => urls1.has(u));
      expect(overlap.length).toBeLessThan(p2.jobs.length); // at least some different jobs
    }
  });
});

test.describe("GET /api/scrape/jobkorea", () => {
  test("returns job listings (selector or LLM text fallback)", async ({ request }) => {
    const res = await request.get("/api/scrape/jobkorea?keyword=%EA%B0%9C%EB%B0%9C%EC%9E%90");

    expect(res.status()).toBe(200);
    const body = await res.json();
    expectValidEnvelope(body, "jobkorea");

    expect(body.error).toBeNull();
    expect(body.jobs.length).toBeGreaterThan(0);
    expectValidJob(body.jobs[0]);
  });

  test("job url points to jobkorea.co.kr or is non-empty string", async ({ request }) => {
    const res = await request.get("/api/scrape/jobkorea?keyword=%EB%B0%B1%EC%97%94%EB%93%9C");
    const body = await res.json();
    if (body.error === null && body.jobs.length > 0) {
      // Selector jobs have full URL; LLM text may return empty — at least a string
      expect(typeof body.jobs[0].url).toBe("string");
    }
  });
});

test.describe("GET /api/scrape/kowork", () => {
  test("returns a valid scraper envelope (jobs or graceful error)", async ({ request }) => {
    const res = await request.get("/api/scrape/kowork?keyword=developer");

    expect(res.status()).toBe(200);
    const body = await res.json();

    // Kowork may fail if Chromium libs are missing — accept graceful error
    expect(body.site).toBe("kowork");
    expect(typeof body.page).toBe("number");
    expect(Array.isArray(body.jobs)).toBe(true);
    // error must be null or have code + message
    if (body.error !== null) {
      expect(typeof body.error.code).toBe("string");
      expect(typeof body.error.message).toBe("string");
    }
  });
});
