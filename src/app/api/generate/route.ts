import { NextRequest, NextResponse } from "next/server";
import { runDailyAgentPipeline } from "@/lib/agents/boss";
import { saveBatch } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let offset = 0;
  try {
    const body = (await req.json()) as { offset?: number };
    if (typeof body?.offset === "number" && Number.isFinite(body.offset)) {
      offset = Math.floor(body.offset);
    }
  } catch {
    // Empty body is fine
  }

  const batch = await runDailyAgentPipeline(offset);
  await saveBatch(batch);
  return NextResponse.json(batch);
}
