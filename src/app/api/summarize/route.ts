import { NextRequest, NextResponse } from "next/server";
import puppeteer from "puppeteer";
import * as cheerio from "cheerio";
import { anthropic } from "@/features/scrapers/llm/client";
import { httpClient } from "@/features/scrapers/httpClient";
import { prisma } from "@/lib/prisma";

const SUMMARIZE_PROMPT = `채용공고를 한국어로 간결하게 요약하세요. 없는 항목은 생략하세요.

## 회사 소개
## 담당 업무
## 자격 요건
## 우대 사항
## 복리후생 · 근무 조건

항목당 핵심만 bullet(-)로 3~5줄 이내로 작성하세요.`;

interface PageData {
  text: string;
  images: { data: string; media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp" }[];
}

/** Use Puppeteer to render the page, extract text + all embedded content images */
async function extractPageData(url: string): Promise<PageData> {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.setExtraHTTPHeaders({ "Accept-Language": "ko-KR,ko;q=0.9" });
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    } catch {
      // Timeout is OK — extract whatever has loaded so far
    }
    // Wait for JS rendering + lazy loading
    await new Promise((r) => setTimeout(r, 4000));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await new Promise((r) => setTimeout(r, 1000));
    await page.evaluate(() => window.scrollTo(0, 0));
    await new Promise((r) => setTimeout(r, 500));

    // Extract DOM text from main frame
    const mainText = await page.evaluate(() => {
      document.querySelectorAll(
        "script, style, nav, header, footer, [class*='gnb'], [class*='header'], [class*='footer'], [class*='navigation'], [id*='nav'], [id*='header'], [id*='footer'], [class*='ad-'], [id*='ad-']"
      ).forEach((el) => el.remove());
      return document.body.innerText;
    });

    // Also extract text from child frames (e.g. JobKorea embeds job description in an iframe)
    const frameTexts: string[] = [];
    for (const frame of page.frames()) {
      if (frame === page.mainFrame()) continue;
      const frameUrl = frame.url();
      if (!frameUrl || frameUrl.startsWith("about:") || frameUrl.includes("criteo") || frameUrl.includes("adnxs")) continue;
      try {
        const ft = await frame.evaluate(() => document.body?.innerText ?? "");
        if (ft.trim().length > 100) frameTexts.push(ft.trim());
      } catch { /* cross-origin frame — skip */ }
    }

    const text = [mainText, ...frameTexts].join("\n\n---\n\n");

    // Collect content images from all frames (main + iframes)
    const allFrames = [page.mainFrame(), ...page.frames().filter(f => f !== page.mainFrame())];
    const imgUrls: string[] = [];
    for (const frame of allFrames) {
      try {
        const frameImgs: string[] = await frame.evaluate(() =>
          Array.from(document.querySelectorAll("img"))
            .map((img) => img.src || img.getAttribute("data-src") || "")
            .filter((src) => src.startsWith("http"))
        );
        imgUrls.push(...frameImgs);
      } catch { /* cross-origin */ }
    }

    // Download images — prefer tall/large ones (job description images, e.g. CorpEditor)
    const seen = new Set<string>();
    const images: PageData["images"] = [];
    for (const imgUrl of imgUrls) {
      if (seen.has(imgUrl)) continue;
      seen.add(imgUrl);
      try {
        const res = await fetch(imgUrl);
        if (!res.ok) continue;
        const contentType = res.headers.get("content-type") ?? "";
        if (!contentType.includes("image")) continue;
        const mediaType = contentType.includes("png") ? "image/png"
          : contentType.includes("gif") ? "image/gif"
          : contentType.includes("webp") ? "image/webp"
          : "image/jpeg";
        const buf = Buffer.from(await res.arrayBuffer());
        // Only include images > 30KB (skip icons/thumbnails/trackers)
        if (buf.length < 30 * 1024) continue;
        images.push({ data: buf.toString("base64"), media_type: mediaType });
        if (images.length >= 4) break;
      } catch { /* skip */ }
    }

    return { text: text.replace(/\n{3,}/g, "\n\n").trim(), images };
  } finally {
    await browser.close();
  }
}

/** Wanted: fetch structured job detail from their JSON API */
async function extractWantedText(url: string): Promise<string | null> {
  try {
    const match = url.match(/wanted\.co\.kr\/wd\/(\d+)/);
    if (!match) return null;
    const id = match[1];
    const res = await fetch(`https://www.wanted.co.kr/api/v4/jobs/${id}`, {
      headers: {
        "Accept": "application/json",
        "Referer": "https://www.wanted.co.kr/",
        "x-wanted-locale": "ko",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const job = data.job ?? data;
    const detail = job.detail ?? {};
    const parts: string[] = [];
    if (detail.intro)             parts.push(`## 회사 소개\n${detail.intro}`);
    if (detail.main_tasks)        parts.push(`## 담당 업무\n${detail.main_tasks}`);
    if (detail.requirements)      parts.push(`## 자격 요건\n${detail.requirements}`);
    if (detail.preferred_points)  parts.push(`## 우대 사항\n${detail.preferred_points}`);
    if (detail.benefits)          parts.push(`## 복리후생\n${detail.benefits}`);
    return parts.join("\n\n");
  } catch {
    return null;
  }
}

/** Fallback: static HTML text only */
async function extractStaticText(url: string, title: string, company: string): Promise<string> {
  try {
    const { data: html } = await httpClient.get<string>(url);
    const $ = cheerio.load(html);
    $("script, style, nav, header, footer").remove();
    return $("body").text().replace(/\s+/g, " ").trim().slice(0, 8000);
  } catch {
    return `직무: ${title}\n회사: ${company}`;
  }
}

async function summarize(data: PageData): Promise<string> {
  const imageContent = data.images.map((img) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: img.media_type, data: img.data },
  }));

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1000,
    messages: [
      {
        role: "user",
        content: [
          ...imageContent,
          {
            type: "text",
            text: `위 스크린샷들과 아래 텍스트를 모두 참고하여 채용공고를 요약해주세요. 스크린샷에 보이는 이미지나 PDF 내용도 반드시 포함하세요.\n\n${SUMMARIZE_PROMPT}\n\n--- 페이지 텍스트 ---\n${data.text.slice(0, 8000)}`,
          },
        ],
      },
    ],
  });
  return message.content[0].type === "text" ? message.content[0].text : "";
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url) return NextResponse.json({ summary: null });
  const cached = await prisma.job.findUnique({ where: { url }, select: { summary: true } });
  return NextResponse.json({ summary: cached?.summary ?? null });
}

export async function POST(req: NextRequest) {
  let body: {
    url: string;
    title: string;
    company: string;
    // New multi-image format
    images?: { data: string; mimeType: string }[];
    // Legacy single-image format (kept for compatibility)
    imageData?: string;
    imageMimeType?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  // Normalise to multi-image array
  const uploadedImages: PageData["images"] = body.images
    ? body.images.map((img) => ({
        data: img.data,
        media_type: (img.mimeType ?? "image/png") as PageData["images"][number]["media_type"],
      }))
    : body.imageData
    ? [{ data: body.imageData, media_type: (body.imageMimeType ?? "image/png") as PageData["images"][number]["media_type"] }]
    : [];

  const hasUploadedImages = uploadedImages.length > 0;

  // Check cache (skip for user-uploaded images — always re-summarize)
  if (!hasUploadedImages) {
    const cached = await prisma.job.findUnique({ where: { url: body.url }, select: { summary: true } });
    if (cached?.summary) {
      return NextResponse.json({ summary: cached.summary, cached: true });
    }
  }

  let pageData: PageData;
  let usedFallback = false;

  // If user uploaded screenshots, skip Puppeteer entirely
  if (hasUploadedImages) {
    pageData = {
      text: `채용공고 제목: ${body.title}\n회사명: ${body.company}`,
      images: uploadedImages,
    };
  } else if (body.url.includes("wanted.co.kr/wd/")) {
    // Wanted: use their JSON API directly — no Puppeteer needed
    const text = await extractWantedText(body.url);
    pageData = {
      text: text ?? `채용공고 제목: ${body.title}\n회사명: ${body.company}`,
      images: [],
    };
  } else {
    // Normalize Saramin relay URLs → direct job view URL (relay/view hangs Puppeteer)
    let fetchUrl = body.url;
    if (fetchUrl.includes("saramin.co.kr") && fetchUrl.includes("relay/view")) {
      const recIdx = new URL(fetchUrl).searchParams.get("rec_idx");
      if (recIdx) fetchUrl = `https://www.saramin.co.kr/zf_user/jobs/view?rec_idx=${recIdx}`;
    }

    try {
      pageData = await extractPageData(fetchUrl);
    } catch (e) {
      console.warn("[Summarize] Puppeteer failed, using static fallback:", e);
      const text = await extractStaticText(fetchUrl, body.title, body.company);
      pageData = { text, images: [] };
      usedFallback = true;
    }
  }

  try {
    const summary = await summarize(pageData);
    await prisma.job.updateMany({ where: { url: body.url }, data: { summary } });
    return NextResponse.json({ summary, usedFallback });
  } catch {
    return NextResponse.json({ error: "요약 생성에 실패했습니다." }, { status: 500 });
  }
}
