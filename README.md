# Socialwala

Personal-use, free, safe multi-agent social media command center for **Devengers** (`devengers.org`) and **Webhurry** (`webhurry.com`), built as a mobile-first PWA (Android APK packaging in Phase 5).

## Phase 1 (Completed)
- **Live Data Fetchers**
  - `devengers.org`: pulls live jobs (`/api/events?category=Jobs`), featured events (`/api/events/featured`), and all events (`/api/events`).
  - `webhurry.com`: parses live `sitemap.xml` for 50+ free, private on-device tools with curated descriptions.
  - **Viral Scout Feed**: fetches trending tech topics from Hacker News (free, no key).
- **Multi-Agent Core** (`Boss → Manager → Viral Scout → Context Adapter → Post Creator`)
  - Uses **Gemini API** when `GEMINI_API_KEY` is configured in `.env.local`.
  - Runs immediately with a smart live-data fallback engine even without a key.
- **Approve Notification Mode**
  - Mobile-first dashboard with 1-tap Approve / Edit / Skip / Copy / Open WhatsApp actions.
  - Generates all 7 channel outputs: Devengers LinkedIn Page, Webhurry LinkedIn Page, Devengers WhatsApp Channel, Personal X, Devengers Instagram Carousel, Webhurry Instagram Carousel, and Evening YouTube/IG Reel script.
  - **No "Day 1 / Day 2 / Day 3" poster** — LinkedIn & X reuse the Instagram carousel.
  - **Personal LinkedIn is NOT attached for posting.**

## Quick Start
```bash
cp .env.example .env.local
# Optional: add GEMINI_API_KEY from https://aistudio.google.com/apikey
npm install
npm run dev
```

## Phase 2 (Completed)
- **Carousel Studio** (`Carousel` tab, `src/components/CarouselStudio.tsx` & `src/lib/carousel/renderer.ts`)
  - Pure browser `1080×1350` (4:5) HTML5 Canvas renderer for **Devengers** (dark tech obsidian + cyan/amber) and **Webhurry** (crisp paper dot-grid + trust blue + green privacy badge).
  - **Canva Pro Custom Background PNG** upload per brand (`localStorage`-persisted) with **Scrim slider (0–50%)** and **Hide Built-in Footer** toggle.
  - One-tap exports: **LinkedIn multi-page PDF** (`jspdf`), **Instagram PNG ZIP (All)** (`jszip`), **X PNG ZIP (Top 4)** (`jszip`), and single-slide PNG download.
  - Inline tap-to-edit slides persisted via validated `PATCH /api/batches/[id]`.
- **Humanizer Guardrail** (`src/lib/humanizer.ts`)
  - Bans AI clichés, generic template headers, and leaked meta instructions across both Gemini prompt generation (server-side trace) and live UI audit badges.
  - Rewritten humanized copy across all 7 channels using real `devengers.org` and `webhurry.com` URLs.

## Phase 3 (Completed)
- **Official Social Publishing Connectors** (`src/lib/publishers/index.ts`, `/api/connections`, `/api/publish`)
  - Server-side connectors for **Devengers & Webhurry LinkedIn Pages** (strict `urn:li:organization:` only — `person` URNs rejected with `403`), **Personal X API v2**, and **Meta Graph API v21.0 Instagram** (container → poll `status_code` with `Authorization: Bearer` → publish).
  - WhatsApp Channel stays 1-tap manual only (zero bot risk).
  - Enforces **idempotency keys**, **7-day content-hash deduplication**, **per-channel daily caps & cooldown windows**, **honest `not_configured` status**, and **`dryRun: true` preflight check**.
- **Safe 1-Tap Smart Reply Queue** (`Replies` tab, `src/components/ReplyQueue.tsx`, `src/lib/agents/replies.ts`, `/api/replies`)
  - Paste a mention or batch of mentions separated by `---`; auto-strips UI noise and drafts 3 humanized replies (**Helpful**, **Witty**, **Resource-Drop** with allowlisted real `devengers.org`/`webhurry.com` links only).
  - Zero hashtags, strict emoji cap, expanded Humanizer bot-cliché bans, micro-tweaks (`Shorter`, `No link`, `Add question`, `Regen`), collapsible mobile composer, and desktop keyboard shortcuts (`1`/`2`/`3`, `Enter`, `S`).

## Phase 4 (Completed)
- **Claude-Style 9:16 Viral Video Studio** (`Video` tab, `src/components/VideoStudio.tsx`, `src/lib/video/renderer.ts`, `src/lib/video/types.ts`)
  - Exact dual-platform safe box (`1080×1920`, usable `852×1280` inside `64..916` × `220..1500`) so zero text gets clipped by YouTube Shorts or Instagram Reels UI.
  - Two switchable themes: **Editorial Cream** (`#FAF8F5` + `#D97757` terracotta) and **Dark Obsidian** (`#0E0F12` + `#E08A68` / `#7CE2B2`) with cubic-bezier animations, drifting radial glow, and word-by-word animated captions.
  - Three live-data video tracks: **Opportunity** (`devengers.org`), **Private Tool** (`webhurry.com`), and **Free Repo / AI** (trending feed).
  - Dual free exports: instant in-browser **WebM export** (`MediaRecorder` + Wake Lock + full cleanup) and **Scene JSON** for the free GitHub Actions MP4 pipeline.
- **Free GitHub Actions MP4 + Edge-TTS Workflow** (`.github/workflows/render-video.yml`, `scripts/render_video_mp4.py`)
  - Converts scene JSON into `1080×1920` H.264/AAC MP4 (`-pix_fmt yuv420p`, `+faststart`) with Indian English Edge-TTS voices (`en-IN-NeerjaExpressiveNeural` / `en-IN-PrabhatNeural`) and properly offset valid WebVTT captions.

## Phase 5 (Completed)
- **PWA Service Worker** (`public/sw.js`, `src/components/ServiceWorkerRegister.tsx`)
  - Minimal, safe service worker that precaches app shell metadata (`/manifest.json`, `/icon.svg`), strictly **skips `/api/*`** so live or sensitive data is never cached, uses network-first navigation, and handles `notificationclick` to focus or open the app.
- **Protected Daily Autopilot Cron Endpoint** (`POST /api/cron/daily`)
  - Strictly `POST`-only (`GET` rejected automatically).
  - Requires `CRON_SECRET` (minimum 16 characters, verified with SHA-256 + `crypto.timingSafeEqual`; returns `503` if unconfigured and `401` if invalid/missing).
  - Runs `runDailyAgentPipeline()` and saves a batch with `mode: "pending_approval"` — **never auto-publishes**.
- **Free Daily Autopilot GitHub Actions Workflow** (`.github/workflows/daily-autopilot.yml`)
  - Scheduled at `0 3 * * *` (8:30 AM IST) and `0 13 * * *` (6:30 PM IST) plus manual `workflow_dispatch`.
  - Gracefully exits `0` with a reminder if `SOCIALWALA_URL` or `CRON_SECRET` secrets aren't set yet.
- **Capacitor Android APK Packaging** (`capacitor.config.json`, `capacitor-web/index.html`, `.github/workflows/build-apk.yml`)
  - Free GitHub Actions workflow builds a downloadable debug **`.apk`** (`socialwala-android-apk`) using Node 22, Java 21, Capacitor CLI, and Gradle — **zero secrets baked into the APK**.

## Full Setup & Free APK Download Guide

### 1. Local Run
```bash
cp .env.example .env.local
# Optional: add GEMINI_API_KEY from https://aistudio.google.com/apikey
# Optional: generate CRON_SECRET with `openssl rand -hex 24`
npm install
npm run dev
```

### 2. Free Deploy (Vercel / Cloudflare)
- Push this repo to GitHub and import it into Vercel (free Hobby tier) or Cloudflare.
- Add server-side environment variables in your host dashboard (never expose tokens client-side):
  - `GEMINI_API_KEY` (optional free tier key)
  - `CRON_SECRET` (required for daily autopilot, 16+ chars)
  - Optional Phase 3 official API tokens (`LINKEDIN_ACCESS_TOKEN`, `LINKEDIN_DEVENGERS_PAGE_ID`, `LINKEDIN_WEBHURRY_PAGE_ID`, `X_USER_ACCESS_TOKEN`, `META_IG_ACCESS_TOKEN`, `META_IG_DEVENGERS_ID`, `META_IG_WEBHURRY_ID`). LinkedIn **Company Pages only** — personal LinkedIn is never connected for posting.

### 3. Download Your Android `.apk` (Free via GitHub Actions)
1. In your GitHub repo, go to **Settings → Secrets and variables → Actions** and add:
   - `SOCIALWALA_URL` = your deployed HTTPS URL (e.g. `https://your-app.vercel.app`).
2. Go to **Actions → Build Android APK (Capacitor) → Run workflow**.
   - Leave `app_url` blank to use `SOCIALWALA_URL` (or pass an HTTPS URL manually).
3. Wait for the build to finish and download the **`socialwala-android-apk`** artifact (`app-debug.apk`).
4. Transfer to your Android phone and install (allow "Install unknown apps" for your browser/files app).

### 4. Optional Free Automations
- **Daily Autopilot (`.github/workflows/daily-autopilot.yml`)**
  - Add GitHub Actions secrets `SOCIALWALA_URL` and `CRON_SECRET` (matching your deployed env var).
  - Generates new morning & evening batches strictly in **Approve Notification Mode** (`pending_approval`).
- **9:16 MP4 Video + Edge-TTS (`.github/workflows/render-video.yml`)**
  - Export Scene JSON from the **Video** tab, then run **Actions → Render 9:16 Video (Edge-TTS + FFmpeg)** to download `socialwala-short.mp4` + `captions.vtt`.
