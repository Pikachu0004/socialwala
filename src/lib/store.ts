import { promises as fs } from "fs";
import path from "path";
import type { ChannelPostItem, DailyBatch } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), ".socialwala-data");
const BATCHES_FILE = path.join(DATA_DIR, "batches.json");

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
