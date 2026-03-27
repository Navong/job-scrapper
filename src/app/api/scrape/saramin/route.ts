import { NextRequest, NextResponse } from "next/server";
import { scrapeSaramin } from "@/features/scrapers/saramin/scraper";

export async function GET(req: NextRequest) {
  const keyword = req.nextUrl.searchParams.get("keyword") ?? "개발자";
  const page = parseInt(req.nextUrl.searchParams.get("page") ?? "1", 10);
  const result = await scrapeSaramin({ keyword, sites: ["saramin"], page });
  return NextResponse.json(result);
}
