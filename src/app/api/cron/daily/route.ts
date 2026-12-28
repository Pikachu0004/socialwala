import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { runDailyAgentPipeline } from "@/lib/agents/boss";
import { saveBatch } from "@/lib/store";

export const dynamic = "force-dynamic";

const MIN_SECRET_LENGTH = 16;

function safeBearerMatch(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader) return false;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return false;
  }

  const provided = parts[1];
  if (!provided) return false;

  const expectedDigest = createHash("sha256").update(expectedSecret, "utf8").digest();
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();

  return timingSafeEqual(expectedDigest, providedDigest);
}

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";

  if (secret.length < MIN_SECRET_LENGTH) {
    return NextResponse.json(
      {
        error: "CRON_SECRET is not configured (minimum 16 characters required).",
      },
      { status: 503 }
    );
  }

  if (!safeBearerMatch(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Strictly Approve Notification Mode: generate & save batch for review only.
  // NEVER call publishToChannel() from automated cron runs.
  const batch = await runDailyAgentPipeline(0);
  await saveBatch(batch);

  return NextResponse.json({
    batchId: batch.id,
    date: batch.date,
    engine: batch.engine,
    itemCount: batch.items.length,
    mode: "pending_approval",
  });
}
