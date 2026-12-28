export type Brand = "devengers" | "webhurry";

export type ChannelId =
  | "linkedin_devengers"
  | "linkedin_webhurry"
  | "whatsapp_devengers"
  | "x_personal"
  | "instagram_devengers"
  | "instagram_webhurry"
  | "youtube_devengers";

export type ApprovalStatus =
  | "pending_approval"
  | "approved"
  | "published"
  | "rejected";

export type SafetyMode = "official_api" | "one_tap_share" | "phase_2_carousel" | "phase_4_video";

export interface DevengersOpportunity {
  id: string;
  title: string;
  shortDescription: string;
  category: string;
  organizer: string;
  location: string;
  jobType: string;
  experienceLevel: string;
  prizeDescription: string;
  regDeadline: string | null;
  destinationUrl: string;
  isFeatured: boolean;
  tags: string;
  source: string;
}

export interface DevengersFeature {
  slug: string;
  name: string;
  tagline: string;
  url: string;
}

export interface WebhurryTool {
  slug: string;
  name: string;
  category: string;
  description: string;
  url: string;
}

export interface TrendTopic {
  id: string;
  title: string;
  url: string;
  score: number;
  source: "hackernews" | "github_trending";
}

export interface LiveSourcesSnapshot {
  fetchedAt: string;
  jobs: DevengersOpportunity[];
  featuredEvents: DevengersOpportunity[];
  events: DevengersOpportunity[];
  devengersFeatures: DevengersFeature[];
  webhurryTools: WebhurryTool[];
  trends: TrendTopic[];
  errors: string[];
}

export interface CarouselSlide {
  slideNumber: number;
  tag?: string;
  headline: string;
  subhead?: string;
  body: string;
  metaChip?: string;
  footer?: string;
}

export interface AgentTraceStep {
  agent: "Boss" | "Manager" | "Viral Scout" | "Context Adapter" | "Post Creator";
  status: "completed" | "fallback";
  summary: string;
  timestamp: string;
}

export interface ChannelPostItem {
  id: string;
  channel: ChannelId;
  brand: Brand;
  label: string;
  scheduleSlot: "morning" | "evening";
  safetyMode: SafetyMode;
  reusesCarouselFrom?: ChannelId;
  title: string;
  content: string;
  hashtags: string[];
  links: { label: string; url: string }[];
  carouselSlides?: CarouselSlide[];
  videoScript?: {
    hook: string;
    durationSeconds: number;
    scenes: { time: string; visual: string; voiceover: string }[];
    cta: string;
    youtubeTitle: string;
    youtubeTags: string[];
  };
  viralScoutNote: string;
  contextAdapterNote: string;
  status: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DailyBatch {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  engine: "gemini" | "fallback";
  selectedJobs: DevengersOpportunity[];
  selectedEvents: DevengersOpportunity[];
  selectedDevengersFeature: DevengersFeature;
  selectedWebhurryTool: WebhurryTool;
  selectedTrend: TrendTopic;
  trace: AgentTraceStep[];
  items: ChannelPostItem[];
}
