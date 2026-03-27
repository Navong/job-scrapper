import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ORIGINS = ["saramin.co.kr"];

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url) return new NextResponse("url is required", { status: 400 });

  // Safety: only proxy allowed domains
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return new NextResponse("Invalid URL", { status: 400 });
  }
  if (!ALLOWED_ORIGINS.some((o) => parsed.hostname.endsWith(o))) {
    return new NextResponse("Domain not allowed", { status: 403 });
  }

  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9",
      "Referer": "https://www.saramin.co.kr/",
    },
  });

  if (!res.ok) {
    return new NextResponse(`Upstream error: ${res.status}`, { status: res.status });
  }

  const contentType = res.headers.get("content-type") ?? "";

  // For non-HTML resources (CSS, images, JS) — pass through directly
  if (!contentType.includes("text/html")) {
    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  const html = await res.text();
  const origin = `${parsed.protocol}//${parsed.host}`;

  // Inject <base> so relative URLs resolve to saramin.co.kr
  // Also inject a small script to rewrite fetch/XHR origins (optional, best-effort)
  const patched = html.replace(
    /<head([^>]*)>/i,
    `<head$1><base href="${origin}/">`
  );

  return new NextResponse(patched, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Allow iframe embedding from our own origin
      "X-Frame-Options": "SAMEORIGIN",
      "Cache-Control": "no-store",
    },
  });
}
