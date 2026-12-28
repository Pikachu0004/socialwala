import { NextResponse } from "next/server";
import { getLiveSources } from "@/lib/agents/boss";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await getLiveSources();
  return NextResponse.json(snapshot);
}
