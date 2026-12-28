import { NextResponse } from "next/server";
import { readBatches } from "@/lib/store";
import { isGeminiConfigured } from "@/lib/agents/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  const batches = await readBatches();
  return NextResponse.json({
    geminiConfigured: isGeminiConfigured(),
    batches,
  });
}
