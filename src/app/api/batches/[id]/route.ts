import { NextRequest, NextResponse } from "next/server";
import { updateBatchItem } from "@/lib/store";
import type { ApprovalStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<ApprovalStatus>([
  "pending_approval",
  "approved",
  "published",
  "rejected",
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    itemId?: string;
    status?: ApprovalStatus;
    content?: string;
    title?: string;
  };

  if (!body.itemId) {
    return NextResponse.json({ error: "itemId is required" }, { status: 400 });
  }

  const patch: { status?: ApprovalStatus; content?: string; title?: string } = {};
  if (body.status && VALID_STATUSES.has(body.status)) patch.status = body.status;
  if (typeof body.content === "string") patch.content = body.content;
  if (typeof body.title === "string") patch.title = body.title;

  const updated = await updateBatchItem(id, body.itemId, patch);
  if (!updated) {
    return NextResponse.json({ error: "Batch or item not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}
