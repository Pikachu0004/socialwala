import { NextRequest, NextResponse } from "next/server";
import { updateBatchItem } from "@/lib/store";
import type { ApprovalStatus, CarouselSlide } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<ApprovalStatus>([
  "pending_approval",
  "approved",
  "published",
  "rejected",
]);

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function isValidCarouselSlide(value: unknown): value is CarouselSlide {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const slide = value as Record<string, unknown>;
  return (
    typeof slide.slideNumber === "number" &&
    Number.isFinite(slide.slideNumber) &&
    typeof slide.headline === "string" &&
    typeof slide.body === "string" &&
    isOptionalString(slide.tag) &&
    isOptionalString(slide.subhead) &&
    isOptionalString(slide.metaChip) &&
    isOptionalString(slide.footer)
  );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: {
    itemId?: unknown;
    status?: unknown;
    content?: unknown;
    title?: unknown;
    carouselSlides?: unknown;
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

  if (typeof body.itemId !== "string" || !body.itemId.trim()) {
    return NextResponse.json({ error: "itemId is required" }, { status: 400 });
  }

  const patch: {
    status?: ApprovalStatus;
    content?: string;
    title?: string;
    carouselSlides?: CarouselSlide[];
  } = {};

  if (typeof body.status === "string" && VALID_STATUSES.has(body.status as ApprovalStatus)) {
    patch.status = body.status as ApprovalStatus;
  }
  if (typeof body.content === "string") patch.content = body.content;
  if (typeof body.title === "string") patch.title = body.title;

  if (body.carouselSlides !== undefined) {
    if (!Array.isArray(body.carouselSlides) || !body.carouselSlides.every(isValidCarouselSlide)) {
      return NextResponse.json(
        { error: "carouselSlides must be an array of valid slide objects" },
        { status: 400 }
      );
    }
    patch.carouselSlides = body.carouselSlides;
  }

  const updated = await updateBatchItem(id, body.itemId, patch);
  if (!updated) {
    return NextResponse.json({ error: "Batch or item not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}
