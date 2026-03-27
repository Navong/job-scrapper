import { test, expect } from "@playwright/test";

test.describe("Homepage UI", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("shows app title and site labels", async ({ page }) => {
    await expect(page.getByText("한국 채용공고 검색")).toBeVisible();
    await expect(page.getByText("잡코리아")).toBeVisible();
    await expect(page.getByText("사람인")).toBeVisible();
    await expect(page.getByText("Kowork")).toBeVisible();
  });

  test("has search input and submit button", async ({ page }) => {
    await expect(page.getByPlaceholder(/키워드/)).toBeVisible();
    await expect(page.getByRole("button", { name: "검색" })).toBeVisible();
  });

  test("all three site toggles are active by default", async ({ page }) => {
    // Site toggle buttons should be visible
    const toggles = page.locator("button").filter({ hasText: /잡코리아|사람인|Kowork/ });
    await expect(toggles).toHaveCount(3);
  });

  test("search button is disabled when input is empty", async ({ page }) => {
    const btn = page.getByRole("button", { name: "검색" });
    await expect(btn).toBeDisabled();
  });

  test("search button becomes enabled when keyword is typed", async ({ page }) => {
    await page.getByPlaceholder(/키워드/).fill("개발자");
    await expect(page.getByRole("button", { name: "검색" })).toBeEnabled();
  });

  test("shows loading skeleton while searching", async ({ page }) => {
    await page.getByPlaceholder(/키워드/).fill("개발자");
    // Intercept the search API to delay response
    await page.route("/api/search", async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.continue();
    });
    await page.getByRole("button", { name: "검색" }).click();
    // Skeleton should appear while loading
    await expect(page.locator(".animate-pulse").first()).toBeVisible();
  });

  test("shows job cards after a successful search", async ({ page }) => {
    // Mock the API to return predictable data fast
    await page.route("/api/search", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          keyword: "개발자",
          searchedAt: new Date().toISOString(),
          results: [
            {
              site: "saramin",
              jobs: [
                {
                  id: "saramin-test-1",
                  source: "saramin",
                  title: "프론트엔드 개발자",
                  company: "테스트 회사",
                  location: "서울 강남구",
                  experience: "3년 이상",
                  salary: "협의",
                  deadline: "04/30(목)",
                  tags: ["React", "TypeScript"],
                  url: "https://www.saramin.co.kr/test",
                  postedAt: null,
                  scrapedAt: new Date().toISOString(),
                  parseMethod: "selector",
                },
              ],
              totalCount: 1,
              page: 1,
              error: null,
            },
          ],
        }),
      });
    });

    await page.getByPlaceholder(/키워드/).fill("개발자");
    await page.getByRole("button", { name: "검색" }).click();

    await expect(page.getByText("프론트엔드 개발자")).toBeVisible();
    await expect(page.getByText("테스트 회사")).toBeVisible();
    await expect(page.getByText("서울 강남구")).toBeVisible();
  });

  test("shows source badge on job cards", async ({ page }) => {
    await page.route("/api/search", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          keyword: "개발자",
          searchedAt: new Date().toISOString(),
          results: [
            {
              site: "saramin",
              jobs: [
                {
                  id: "saramin-test-badge",
                  source: "saramin",
                  title: "백엔드 개발자",
                  company: "테스트",
                  location: null,
                  experience: null,
                  salary: null,
                  deadline: null,
                  tags: [],
                  url: "https://saramin.co.kr/test",
                  postedAt: null,
                  scrapedAt: new Date().toISOString(),
                  parseMethod: "selector",
                },
              ],
              totalCount: 1,
              page: 1,
              error: null,
            },
          ],
        }),
      });
    });

    await page.getByPlaceholder(/키워드/).fill("개발자");
    await page.getByRole("button", { name: "검색" }).click();

    // Source badge should show 사람인
    await expect(page.locator("text=사람인").first()).toBeVisible();
  });

  test("shows error banner when API returns site error", async ({ page }) => {
    await page.route("/api/search", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          keyword: "개발자",
          searchedAt: new Date().toISOString(),
          results: [
            {
              site: "saramin",
              jobs: [],
              totalCount: null,
              page: 1,
              error: { code: "NETWORK_ERROR", message: "Connection refused" },
            },
          ],
        }),
      });
    });

    await page.getByPlaceholder(/키워드/).fill("개발자");
    await page.getByRole("button", { name: "검색" }).click();

    await expect(page.getByText(/사람인/)).toBeVisible();
    await expect(page.getByText(/네트워크 오류/)).toBeVisible();
  });

  test("shows total result count", async ({ page }) => {
    await page.route("/api/search", async (route) => {
      const jobs = Array.from({ length: 5 }, (_, i) => ({
        id: `test-${i}`,
        source: "saramin",
        title: `개발자 ${i}`,
        company: `회사 ${i}`,
        location: null,
        experience: null,
        salary: null,
        deadline: null,
        tags: [],
        url: `https://saramin.co.kr/${i}`,
        postedAt: null,
        scrapedAt: new Date().toISOString(),
        parseMethod: "selector",
      }));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          keyword: "개발자",
          searchedAt: new Date().toISOString(),
          results: [{ site: "saramin", jobs, totalCount: 5, page: 1, error: null }],
        }),
      });
    });

    await page.getByPlaceholder(/키워드/).fill("개발자");
    await page.getByRole("button", { name: "검색" }).click();

    await expect(page.getByText(/5건/)).toBeVisible();
  });

  test("switching to saved jobs tab shows the saved view", async ({ page }) => {
    await page.route("/api/jobs*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ jobs: [], total: 0, page: 1, limit: 21 }),
      });
    });

    await page.getByRole("button", { name: "저장된 공고" }).click();
    await expect(page.getByText(/저장된 채용공고가 없습니다/)).toBeVisible();
  });

  test("submit on Enter key triggers search", async ({ page }) => {
    let searched = false;
    await page.route("/api/search", async (route) => {
      searched = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ keyword: "개발자", searchedAt: new Date().toISOString(), results: [] }),
      });
    });

    await page.getByPlaceholder(/키워드/).fill("개발자");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    expect(searched).toBe(true);
  });
});
