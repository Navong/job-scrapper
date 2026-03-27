import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/projects/[id]/logs — add a problem-solving log entry
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { content } = await req.json();
  if (!content?.trim()) {
    return NextResponse.json({ error: "content required" }, { status: 400 });
  }
  const log = await prisma.projectLog.create({
    data: { projectId: id, content: content.trim() },
  });
  return NextResponse.json({ log }, { status: 201 });
}

// DELETE /api/projects/[id]/logs?logId=xxx
export async function DELETE(req: NextRequest) {
  const logId = req.nextUrl.searchParams.get("logId");
  if (!logId) return NextResponse.json({ error: "logId required" }, { status: 400 });
  await prisma.projectLog.delete({ where: { id: logId } });
  return NextResponse.json({ ok: true });
}
