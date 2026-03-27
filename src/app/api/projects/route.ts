import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: { logs: { orderBy: { createdAt: "asc" } } },
  });
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { title, description, importSource, insightsFingerprint } = body;
  if (!title?.trim()) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }
  const project = await prisma.project.create({
    data: {
      title: title.trim(),
      description: description ?? "",
      importSource: importSource ?? null,
      insightsFingerprint: insightsFingerprint ?? null,
    },
    include: { logs: true },
  });
  return NextResponse.json({ project }, { status: 201 });
}
