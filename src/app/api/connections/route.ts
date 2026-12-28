import { NextResponse } from "next/server";
import { getConnectionsStatus } from "@/lib/publishers";
import { readPublishLog } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const publishLog = await readPublishLog();
  const connections = getConnectionsStatus(publishLog);

  return NextResponse.json({
    connections,
    publishLog: publishLog.slice(0, 50),
  });
}
