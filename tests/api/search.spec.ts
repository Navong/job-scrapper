import { test, expect } from "@playwright/test";

test.describe("POST /api/search", () => {
  test("returns aggregated results for saramin", async ({ request }) => {
    const res = await request.post("/api/search", {
      data: { keyword: "개발자", sites: ["saramin"] },
    });

    expect(res.status()).toBe(200);
    const body = await res.json();

    expect(body.keyword).toBe("개발자");
    expect(typeof body.searchedAt).toBe("string");
    expect(Array.isArray(body.results)).toBe(true);
    expect(body.results).toHaveLength(1);

    const saramin = body.results[0];
    expect(saramin.site).toBe("saramin");
    expect(saramin.error).toBeNull();
    expect(saramin.jobs.length).toBeGreaterThan(0);

    const job = saramin.jobs[0];
    expect(typeof job.title).toBe("string");
    expect(typeof job.company).toBe("string");
    expect(job.source).toBe("saramin");
    expect(["selector", "llm-text", "llm-vision"]).toContain(job.parseMethod);
  });

  test("returns aggregated results for jobkorea", async ({ request }) => {
    const res = await request.post("/api/search", {
      data: { keyword: "백엔드", sites: ["jobkorea"] },
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    const jobkorea = body.results[0];

    expect(jobkorea.site).toBe("jobkorea");
    // JobKorea uses selector → LLM text → LLM vision fallback chain.
    // Vision may fail if Chromium system libs are missing (WSL2 without deps).
    // Accept: jobs returned OR a structured error (never a crash / non-200).
    if (jobkorea.error === null) {
      expect(jobkorea.jobs.length).toBeGreaterThan(0);
    } else {
      expect(typeof jobkorea.error.code).toBe("string");
      expect(typeof jobkorea.error.message).toBe("string");
    }
  });

  test("searches multiple sites in parallel", async ({ request }) => {
    const res = await request.post("/api/search", {
      data: { keyword: "프론트엔드", sites: ["saramin", "jobkorea"] },
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(2);

    const sites = body.results.map((r: { site: string }) => r.site);
    expect(sites).toContain("saramin");
    expect(sites).toContain("jobkorea");
  });

  test("returns 400 when keyword is empty", async ({ request }) => {
    const res = await request.post("/api/search", {
      data: { keyword: "", sites: ["saramin"] },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/keyword/i);
  });

  test("returns 400 when sites array is empty", async ({ request }) => {
    const res = await request.post("/api/search", {
      data: { keyword: "개발자", sites: [] },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/sites/i);
  });

  test("returns 400 on invalid JSON body", async ({ request }) => {
    const res = await request.post("/api/search", {
      data: "not json",
      headers: { "Content-Type": "text/plain" },
    });
    expect(res.status()).toBe(400);
  });

  test("cache returns same result on second call", async ({ request }) => {
    const payload = { keyword: "디자이너", sites: ["saramin"] };

    const first = await request.post("/api/search", { data: payload });
    const second = await request.post("/api/search", { data: payload });

    expect(first.status()).toBe(200);
    expect(second.status()).toBe(200);

    const b1 = await first.json();
    const b2 = await second.json();

    // Same job count from cache
    expect(b1.results[0].jobs.length).toBe(b2.results[0].jobs.length);
  });
});
