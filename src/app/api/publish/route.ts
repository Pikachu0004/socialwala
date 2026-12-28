import { NextRequest, NextResponse } from "next/server";
import { isPublishableChannel, publishToChannel } from "@/lib/publishers";
import { updateBatchItem } from "@/lib/store";

export const dynamic = "force-dynamic";

const FORBIDDEN_SECRET_FIELDS = ["token", "accessToken", "access_token", "urn", "authorUrn", "accountId", "apiKey"];

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Strictly forbid client-supplied secrets, tokens, or URNs
  for (const field of FORBIDDEN_SECRET_FIELDS) {
    if (field in body) {
      return NextResponse.json(
        { error: `Forbidden field "${field}". All credentials and URNs are server-side only.` },
        { status: 403 }
      );
    }
  }

  if (!isPublishableChannel(body.channel)) {
    return NextResponse.json(
      { error: "Invalid or unsupported channel." },
      { status: 400 }
    );
  }

  if (typeof body.content !== "string" || !body.content.trim()) {
    return NextResponse.json({ error: "content is required." }, { status: 400 });
  }

  if (typeof body.idempotencyKey !== "string" || !body.idempotencyKey.trim()) {
    return NextResponse.json({ error: "idempotencyKey is required." }, { status: 400 });
  }

  const batchId = typeof body.batchId === "string" && body.batchId.trim() ? body.batchId.trim() : undefined;
  const itemId = typeof body.itemId === "string" && body.itemId.trim() ? body.itemId.trim() : undefined;
  const mediaUrl = typeof body.mediaUrl === "string" && body.mediaUrl.trim() ? body.mediaUrl.trim() : undefined;
  const dryRun = body.dryRun === true;

  const result = await publishToChannel({
    channel: body.channel,
    content: body.content,
    idempotencyKey: body.idempotencyKey,
    batchId,
    itemId,
    mediaUrl,
    dryRun,
  });

  // Only mark batch item as published on a REAL successful publish
  if (result.status === "published" && batchId && itemId) {
    await updateBatchItem(batchId, itemId, { status: "published" });
  }

  return NextResponse.json(
    {
      status: result.status,
      channel: result.channel,
      message: result.message,
      missingEnv: result.missingEnv,
      externalId: result.externalId,
      externalUrl: result.externalUrl,
      nextAllowedAt: result.nextAllowedAt,
      preflight: result.preflight,
      logEntry: result.logEntry,
    },
    { status: result.httpStatus }
  );
}
