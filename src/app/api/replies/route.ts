import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { cleanPastedMention, generateReplyDrafts } from "@/lib/agents/replies";
import { readReplyQueue, saveReplyQueue } from "@/lib/store";
import type { ReplyPlatform, ReplyQueueItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_PLATFORMS = new Set<ReplyPlatform>(["li_devengers", "li_personal", "x"]);

function normalizeForDedupe(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function GET() {
  const items = await readReplyQueue();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  let body: {
    rawText?: unknown;
    platform?: unknown;
    authorName?: unknown;
    sourceUrl?: unknown;
  };

  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    body = parsed as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.rawText !== "string" || !body.rawText.trim()) {
    return NextResponse.json({ error: "rawText is required." }, { status: 400 });
  }

  const platform: ReplyPlatform =
    typeof body.platform === "string" && VALID_PLATFORMS.has(body.platform as ReplyPlatform)
      ? (body.platform as ReplyPlatform)
      : "li_devengers";

  const authorName =
    typeof body.authorName === "string" && body.authorName.trim()
      ? body.authorName.trim().slice(0, 80)
      : undefined;

  const sourceUrlRaw = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : "";
  const sourceUrl = sourceUrlRaw && isValidHttpUrl(sourceUrlRaw) ? sourceUrlRaw : undefined;

  // Support batch mentions separated by `---`
  const chunks = body.rawText
    .split(/\n?\s*---+\s*\n?/)
    .map((chunk) => cleanPastedMention(chunk))
    .filter((chunk) => chunk.length > 0)
    .slice(0, 15);

  if (chunks.length === 0) {
    return NextResponse.json({ error: "No valid mention text found." }, { status: 400 });
  }

  const existing = await readReplyQueue();
  const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
  const recentNormalized = new Set(
    existing
      .filter((item) => Date.parse(item.createdAt) >= twentyFourHoursAgo)
      .map((item) => normalizeForDedupe(item.rawText))
  );

  const created: ReplyQueueItem[] = [];
  let skippedDuplicates = 0;

  for (const chunk of chunks) {
    const norm = normalizeForDedupe(chunk);
    if (recentNormalized.has(norm)) {
      skippedDuplicates += 1;
      continue;
    }
    recentNormalized.add(norm);

    const generated = await generateReplyDrafts({
      rawText: chunk,
      platform,
      authorName: chunks.length === 1 ? authorName : undefined,
    });

    const now = new Date().toISOString();
    created.push({
      id: `rep-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
      platform,
      authorName: chunks.length === 1 ? authorName : undefined,
      sourceUrl: chunks.length === 1 ? sourceUrl : undefined,
      rawText: generated.cleanText,
      recommendedTone: generated.recommendedTone,
      drafts: generated.drafts,
      resourceUrl: generated.resourceUrl,
      status: "queued",
      engine: generated.engine,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (created.length > 0) {
    await saveReplyQueue([...created, ...existing]);
  }

  return NextResponse.json(
    {
      added: created.length,
      skippedDuplicates,
      items: created,
    },
    { status: 201 }
  );
}
