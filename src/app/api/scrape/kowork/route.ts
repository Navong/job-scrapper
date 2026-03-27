import { NextRequest, NextResponse } from "next/server";
import { scrapeKowork } from "@/features/scrapers/kowork/scraper";

export async function GET(req: NextRequest) {
  const keyword = req.nextUrl.searchParams.get("keyword") ?? "developer";
  const page = parseInt(req.nextUrl.searchParams.get("page") ?? "1", 10);
  const result = await scrapeKowork({ keyword, sites: ["kowork"], page });
  return NextResponse.json(result);
}
