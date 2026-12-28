import type { WebhurryTool } from "@/lib/types";

const BASE_URL = process.env.WEBHURRY_BASE_URL || "https://www.webhurry.com";

const SKIP_SLUGS = new Set([
  "",
  "tools",
  "workflow",
  "guides",
  "about",
  "contact",
  "privacy",
  "cookies",
  "terms",
]);

const CURATED_DESCRIPTIONS: Record<string, { category: string; description: string }> = {
  "remove-background": {
    category: "AI Tools",
    description: "Remove and change photo backgrounds instantly in your browser with AI — private, free, and no uploads.",
  },
  "passport-photo-sheet-maker": {
    category: "Exam & Photo",
    description: "Generate print-ready A4 passport photo sheets in seconds right on your device for free.",
  },
  "exam-form-pdf-maker": {
    category: "Exam & Photo",
    description: "Prepare Indian competitive exam photo, signature, and document PDFs with exact KB and dimension presets.",
  },
  "photo-signature-merger": {
    category: "Exam & Photo",
    description: "Merge passport photo and signature neatly into one exam-ready image in seconds.",
  },
  "hindi-ocr": {
    category: "AI & OCR",
    description: "Extract editable Hindi text from scanned images and PDFs directly on your device.",
  },
  "hindi-pdf-text-extractor": {
    category: "AI & OCR",
    description: "Copy accurate Hindi text out of PDF documents with zero server uploads.",
  },
  "ai-content-detector": {
    category: "AI Tools",
    description: "Check text patterns privately right in your browser without sending drafts to third-party servers.",
  },
  "watermark-remover": {
    category: "AI Tools",
    description: "Clean up unwanted marks from documents and images smoothly and privately.",
  },
  "compress-pdf": {
    category: "PDF Tools",
    description: "Shrink PDF file sizes dramatically while keeping text crisp and readable — 100% on-device.",
  },
  "merge-pdf": {
    category: "PDF Tools",
    description: "Combine multiple PDFs into one clean document instantly without uploading sensitive files.",
  },
  "redact-pdf": {
    category: "PDF Privacy",
    description: "Permanently redact sensitive info from PDFs — not just weak black boxes — locally on your device.",
  },
  "protect-pdf": {
    category: "PDF Privacy",
    description: "Lock confidential PDFs with a password directly inside your browser.",
  },
  "sign-pdf": {
    category: "PDF Tools",
    description: "Sign contracts, forms, and applications digitally on-device with zero data leaving your phone or laptop.",
  },
  "reduce-image-size-kb": {
    category: "Exam & Photo",
    description: "Hit exact KB limits (20KB, 50KB, 100KB) for exam portals without making photos blurry.",
  },
  "reduce-pdf-size-kb": {
    category: "PDF Tools",
    description: "Compress PDFs to exact KB targets required by job and exam application portals.",
  },
  "drive-search": {
    category: "Productivity",
    description: "Search and browse files inside public Google Drive folders faster without clicking through endless subfolders.",
  },
  "linkedin-rewind": {
    category: "Creator Tools",
    description: "Generate a shareable visual recap of your LinkedIn year directly in your browser.",
  },
  "emi-calculator": {
    category: "Calculators",
    description: "Plan loan EMIs, interest breakdown, and monthly budgets clearly in seconds.",
  },
  "certificates-to-pdf": {
    category: "Exam & Photo",
    description: "Combine scanned certificates and marksheets into one neatly ordered, submission-ready PDF.",
  },
};

function inferCategory(slug: string): string {
  if (CURATED_DESCRIPTIONS[slug]) return CURATED_DESCRIPTIONS[slug].category;
  if (slug.includes("pdf")) return "PDF Tools";
  if (slug.includes("image") || slug.includes("photo") || slug.includes("signature")) return "Image & Exam";
  if (slug.includes("ocr") || slug.includes("ai")) return "AI & OCR";
  return "Productivity";
}

function formatName(slug: string): string {
  return slug
    .split("-")
    .map((word) => {
      if (["pdf", "ocr", "ai", "kb", "jpg", "png", "webp", "html", "ppt", "emi"].includes(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function defaultDescription(name: string, slug: string): string {
  if (CURATED_DESCRIPTIONS[slug]) return CURATED_DESCRIPTIONS[slug].description;
  return `Use ${name} free on Webhurry — fast, private, and runs directly on your device with zero uploads.`;
}

export async function fetchWebhurryTools(): Promise<{ tools: WebhurryTool[]; errors: string[] }> {
  const errors: string[] = [];

  try {
    const res = await fetch(`${BASE_URL}/sitemap.xml`, {
      headers: { "User-Agent": "Socialwala/1.0 (+https://www.webhurry.com)" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching sitemap`);
    const xml = await res.text();
    const matches = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

    const tools: WebhurryTool[] = [];
    const seen = new Set<string>();

    for (const url of matches) {
      const cleaned = url.replace(/^https?:\/\/(www\.)?webhurry\.com\/?/, "").replace(/\/$/, "");
      if (!cleaned || cleaned.startsWith("guides/") || SKIP_SLUGS.has(cleaned)) continue;
      if (seen.has(cleaned)) continue;
      seen.add(cleaned);

      const name = formatName(cleaned);
      tools.push({
        slug: cleaned,
        name,
        category: inferCategory(cleaned),
        description: defaultDescription(name, cleaned),
        url: `${BASE_URL}/${cleaned}`,
      });
    }

    if (tools.length > 0) {
      return { tools, errors };
    }
    errors.push("webhurry sitemap returned no tools; using curated list");
  } catch (err) {
    errors.push(`webhurry sitemap: ${err instanceof Error ? err.message : "fetch failed"}`);
  }

  const fallbackTools: WebhurryTool[] = Object.entries(CURATED_DESCRIPTIONS).map(([slug, info]) => ({
    slug,
    name: formatName(slug),
    category: info.category,
    description: info.description,
    url: `${BASE_URL}/${slug}`,
  }));

  return { tools: fallbackTools, errors };
}
