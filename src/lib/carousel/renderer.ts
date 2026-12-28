import type { Brand, CarouselSlide } from "@/lib/types";

export const SLIDE_WIDTH = 1080;
export const SLIDE_HEIGHT = 1350;

export type PlatformPreset = "ig" | "linkedin" | "x";

export interface SlideRenderOptions {
  brand: Brand;
  slideIndex: number; // 0-based within displayed set
  totalSlides: number;
  platform?: PlatformPreset;
  customBgDataUrl?: string | null;
  scrimOpacity?: number; // 0 to 0.5
  hideFooter?: boolean;
}

interface BrandPalette {
  bg: string;
  glow: string;
  grid: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  chipBg: string;
  chipBorder: string;
  chipText: string;
  trackBg: string;
  handle: string;
  fontFamily: string;
}

const PALETTES: Record<Brand, BrandPalette> = {
  devengers: {
    bg: "#090B10",
    glow: "rgba(27, 42, 74, 0.9)",
    grid: "rgba(148, 163, 184, 0.08)",
    cardBg: "#111622",
    cardBorder: "rgba(34, 211, 238, 0.18)",
    textPrimary: "#F8FAFC",
    textSecondary: "#CBD5E1",
    textMuted: "#94A3B8",
    accent: "#22D3EE",
    accentSoft: "rgba(34, 211, 238, 0.12)",
    chipBg: "rgba(245, 158, 11, 0.14)",
    chipBorder: "rgba(245, 158, 11, 0.45)",
    chipText: "#FCD34D",
    trackBg: "rgba(255, 255, 255, 0.12)",
    handle: "@devengers.org",
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  webhurry: {
    bg: "#F7F9FC",
    glow: "rgba(37, 99, 235, 0.08)",
    grid: "rgba(15, 23, 42, 0.06)",
    cardBg: "#FFFFFF",
    cardBorder: "rgba(15, 23, 42, 0.1)",
    textPrimary: "#0F172A",
    textSecondary: "#334155",
    textMuted: "#64748B",
    accent: "#2563EB",
    accentSoft: "rgba(37, 99, 235, 0.09)",
    chipBg: "rgba(5, 150, 105, 0.1)",
    chipBorder: "rgba(5, 150, 105, 0.35)",
    chipText: "#059669",
    trackBg: "rgba(15, 23, 42, 0.1)",
    handle: "@webhurry.com",
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 0 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}…`;
}

function splitLongToken(
  ctx: CanvasRenderingContext2D,
  token: string,
  maxWidth: number
): string[] {
  if (ctx.measureText(token).width <= maxWidth) return [token];
  const parts: string[] = [];
  let chunk = "";
  for (const ch of token) {
    const candidate = chunk + ch;
    if (chunk && ctx.measureText(candidate).width > maxWidth) {
      parts.push(chunk);
      chunk = ch;
    } else {
      chunk = candidate;
    }
  }
  if (chunk) parts.push(chunk);
  return parts;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  let overflowed = false;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const trimmed = paragraphs[pIdx].trim();
    if (!trimmed) {
      if (lines.length < maxLines) {
        lines.push("");
      } else if (paragraphs.slice(pIdx + 1).some((p) => p.trim().length > 0)) {
        overflowed = true;
        break;
      }
      continue;
    }

    const rawWords = trimmed.split(/\s+/);
    const words = rawWords.flatMap((w) => splitLongToken(ctx, w, maxWidth));
    let current = "";

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          if (lines.length >= maxLines - 1) {
            lines.push(current);
            overflowed = true;
            break;
          }
          lines.push(current);
          current = word;
        } else {
          if (lines.length >= maxLines - 1) {
            lines.push(word);
            overflowed = true;
            break;
          }
          lines.push(word);
          current = "";
        }
      }
    }

    if (overflowed) break;

    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) {
        const hasMoreParagraphs = paragraphs.slice(pIdx + 1).some((p) => p.trim().length > 0);
        if (hasMoreParagraphs) {
          overflowed = true;
        }
        break;
      }
    }
  }

  return overflowed ? truncateLastLine(ctx, lines, maxWidth) : lines;
}

function truncateLastLine(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  maxWidth: number
): string[] {
  const out = [...lines];
  const lastIdx = out.length - 1;
  let last = out[lastIdx] || "";
  if (last.endsWith("…")) return out;
  while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1).trimEnd();
  }
  out[lastIdx] = `${last}…`;
  return out;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}

function getSwipeCue(
  slide: CarouselSlide,
  slideIndex: number,
  totalSlides: number,
  platform?: PlatformPreset
): string {
  if (platform === "x" && slideIndex === Math.min(3, totalSlides - 1)) {
    return "Bookmark • Links in bio";
  }
  if (slideIndex === totalSlides - 1) {
    return slide.footer || "Save this";
  }
  return slide.footer || "Swipe →";
}

export async function renderSlideToCanvas(
  canvas: HTMLCanvasElement,
  slide: CarouselSlide,
  options: SlideRenderOptions
): Promise<void> {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if font readiness fails
    }
  }

  canvas.width = SLIDE_WIDTH;
  canvas.height = SLIDE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const palette = PALETTES[options.brand];
  const marginX = 80;
  const marginTop = 88;
  const marginBottom = 96;
  const contentWidth = SLIDE_WIDTH - marginX * 2;
  const isCover = options.slideIndex === 0;
  const isLast = options.slideIndex === options.totalSlides - 1;
  const scrimOpacity = Math.max(0, Math.min(0.5, options.scrimOpacity ?? 0));

  // 1. Base background
  ctx.clearRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);

  if (options.customBgDataUrl) {
    try {
      const bgImg = await loadImage(options.customBgDataUrl);
      // Cover-fit image into 1080x1350
      const scale = Math.max(SLIDE_WIDTH / bgImg.width, SLIDE_HEIGHT / bgImg.height);
      const drawW = bgImg.width * scale;
      const drawH = bgImg.height * scale;
      const drawX = (SLIDE_WIDTH - drawW) / 2;
      const drawY = (SLIDE_HEIGHT - drawH) / 2;
      ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

      if (scrimOpacity > 0) {
        ctx.fillStyle =
          options.brand === "devengers"
            ? `rgba(9, 11, 16, ${scrimOpacity})`
            : `rgba(247, 249, 252, ${scrimOpacity})`;
        ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
      }
    } catch {
      drawBuiltInBackground(ctx, options.brand, palette);
    }
  } else {
    drawBuiltInBackground(ctx, options.brand, palette);
  }

  // 2. Top Progress Bar
  const progressY = marginTop;
  const progressH = 6;
  drawRoundedRect(ctx, marginX, progressY, contentWidth, progressH, 3);
  ctx.fillStyle = palette.trackBg;
  ctx.fill();

  const ratio = options.totalSlides > 0 ? (options.slideIndex + 1) / options.totalSlides : 1;
  const activeW = Math.max(24, contentWidth * ratio);
  drawRoundedRect(ctx, marginX, progressY, activeW, progressH, 3);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  // 3. Top Header Row: Tag Pill + Slide Counter
  const headerY = progressY + 34;
  const rawTagText = (slide.tag || (isCover ? "TODAY'S DROP" : isLast ? "BOOKMARK" : options.brand)).toUpperCase();
  ctx.font = `700 22px ${palette.fontFamily}`;
  const tagPadX = 22;
  const tagH = 44;
  const maxTagW = contentWidth - 180;
  const tagText = truncateSingleLine(ctx, rawTagText, maxTagW - tagPadX * 2);
  const tagMetrics = ctx.measureText(tagText);
  const tagW = Math.min(maxTagW, tagMetrics.width + tagPadX * 2);

  drawRoundedRect(ctx, marginX, headerY, tagW, tagH, 22);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = options.brand === "devengers" ? "rgba(34,211,238,0.35)" : "rgba(37,99,235,0.28)";
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(tagText, marginX + tagPadX, headerY + tagH / 2 + 1);

  // Slide counter (01 / 06)
  const counterText = `${padTwo(options.slideIndex + 1)} / ${padTwo(options.totalSlides)}`;
  ctx.font = `600 24px ${palette.fontFamily}`;
  ctx.fillStyle = palette.textMuted;
  ctx.textAlign = "right";
  ctx.fillText(counterText, SLIDE_WIDTH - marginX, headerY + tagH / 2 + 1);

  // 4. Main Card Container
  const cardTop = headerY + tagH + 46;
  const footerReserved = options.hideFooter ? marginBottom : marginBottom + 76;
  const cardBottom = SLIDE_HEIGHT - footerReserved;
  const cardH = Math.max(460, cardBottom - cardTop);

  if (options.customBgDataUrl) {
    // Translucent card over custom Canva PNG so text stays sharp
    ctx.save();
    ctx.fillStyle =
      options.brand === "devengers"
        ? "rgba(17, 22, 34, 0.78)"
        : "rgba(255, 255, 255, 0.88)";
    drawRoundedRect(ctx, marginX, cardTop, contentWidth, cardH, 32);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    if (options.brand === "webhurry") {
      ctx.shadowColor = "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = 36;
      ctx.shadowOffsetY = 14;
    }
    ctx.fillStyle = palette.cardBg;
    drawRoundedRect(ctx, marginX, cardTop, contentWidth, cardH, 32);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.cardBorder;
    drawRoundedRect(ctx, marginX, cardTop, contentWidth, cardH, 32);
    ctx.stroke();
  }

  // Subtle top accent bar inside card
  drawRoundedRect(ctx, marginX + 56, cardTop + 48, 72, 6, 3);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  const innerX = marginX + 56;
  const innerW = contentWidth - 112;
  let cursorY = cardTop + 92;

  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  // 5. Headline
  const headlineSize = isCover ? 66 : 56;
  const headlineLineH = isCover ? 78 : 68;
  ctx.font = `800 ${headlineSize}px ${palette.fontFamily}`;
  ctx.fillStyle = palette.textPrimary;
  const headlineLines = wrapTextLines(ctx, slide.headline || "", innerW, 4);
  for (const line of headlineLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += headlineLineH;
  }

  // 6. Optional Subhead
  if (slide.subhead && slide.subhead.trim()) {
    cursorY += 20;
    ctx.font = `600 32px ${palette.fontFamily}`;
    ctx.fillStyle = palette.accent;
    const subLines = wrapTextLines(ctx, slide.subhead.trim(), innerW, 2);
    for (const line of subLines) {
      ctx.fillText(line, innerX, cursorY);
      cursorY += 42;
    }
  }

  // Divider line
  cursorY += 28;
  ctx.fillStyle = options.brand === "devengers" ? "rgba(148,163,184,0.16)" : "rgba(15,23,42,0.08)";
  ctx.fillRect(innerX, cursorY, innerW, 2);
  cursorY += 32;

  // Compute effective metaChip up front so body layout always reserves space for it
  const effectiveMetaChip =
    slide.metaChip?.trim() || (options.brand === "webhurry" ? "On-Device · Free" : "");

  // 7. Body text
  if (slide.body && slide.body.trim()) {
    ctx.font = `400 32px ${palette.fontFamily}`;
    ctx.fillStyle = palette.textSecondary;
    const remainingForBody = Math.max(120, cardBottom - cursorY - (effectiveMetaChip ? 136 : 64));
    const maxBodyLines = Math.max(2, Math.floor(remainingForBody / 46));
    const bodyLines = wrapTextLines(ctx, slide.body.trim(), innerW, Math.min(7, maxBodyLines));
    for (const line of bodyLines) {
      if (line === "") {
        cursorY += 20;
      } else {
        ctx.fillText(line, innerX, cursorY);
        cursorY += 46;
      }
    }
  }

  // 8. Optional Meta Chip (deadline / privacy badge) pinned near bottom of card
  if (effectiveMetaChip) {
    ctx.font = `700 24px ${palette.fontFamily}`;
    const chipPadX = 24;
    const chipH = 52;
    const chipText = truncateSingleLine(ctx, effectiveMetaChip, innerW - chipPadX * 2);
    const chipMetrics = ctx.measureText(chipText);
    const chipW = Math.min(innerW, chipMetrics.width + chipPadX * 2);
    const chipY = cardBottom - chipH - 48;

    drawRoundedRect(ctx, innerX, chipY, chipW, chipH, 14);
    ctx.fillStyle = palette.chipBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.chipBorder;
    ctx.stroke();

    ctx.fillStyle = palette.chipText;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(chipText, innerX + chipPadX, chipY + chipH / 2 + 1);
  }

  // 9. Footer
  if (!options.hideFooter) {
    const footerY = SLIDE_HEIGHT - marginBottom;
    ctx.textBaseline = "middle";

    // Brand handle
    ctx.font = `700 26px ${palette.fontFamily}`;
    ctx.fillStyle = palette.textPrimary;
    ctx.textAlign = "left";
    ctx.fillText(palette.handle, marginX, footerY);

    // Swipe cue
    const cue = getSwipeCue(slide, options.slideIndex, options.totalSlides, options.platform);
    ctx.font = `600 24px ${palette.fontFamily}`;
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "right";
    ctx.fillText(cue, SLIDE_WIDTH - marginX, footerY);
  }
}

function drawBuiltInBackground(
  ctx: CanvasRenderingContext2D,
  brand: Brand,
  palette: BrandPalette
) {
  // Subtle top-right radial glow
  const glow = ctx.createRadialGradient(
    SLIDE_WIDTH * 0.88,
    SLIDE_HEIGHT * 0.08,
    20,
    SLIDE_WIDTH * 0.88,
    SLIDE_HEIGHT * 0.08,
    620
  );
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);

  if (brand === "devengers") {
    // Faint line grid + dots
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = 0; x <= SLIDE_WIDTH; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, SLIDE_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= SLIDE_HEIGHT; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(SLIDE_WIDTH, y);
      ctx.stroke();
    }

    // Subtle glowing accent corner bar
    const bottomGlow = ctx.createRadialGradient(
      SLIDE_WIDTH * 0.1,
      SLIDE_HEIGHT * 0.94,
      10,
      SLIDE_WIDTH * 0.1,
      SLIDE_HEIGHT * 0.94,
      460
    );
    bottomGlow.addColorStop(0, "rgba(34, 211, 238, 0.08)");
    bottomGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bottomGlow;
    ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
  } else {
    // Crisp paper dot grid for Webhurry
    ctx.fillStyle = palette.grid;
    const step = 48;
    for (let x = 32; x < SLIDE_WIDTH; x += step) {
      for (let y = 32; y < SLIDE_HEIGHT; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas export failed"));
      },
      "image/png",
      1
    );
  });
}

export async function downloadSingleSlidePng(
  slide: CarouselSlide,
  options: SlideRenderOptions,
  filename?: string
): Promise<void> {
  const canvas = document.createElement("canvas");
  await renderSlideToCanvas(canvas, slide, options);
  const blob = await canvasToBlob(canvas);
  const name =
    filename ||
    `${options.brand}-slide-${padTwo(options.slideIndex + 1)}.png`;
  triggerDownload(blob, name);
}

export async function exportSlidesAsPdf(
  slides: CarouselSlide[],
  options: Omit<SlideRenderOptions, "slideIndex" | "totalSlides">,
  filename?: string
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: [SLIDE_WIDTH, SLIDE_HEIGHT],
    compress: true,
  });

  const canvas = document.createElement("canvas");
  for (let i = 0; i < slides.length; i++) {
    await renderSlideToCanvas(canvas, slides[i], {
      ...options,
      platform: "linkedin",
      slideIndex: i,
      totalSlides: slides.length,
    });
    const dataUrl = canvas.toDataURL("image/png", 1);
    if (i > 0) pdf.addPage([SLIDE_WIDTH, SLIDE_HEIGHT], "portrait");
    pdf.addImage(dataUrl, "PNG", 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT, undefined, "FAST");
  }

  pdf.save(filename || `${options.brand}-carousel-linkedin.pdf`);
}

export async function exportSlidesAsZip(
  slides: CarouselSlide[],
  options: Omit<SlideRenderOptions, "slideIndex" | "totalSlides">,
  filename?: string
): Promise<void> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const canvas = document.createElement("canvas");

  for (let i = 0; i < slides.length; i++) {
    await renderSlideToCanvas(canvas, slides[i], {
      ...options,
      slideIndex: i,
      totalSlides: slides.length,
    });
    const blob = await canvasToBlob(canvas);
    zip.file(`${options.brand}-slide-${padTwo(i + 1)}.png`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const suffix = options.platform === "x" ? "x-top4" : "ig";
  triggerDownload(zipBlob, filename || `${options.brand}-carousel-${suffix}.zip`);
}
