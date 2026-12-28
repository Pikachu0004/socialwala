import { promises as fs } from "fs";
import path from "path";
import type {
  ChannelPostItem,
  DailyBatch,
  PublishLogEntry,
  ReplyQueueItem,
} from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), ".socialwala-data");
const BATCHES_FILE = path.join(DATA_DIR, "batches.json");
const PUBLISH_LOG_FILE = path.join(DATA_DIR, "publish-log.json");
const REPLY_QUEUE_FILE = path.join(DATA_DIR, "reply-queue.json");

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readBatches(): Promise<DailyBatch[]> {
  try {
    await ensureDir();
    const raw = await fs.readFile(BATCHES_FILE, "utf-8");
    const parsed = JSON.parse(raw) as DailyBatch[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveBatch(batch: DailyBatch): Promise<DailyBatch> {
  await ensureDir();
  const batches = await readBatches();
  const next = [batch, ...batches.filter((b) => b.id !== batch.id)].slice(0, 30);
  await fs.writeFile(BATCHES_FILE, JSON.stringify(next, null, 2), "utf-8");
  return batch;
}

export async function updateBatchItem(
  batchId: string,
  itemId: string,
  patch: Partial<Pick<ChannelPostItem, "status" | "content" | "title" | "carouselSlides">>
): Promise<DailyBatch | null> {
  await ensureDir();
  const batches = await readBatches();
  const batchIdx = batches.findIndex((b) => b.id === batchId);
  if (batchIdx === -1) return null;

  const batch = batches[batchIdx];
  const itemIdx = batch.items.findIndex((i) => i.id === itemId);
  if (itemIdx === -1) return null;

  batch.items[itemIdx] = {
    ...batch.items[itemIdx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  batches[batchIdx] = batch;
  await fs.writeFile(BATCHES_FILE, JSON.stringify(batches, null, 2), "utf-8");
  return batch;
}

export async function readPublishLog(): Promise<PublishLogEntry[]> {
  try {
    await ensureDir();
    const raw = await fs.readFile(PUBLISH_LOG_FILE, "utf-8");
    const parsed = JSON.parse(raw) as PublishLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function appendPublishLog(entry: PublishLogEntry): Promise<PublishLogEntry> {
  await ensureDir();
  const existing = await readPublishLog();
  const next = [entry, ...existing].slice(0, 500);
  await fs.writeFile(PUBLISH_LOG_FILE, JSON.stringify(next, null, 2), "utf-8");
  return entry;
}

export async function readReplyQueue(): Promise<ReplyQueueItem[]> {
  try {
    await ensureDir();
    const raw = await fs.readFile(REPLY_QUEUE_FILE, "utf-8");
    const parsed = JSON.parse(raw) as ReplyQueueItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveReplyQueue(items: ReplyQueueItem[]): Promise<ReplyQueueItem[]> {
  await ensureDir();
  const trimmed = items.slice(0, 300);
  await fs.writeFile(REPLY_QUEUE_FILE, JSON.stringify(trimmed, null, 2), "utf-8");
  return trimmed;
}

export async function upsertReplyItem(item: ReplyQueueItem): Promise<ReplyQueueItem> {
  const existing = await readReplyQueue();
  const next = [item, ...existing.filter((entry) => entry.id !== item.id)];
  await saveReplyQueue(next);
  return item;
}

export async function updateReplyItem(
  id: string,
  patch: Partial<
    Pick<
      ReplyQueueItem,
      "status" | "pickedTone" | "drafts" | "recommendedTone" | "resourceUrl" | "engine"
    >
  >
): Promise<ReplyQueueItem | null> {
  const existing = await readReplyQueue();
  const idx = existing.findIndex((entry) => entry.id === id);
  if (idx === -1) return null;

  const updated: ReplyQueueItem = {
    ...existing[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  existing[idx] = updated;
  await saveReplyQueue(existing);
  return updated;
}

export async function deleteReplyItem(id: string): Promise<boolean> {
  const existing = await readReplyQueue();
  const next = existing.filter((entry) => entry.id !== id);
  if (next.length === existing.length) return false;
  await saveReplyQueue(next);
  return true;
}
