import crypto from "crypto";
import { fetchDevengersData, DEVENGERS_FEATURES } from "@/lib/fetchers/devengers";
import { fetchWebhurryTools } from "@/lib/fetchers/webhurry";
import { fetchTrends } from "@/lib/fetchers/trends";
import { callGeminiJson, isGeminiConfigured } from "@/lib/agents/gemini";
import type {
  AgentTraceStep,
  CarouselSlide,
  ChannelPostItem,
  DailyBatch,
  DevengersFeature,
  DevengersOpportunity,
  LiveSourcesSnapshot,
  TrendTopic,
  WebhurryTool,
} from "@/lib/types";

export async function getLiveSources(): Promise<LiveSourcesSnapshot> {
  const [dev, wh, tr] = await Promise.all([
    fetchDevengersData(),
    fetchWebhurryTools(),
    fetchTrends(),
  ]);

  return {
    fetchedAt: new Date().toISOString(),
    jobs: dev.jobs,
    featuredEvents: dev.featuredEvents,
    events: dev.events,
    devengersFeatures: DEVENGERS_FEATURES,
    webhurryTools: wh.tools,
    trends: tr.trends,
    errors: [...dev.errors, ...wh.errors, ...tr.errors],
  };
}

function dayIndex(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return Math.floor(d.getTime() / 86400000);
}

function shortDeadline(iso: string | null): string {
  if (!iso) return "Open now";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Open now";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

interface PipelineAIOutput {
  viralScoutHook: string;
  viralScoutFormat: string;
  contextAdapterAngle: string;
  linkedinDevengersPost: string;
  linkedinWebhurryPost: string;
  whatsappDigest: string;
  xPersonalPost: string;
  devengersCarouselSlides: CarouselSlide[];
  webhurryCarouselSlides: CarouselSlide[];
  videoHook: string;
  youtubeTitle: string;
  videoScenes: { time: string; visual: string; voiceover: string }[];
  videoCta: string;
}

function buildDeterministicOutput(params: {
  jobs: DevengersOpportunity[];
  events: DevengersOpportunity[];
  devFeature: DevengersFeature;
  whTool: WebhurryTool;
  trend: TrendTopic;
}): PipelineAIOutput {
  const { jobs, events, devFeature, whTool, trend } = params;

  const jobLines = jobs
    .map(
      (j, i) =>
        `${i + 1}. ${j.title} — ${j.organizer} (${j.location}, ${j.jobType})\n   Deadline: ${shortDeadline(
          j.regDeadline
        )} | Apply: ${j.destinationUrl}`
    )
    .join("\n");

  const eventLines = events
    .map(
      (e, i) =>
        `${i + 1}. ${e.title} (${e.category}${
          e.prizeDescription ? ` • Prize: ${e.prizeDescription}` : ""
        })\n   Register: ${e.destinationUrl}`
    )
    .join("\n");

  const topJob = jobs[0];
  const topEvent = events[0];

  const devengersCarouselSlides: CarouselSlide[] = [
    {
      slideNumber: 1,
      headline: "Daily Tech Jobs, Internships & Hackathons",
      body: `${jobs.length} verified openings + ${events.length} live events curated from Devengers.`,
      footer: "Swipe to grab direct links →",
    },
    ...jobs.slice(0, 3).map((j, idx) => ({
      slideNumber: idx + 2,
      headline: j.title,
      body: `${j.organizer} • ${j.location}\n${j.jobType} • Deadline: ${shortDeadline(j.regDeadline)}`,
      footer: "Apply link in caption / devengers.org/jobs",
    })),
    {
      slideNumber: 5,
      headline: topEvent ? topEvent.title : devFeature.name,
      body: topEvent
        ? `${topEvent.category} • ${topEvent.prizeDescription || "Free entry"}\nHosted by ${topEvent.organizer}`
        : devFeature.tagline,
      footer: "devengers.org/events",
    },
    {
      slideNumber: 6,
      headline: `Bonus Free Tool: ${whTool.name}`,
      body: `${whTool.description}\n100% free & private on-device.`,
      footer: "webhurry.com",
    },
  ];

  const webhurryCarouselSlides: CarouselSlide[] = [
    {
      slideNumber: 1,
      headline: `Stop uploading private files!`,
      body: `Try ${whTool.name} on Webhurry — fast, free & 100% on-device.`,
      footer: "Swipe to see how →",
    },
    {
      slideNumber: 2,
      headline: "The Problem",
      body: "Most free online tools force sign-ups, add watermarks, or upload your private PDFs and photos to unknown servers.",
      footer: "Your privacy matters",
    },
    {
      slideNumber: 3,
      headline: `The Fix: ${whTool.name}`,
      body: whTool.description,
      footer: `Category: ${whTool.category}`,
    },
    {
      slideNumber: 4,
      headline: "Why Builders & Students Love It",
      body: "• Zero uploads — runs right in your browser\n• No login, no paywall, no watermark\n• Instant results on phone & laptop",
      footer: "Free forever",
    },
    {
      slideNumber: 5,
      headline: "Try It Free Right Now",
      body: `Open ${whTool.url}\nBookmark Webhurry for 50+ free private tools.`,
      footer: "Save & share this post",
    },
  ];

  const linkedinDevengersPost = [
    `Most students miss great roles simply because listings are scattered everywhere.`,
    `Here are today's verified opportunities & events straight from devengers.org (swipe the carousel attached — no "Day 1/2/3" filler, just actionable links):`,
    ``,
    `🔥 Fresh Jobs & Internships`,
    jobLines || `Browse live roles: https://www.devengers.org/jobs`,
    ``,
    `🚀 Live Events & Hackathons`,
    eventLines || `Explore events: https://www.devengers.org/events`,
    ``,
    `💡 Devengers Feature of the Day: ${devFeature.name}`,
    `${devFeature.tagline}`,
    `Explore: ${devFeature.url}`,
    ``,
    `🛠️ Free Utility Pick (Webhurry): ${whTool.name}`,
    `${whTool.description}`,
    `Try it free: ${whTool.url}`,
    ``,
    `Save this post so you don't miss a deadline. Which role or hackathon are you applying to today? 👇`,
  ].join("\n");

  const linkedinWebhurryPost = [
    `Why are we still uploading personal documents and photos to random websites just to finish a 10-second task?`,
    ``,
    `Today's Webhurry Feature Highlight: ${whTool.name} (${whTool.category})`,
    ``,
    `${whTool.description}`,
    ``,
    `✅ 100% free — no sign-up wall`,
    `✅ Runs privately on your device`,
    `✅ Works smoothly on both mobile and desktop`,
    ``,
    `Try it here: ${whTool.url}`,
    `Explore 50+ private tools: https://www.webhurry.com/tools`,
    ``,
    `Swipe the carousel attached for the quick breakdown — and tag a friend who needs this tool today!`,
  ].join("\n");

  const whatsappDigest = [
    `🚀 *DEVENGERS DAILY OPPORTUNITIES*`,
    `Curated fresh from devengers.org`,
    ``,
    `💼 *Latest Jobs & Internships*`,
    ...jobs.map(
      (j) =>
        `• *${j.title}* — ${j.organizer} (${j.location})\n  Apply: ${j.destinationUrl}`
    ),
    ``,
    `🏆 *Live Hackathons & Events*`,
    ...events.map(
      (e) =>
        `• *${e.title}*${e.prizeDescription ? ` (${e.prizeDescription})` : ""}\n  Register: ${e.destinationUrl}`
    ),
    ``,
    `⚡ *Devengers Highlight:* ${devFeature.name}`,
    `${devFeature.url}`,
    ``,
    `🛠️ *Free Tool (Webhurry):* ${whTool.name}`,
    `${whTool.url}`,
    ``,
    `Share with a friend who's actively applying! 🙌`,
  ].join("\n");

  const xBase = topJob
    ? `🚨 Hiring: ${topJob.title} at ${topJob.organizer} (${topJob.location}).\n\nDeadline: ${shortDeadline(
        topJob.regDeadline
      )}\nApply: ${topJob.destinationUrl}\n\nMore daily roles: https://www.devengers.org/jobs\n\n#TechJobs #Internships #Devengers`
    : `Fresh verified tech jobs & hackathons are live on https://www.devengers.org/jobs 🚀 #TechJobs #Devengers`;

  const xPersonalPost = xBase.length > 278 ? `${xBase.slice(0, 275)}...` : xBase;

  return {
    viralScoutHook: `High-retention "save for later" checklist + privacy/free-tool angle inspired by today's trend: "${trend.title}".`,
    viralScoutFormat: "Clean value carousel (no Day 1/2/3 poster) + 35s animated Claude-style vertical short.",
    contextAdapterAngle: `Pair real verified openings from devengers.org with Webhurry's private on-device utility (${whTool.name}) so every post delivers immediate utility.`,
    linkedinDevengersPost,
    linkedinWebhurryPost,
    whatsappDigest,
    xPersonalPost,
    devengersCarouselSlides,
    webhurryCarouselSlides,
    videoHook: `Stop scrolling — 1 free tool & ${jobs.length} tech opportunities you should bookmark today.`,
    youtubeTitle: `Free Private Tool + Live Tech Jobs (${whTool.name}) | Devengers`,
    videoScenes: [
      {
        time: "0:00-0:04",
        visual: `Dark sleek kinetic title card: "Don't miss this today ⚡" with subtle glowing grid (Claude-style motion graphic).`,
        voiceover: `Stop scrolling — here's a free private tool and today's freshest tech opportunities.`,
      },
      {
        time: "0:04-0:12",
        visual: `Floating UI card showcasing trending topic: "${trend.title}".`,
        voiceover: `While everyone is talking about "${trend.title}", smart builders are bookmarking tools that actually save time.`,
      },
      {
        time: "0:12-0:21",
        visual: `Animated Webhurry card highlighting ${whTool.name} — badge: "100% Free • On-Device • Zero Uploads".`,
        voiceover: `First up: ${whTool.name} on Webhurry. ${whTool.description}`,
      },
      {
        time: "0:21-0:31",
        visual: `Rapid card stack of ${jobs.slice(0, 2).map((j) => `${j.title} @ ${j.organizer}`).join(" + ")} and ${topEvent?.title || "Devengers events"}.`,
        voiceover: `And on Devengers right now, fresh openings are live including ${topJob ? `${topJob.title} at ${topJob.organizer}` : "new developer roles"}${topEvent ? `, plus ${topEvent.title}` : ""}.`,
      },
      {
        time: "0:31-0:36",
        visual: `Clean end card: devengers.org & webhurry.com with "Links in description & bio".`,
        voiceover: `All links are in the description — follow Devengers for daily drops.`,
      },
    ],
    videoCta: `Comment "LINK" or check the pinned description for devengers.org & ${whTool.url}`,
  };
}

export async function runDailyAgentPipeline(offset = 0): Promise<DailyBatch> {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const idx = dayIndex(dateStr) + Math.max(0, offset);
  const trace: AgentTraceStep[] = [];

  trace.push({
    agent: "Boss",
    status: "completed",
    summary: `Started daily orchestration for ${dateStr} (Approve Notification mode enabled, personal LinkedIn excluded).`,
    timestamp: new Date().toISOString(),
  });

  const snapshot = await getLiveSources();
  const jobs = snapshot.jobs.slice(0, 3);
  const events = [...snapshot.featuredEvents, ...snapshot.events]
    .filter((item, pos, arr) => arr.findIndex((x) => x.id === item.id) === pos)
    .slice(0, 2);
  const devFeature = snapshot.devengersFeatures[idx % snapshot.devengersFeatures.length];
  const whTool = snapshot.webhurryTools[idx % snapshot.webhurryTools.length];
  const trend = snapshot.trends[idx % snapshot.trends.length];

  trace.push({
    agent: "Manager",
    status: "completed",
    summary: `Fetched ${snapshot.jobs.length} jobs, ${snapshot.events.length} events, ${snapshot.featuredEvents.length} featured from devengers.org; ${snapshot.webhurryTools.length} tools from webhurry.com; ${snapshot.trends.length} live trends.`,
    timestamp: new Date().toISOString(),
  });

  let engine: "gemini" | "fallback" = "fallback";
  let aiOutput: PipelineAIOutput | null = null;

  if (isGeminiConfigured()) {
    const prompt = `
You are a 3-agent social media pipeline (1. Viral Scout, 2. Context Adapter, 3. Post Creator) for two Indian developer/student brands:
- Devengers (https://www.devengers.org) — engineering community, daily jobs, internships, hackathons, DSA streaks, PYQs.
- Webhurry (https://www.webhurry.com) — 50+ free, private, on-device PDF, AI, Image, Exam, OCR tools.

STRICT RULES:
- Never mention "Day 1", "Day 2", "Day 3" poster anywhere. Use carousel copy instead.
- Include the EXACT links provided below. Never invent fake URLs.
- Keep copy authentic, helpful, zero spam, high save/share value.
- X post MUST be <= 275 characters.
- Return valid JSON matching the exact schema requested.

TODAY'S DATA:
Jobs: ${JSON.stringify(jobs)}
Events: ${JSON.stringify(events)}
Devengers Feature: ${JSON.stringify(devFeature)}
Webhurry Tool: ${JSON.stringify(whTool)}
Trending Topic: ${JSON.stringify(trend)}

Return JSON with keys:
{
  "viralScoutHook": string,
  "viralScoutFormat": string,
  "contextAdapterAngle": string,
  "linkedinDevengersPost": string,
  "linkedinWebhurryPost": string,
  "whatsappDigest": string,
  "xPersonalPost": string,
  "devengersCarouselSlides": [{ "slideNumber": number, "headline": string, "body": string, "footer": string }],
  "webhurryCarouselSlides": [{ "slideNumber": number, "headline": string, "body": string, "footer": string }],
  "videoHook": string,
  "youtubeTitle": string,
  "videoScenes": [{ "time": string, "visual": string, "voiceover": string }],
  "videoCta": string
}
`.trim();

    aiOutput = await callGeminiJson<PipelineAIOutput>(prompt);
    if (aiOutput?.linkedinDevengersPost && aiOutput?.linkedinWebhurryPost) {
      engine = "gemini";
    }
  }

  const output =
    aiOutput && engine === "gemini"
      ? aiOutput
      : buildDeterministicOutput({ jobs, events, devFeature, whTool, trend });

  trace.push({
    agent: "Viral Scout",
    status: engine === "gemini" ? "completed" : "fallback",
    summary: output.viralScoutHook,
    timestamp: new Date().toISOString(),
  });
  trace.push({
    agent: "Context Adapter",
    status: engine === "gemini" ? "completed" : "fallback",
    summary: output.contextAdapterAngle,
    timestamp: new Date().toISOString(),
  });
  trace.push({
    agent: "Post Creator",
    status: engine === "gemini" ? "completed" : "fallback",
    summary: `Generated 7 channel deliverables (${engine === "gemini" ? "Gemini AI" : "live data template engine"}) — awaiting your 1-tap approval.`,
    timestamp: new Date().toISOString(),
  });

  const ts = new Date().toISOString();
  const idPrefix = `${dateStr}-${crypto.randomBytes(3).toString("hex")}`;

  const commonLinks = [
    ...jobs.map((j) => ({ label: j.title, url: j.destinationUrl })),
    ...events.map((e) => ({ label: e.title, url: e.destinationUrl })),
  ];

  const items: ChannelPostItem[] = [
    {
      id: `${idPrefix}-li-dev`,
      channel: "linkedin_devengers",
      brand: "devengers",
      label: "LinkedIn — Devengers Page",
      scheduleSlot: "morning",
      safetyMode: "official_api",
      reusesCarouselFrom: "instagram_devengers",
      title: `Daily Jobs, Events + ${devFeature.name} + ${whTool.name}`,
      content: output.linkedinDevengersPost,
      hashtags: ["#Devengers", "#TechJobs", "#Internships", "#Hackathons", "#Webhurry"],
      links: [...commonLinks, { label: devFeature.name, url: devFeature.url }, { label: whTool.name, url: whTool.url }],
      viralScoutNote: output.viralScoutHook,
      contextAdapterNote: output.contextAdapterAngle,
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `${idPrefix}-li-wh`,
      channel: "linkedin_webhurry",
      brand: "webhurry",
      label: "LinkedIn — Webhurry Page",
      scheduleSlot: "morning",
      safetyMode: "official_api",
      reusesCarouselFrom: "instagram_webhurry",
      title: `Feature Highlight: ${whTool.name}`,
      content: output.linkedinWebhurryPost,
      hashtags: ["#Webhurry", "#FreeTools", "#PrivacyFirst", "#Productivity"],
      links: [{ label: whTool.name, url: whTool.url }, { label: "All Tools", url: "https://www.webhurry.com/tools" }],
      viralScoutNote: output.viralScoutFormat,
      contextAdapterNote: `Highlights ${whTool.name} (${whTool.category}) as an on-device privacy alternative.`,
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `${idPrefix}-wa-dev`,
      channel: "whatsapp_devengers",
      brand: "devengers",
      label: "WhatsApp Channel — Devengers",
      scheduleSlot: "morning",
      safetyMode: "one_tap_share",
      title: `Daily Jobs & Events Digest (${jobs.length} jobs, ${events.length} events)`,
      content: output.whatsappDigest,
      hashtags: [],
      links: commonLinks,
      viralScoutNote: "Short scannable digest formatted for WhatsApp bolding and quick taps.",
      contextAdapterNote: "1-Tap Copy & Open Channel — zero bot risk to your WhatsApp number.",
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `${idPrefix}-x-personal`,
      channel: "x_personal",
      brand: "devengers",
      label: "X (Twitter) — Personal Account",
      scheduleSlot: "morning",
      safetyMode: "official_api",
      reusesCarouselFrom: "instagram_devengers",
      title: "Daily Job / Internship Drop",
      content: output.xPersonalPost,
      hashtags: ["#TechJobs", "#Internships", "#Devengers"],
      links: jobs[0] ? [{ label: jobs[0].title, url: jobs[0].destinationUrl }] : [],
      viralScoutNote: "Hook-first <=280 char post built for bookmarks and reposts.",
      contextAdapterNote: "Pairs with the Devengers Instagram carousel image set.",
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `${idPrefix}-ig-dev`,
      channel: "instagram_devengers",
      brand: "devengers",
      label: "Instagram — Devengers Carousel",
      scheduleSlot: "morning",
      safetyMode: "phase_2_carousel",
      title: `Morning Carousel (${output.devengersCarouselSlides.length} slides) — Reused on LinkedIn & X`,
      content: `Save this! ${jobs.length} fresh tech openings + ${events.length} live events + a free tool from @webhurry.\n\nComment "LINK" to get direct apply links!\n\n#Devengers #TechJobs #Internships #Hackathons #EngineeringStudents #FreeTools`,
      hashtags: ["#Devengers", "#TechJobs", "#Internships", "#Hackathons"],
      links: commonLinks,
      carouselSlides: output.devengersCarouselSlides,
      viralScoutNote: "Clean carousel replaces Day 1/2/3 poster across IG, LinkedIn & X.",
      contextAdapterNote: "Ready for Canva Pro / Phase 2 automated slide rendering.",
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `${idPrefix}-ig-wh`,
      channel: "instagram_webhurry",
      brand: "webhurry",
      label: "Instagram — Webhurry Carousel",
      scheduleSlot: "morning",
      safetyMode: "phase_2_carousel",
      title: `Morning Carousel: ${whTool.name} (${output.webhurryCarouselSlides.length} slides)`,
      content: `Stop uploading private files online 🔒\n\nMeet ${whTool.name} on Webhurry — free, instant, and runs right on your device.\n\nTry it at webhurry.com/${whTool.slug}\n\n#Webhurry #FreeTools #PDFTools #AI #Privacy #Students`,
      hashtags: ["#Webhurry", "#FreeTools", "#Privacy"],
      links: [{ label: whTool.name, url: whTool.url }],
      carouselSlides: output.webhurryCarouselSlides,
      viralScoutNote: "Problem → Fix → Proof → CTA 5-slide viral format.",
      contextAdapterNote: "Reused directly on Webhurry LinkedIn Page.",
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `${idPrefix}-yt-dev`,
      channel: "youtube_devengers",
      brand: "devengers",
      label: "YouTube Shorts + IG Evening Reel",
      scheduleSlot: "evening",
      safetyMode: "phase_4_video",
      title: output.youtubeTitle,
      content: `${output.videoHook}\n\nFeatured Tool: ${whTool.name} (${whTool.url})\nLive Jobs & Events: https://www.devengers.org/jobs\n\n${output.videoCta}`,
      hashtags: ["#Shorts", "#Devengers", "#FreeTools", "#TechJobs", "#GitHub"],
      links: [{ label: whTool.name, url: whTool.url }, { label: "Devengers Jobs", url: "https://www.devengers.org/jobs" }],
      videoScript: {
        hook: output.videoHook,
        durationSeconds: 36,
        scenes: output.videoScenes,
        cta: output.videoCta,
        youtubeTitle: output.youtubeTitle,
        youtubeTags: ["devengers", "webhurry", "free tools", "tech jobs", "internships", "github repos", "ai tools"],
      },
      viralScoutNote: "Claude-style sleek motion-graphic 9:16 format with 3-second hook.",
      contextAdapterNote: "Evening cross-post: YouTube Shorts (Devengers) + Instagram Reels (Devengers).",
      status: "pending_approval",
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  return {
    id: `batch-${idPrefix}`,
    date: dateStr,
    createdAt: ts,
    engine,
    selectedJobs: jobs,
    selectedEvents: events,
    selectedDevengersFeature: devFeature,
    selectedWebhurryTool: whTool,
    selectedTrend: trend,
    trace,
    items,
  };
}
