import { NextRequest, NextResponse } from "next/server";
import { generateReplyDrafts } from "@/lib/agents/replies";
import { deleteReplyItem, readReplyQueue, updateReplyItem } from "@/lib/store";
import type { ReplyStatus, ReplyTone, ReplyTweakMode } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<ReplyStatus>(["queued", "copied", "done", "skipped"]);
const VALID_TONES = new Set<ReplyTone>(["helpful", "witty", "resource"]);
const VALID_TWEAKS = new Set<ReplyTweakMode>(["shorter", "no_link", "add_question", "regen"]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  let body: {
    status?: unknown;
    pickedTone?: unknown;
    tweak?: unknown;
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

  const queue = await readReplyQueue();
  const current = queue.find((item) => item.id === id);
  if (!current) {
    return NextResponse.json({ error: "Reply item not found." }, { status: 404 });
  }

  const patch: Parameters<typeof updateReplyItem>[1] = {};

  if (typeof body.status === "string" && VALID_STATUSES.has(body.status as ReplyStatus)) {
    patch.status = body.status as ReplyStatus;
  }

  if (typeof body.pickedTone === "string" && VALID_TONES.has(body.pickedTone as ReplyTone)) {
    patch.pickedTone = body.pickedTone as ReplyTone;
  }

  if (typeof body.tweak === "string" && VALID_TWEAKS.has(body.tweak as ReplyTweakMode)) {
    const tweaked = await generateReplyDrafts({
      rawText: current.rawText,
      platform: current.platform,
      authorName: current.authorName,
      tweak: body.tweak as ReplyTweakMode,
      currentDrafts: current.drafts,
    });
    patch.drafts = tweaked.drafts;
    patch.recommendedTone = tweaked.recommendedTone;
    patch.resourceUrl = tweaked.resourceUrl;
    patch.engine = tweaked.engine;
  }

  const updated = await updateReplyItem(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Reply item not found." }, { status: 404 });
  }

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const removed = await deleteReplyItem(id);
  if (!removed) {
    return NextResponse.json({ error: "Reply item not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, id });
}
