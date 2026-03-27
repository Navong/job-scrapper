import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { anthropic } from "@/features/scrapers/llm/client";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) return NextResponse.json({ error: "not found" }, { status: 404 });

  const context = [
    `Project: ${project.title}`,
    project.description ? `Description: ${project.description}` : "",
    project.techStack ? `Tech Stack: ${project.techStack}` : "",
    project.architectureMermaid ? `Architecture / Notes:\n${project.architectureMermaid}` : "",
  ].filter(Boolean).join("\n");

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 600,
    messages: [
      {
        role: "user",
        content: `You are a technical resume writer. Based on the project details below, write 4-6 strong resume bullet points for a software engineer portfolio. Start each bullet with a strong action verb (Built, Designed, Implemented, Engineered, Developed, etc.). Be specific and concise. Include technical details and metrics where possible. Output ONLY the bullet points, one per line, starting with "•".\n\n${context}`,
      },
    ],
  });

  const raw = message.content[0].type === "text" ? message.content[0].text : "";
  const bullets = raw
    .split("\n")
    .map((l) => l.replace(/^[•\-\*]\s*/, "").trim())
    .filter(Boolean);

  // Save back to project
  await prisma.project.update({
    where: { id },
    data: { resumeBullets: JSON.stringify(bullets) },
  });

  return NextResponse.json({ bullets });
}
