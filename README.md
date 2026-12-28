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

## Roadmap
- **Phase 3**: Official Social Publishing (LinkedIn Pages, Meta IG Graph API, X) + Safe 1-Tap Reply Queue
- **Phase 4**: Automated Claude-style 9:16 Video Agent (Remotion/Canvas + FFmpeg + free TTS via GitHub Actions)
- **Phase 5**: Android `.apk` build via Capacitor + push notifications + daily autopilot cron
