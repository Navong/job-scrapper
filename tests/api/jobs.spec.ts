import { test, expect } from "@playwright/test";

// Seed some jobs before running jobs API tests
test.beforeAll(async ({ request }) => {
  await request.post("/api/search", {
    data: { keyword: "개발자", sites: ["saramin"] },
  });
});

test.describe("GET /api/jobs", () => {
  test("returns saved jobs list with pagination meta", async ({ request }) => {
    const res = await request.get("/api/jobs");

    expect(res.status()).toBe(200);
    const body = await res.json();

    expect(typeof body.total).toBe("number");
    expect(typeof body.page).toBe("number");
    expect(typeof body.limit).toBe("number");
    expect(Array.isArray(body.jobs)).toBe(true);
    expect(body.total).toBeGreaterThan(0);
  });

  test("each job has required fields", async ({ request }) => {
    const res = await request.get("/api/jobs?limit=1");
    const body = await res.json();
    const job = body.jobs[0];

    expect(typeof job.id).toBe("string");
    expect(typeof job.title).toBe("string");
    expect(typeof job.company).toBe("string");
    expect(typeof job.url).toBe("string");
    expect(["jobkorea", "saramin", "kowork"]).toContain(job.source);
    expect(["selector", "llm-text", "llm-vision"]).toContain(job.parseMethod);
    expect(Array.isArray(job.tags)).toBe(true);
  });

  test("filters by source", async ({ request }) => {
    const res = await request.get("/api/jobs?source=saramin&limit=5");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.jobs.every((j: { source: string }) => j.source === "saramin")).toBe(true);
  });

  test("filters by keyword", async ({ request }) => {
    const res = await request.get("/api/jobs?keyword=개발자&limit=5");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.total).toBeGreaterThan(0);
    // Each returned job should have keyword in title or company
    for (const job of body.jobs) {
      const haystack = (job.title + job.company).toLowerCase();
      expect(haystack).toContain("개발");
    }
  });

  test("respects limit param", async ({ request }) => {
    const res = await request.get("/api/jobs?limit=3");
    const body = await res.json();
    expect(body.jobs.length).toBeLessThanOrEqual(3);
  });

  test("pagination: page 2 returns different jobs than page 1", async ({ request }) => {
    const p1 = await (await request.get("/api/jobs?page=1&limit=5")).json();
    const p2 = await (await request.get("/api/jobs?page=2&limit=5")).json();

    if (p1.total > 5) {
      const ids1 = p1.jobs.map((j: { id: string }) => j.id);
      const ids2 = p2.jobs.map((j: { id: string }) => j.id);
      expect(ids1).not.toEqual(ids2);
    }
  });
});
