import { NextRequest, NextResponse } from "next/server";
import puppeteer from "puppeteer";

export async function POST(req: NextRequest) {
  let body: { url: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.setExtraHTTPHeaders({ "Accept-Language": "ko-KR,ko;q=0.9" });
    try {
      await page.goto(body.url, { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch {
      // Timeout OK — screenshot whatever loaded
    }
    await new Promise((r) => setTimeout(r, 3000));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await new Promise((r) => setTimeout(r, 500));
    await page.evaluate(() => window.scrollTo(0, 0));

    const buf = await page.screenshot({ type: "jpeg", quality: 85, fullPage: true });
    const base64 = Buffer.from(buf).toString("base64");
    return NextResponse.json({ data: base64, mimeType: "image/jpeg" });
  } finally {
    await browser.close();
  }
}
