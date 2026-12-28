import { callGeminiJson, isGeminiConfigured } from "@/lib/agents/gemini";
import { auditCopy } from "@/lib/humanizer";
import type { ReplyPlatform, ReplyTone, ReplyTweakMode } from "@/lib/types";

const VERIFIED_RESOURCES: readonly {
  keywords: readonly string[];
  url: string;
  label: string;
}[] = [
  {
    keywords: ["job", "jobs", "hiring", "intern", "internship", "fresher", "opening", "openings", "referral", "apply"],
    url: "https://www.devengers.org/jobs",
    label: "devengers.org/jobs",
  },
  {
    keywords: ["hackathon", "hackathons", "event", "events", "meetup", "competition", "challenge", "workshop", "summit"],
    url: "https://www.devengers.org/events",
    label: "devengers.org/events",
  },
  {
    keywords: ["dsa", "leetcode", "algo", "algorithm", "coding", "cp", "interview", "prep"],
    url: "https://www.devengers.org/dsa",
    label: "devengers.org/dsa",
  },
  {
    keywords: ["pdf", "resume", "compress", "image", "convert", "json", "formatter", "qr", "tool", "tools", "free", "alternative", "regex", "diff"],
    url: "https://www.webhurry.com/tools",
    label: "webhurry.com/tools",
  },
  {
    keywords: ["dev", "community", "student", "builder", "project", "opensource", "open source"],
    url: "https://www.devengers.org",
    label: "devengers.org",
  },
];

const ALLOWLISTED_URLS = new Set<string>(VERIFIED_RESOURCES.map((entry) => entry.url.toLowerCase()));

const DEFAULT_RESOURCE_BY_PLATFORM: Record<ReplyPlatform, { url: string; label: string }> = {
  li_devengers: { url: "https://www.devengers.org/jobs", label: "devengers.org/jobs" },
  li_personal: { url: "https://www.webhurry.com/tools", label: "webhurry.com/tools" },
  x: { url: "https://www.webhurry.com/tools", label: "webhurry.com/tools" },
};

type MentionTopic = "jobs" | "events" | "dsa" | "tools" | "debug" | "general";

function hasKeyword(lowerText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(lowerText);
}

function detectTopic(text: string): MentionTopic {
  const lower = text.toLowerCase();
  if (["job", "jobs", "hiring", "intern", "internship", "fresher", "resume", "referral", "apply"].some((kw) => hasKeyword(lower, kw))) {
    return "jobs";
  }
  if (["hackathon", "hackathons", "event", "events", "meetup", "workshop", "competition"].some((kw) => hasKeyword(lower, kw))) {
    return "events";
  }
  if (["dsa", "leetcode", "algo", "algorithm", "interview", "cp"].some((kw) => hasKeyword(lower, kw))) {
    return "dsa";
  }
  if (["pdf", "compress", "image", "convert", "json", "formatter", "qr", "tool", "tools", "regex", "diff", "alternative"].some((kw) => hasKeyword(lower, kw))) {
    return "tools";
  }
  if (["bug", "error", "debug", "crash", "fix", "stuck", "failed", "deploy", "prod", "production"].some((kw) => hasKeyword(lower, kw))) {
    return "debug";
  }
  return "general";
}

/**
 * Strips common LinkedIn / X copy-paste UI chrome without losing the core post text.
 */
export function cleanPastedMention(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const noisePatterns: RegExp[] = [
    /^see translation$/i,
    /^\.{0,3}\s*more$/i,
    /^show more$/i,
    /^show less$/i,
    /^like\s*[·•|]\s*reply.*$/i,
    /^like\s*[·•|]\s*comment.*$/i,
    /^(like|comment|repost|send|share|follow|following|connect|reply|bookmark|save)$/i,
    /^\d+\s*(h|hr|hrs|d|m|min|mins|w|mo|yr|y)(\s*[·•]\s*edited)?$/i,
    /^edited$/i,
    /^\d[\d,.]*\s*(views|likes|comments|reposts|impressions|reactions)$/i,
  ];

  const cleanedLines = lines.filter((line) => !noisePatterns.some((re) => re.test(line)));
  let text = cleanedLines.join("\n").trim();

  // Strip trailing inline LinkedIn/X action bars
  text = text.replace(/\s*(like\s*[·•]\s*reply\s*[·•]?\s*[\dhmsw ]*|see translation)\s*$/i, "").trim();

  return text || raw.trim();
}

export function detectRecommendedTone(text: string): ReplyTone {
  const lower = text.toLowerCase();

  const helpfulScore = [
    text.includes("?"),
    /\b(how|help|stuck|error|issue|bug|fix|advice|tips|should i|anyone know|recommend|which one|debug|failed|why)\b/i.test(lower),
  ].filter(Boolean).length;

  const resourceScore = [
    /\b(link|tool|free|alternative|template|resource|site|website|pdf|json|resume|jobs|hiring|hackathon|event|dsa|roadmap|list)\b/i.test(lower),
  ].filter(Boolean).length;

  const wittyScore = [
    /\b(meme|pain|prod|production|friday|deploy|ghosted|salary|manager|meeting|standup|coffee|sleep|cry|lol|lmao|bruh|real|literally|never works|senior dev|junior dev|leetcode)\b/i.test(lower),
  ].filter(Boolean).length;

  if (resourceScore > 0 && helpfulScore === 0) return "resource";
  if (wittyScore > 0 && helpfulScore === 0 && resourceScore === 0) return "witty";
  if (helpfulScore > 0) return "helpful";
  if (resourceScore > 0) return "resource";
  return "witty";
}

export function selectVerifiedResource(
  text: string,
  platform: ReplyPlatform
): { url: string; label: string } {
  const lower = text.toLowerCase();
  for (const entry of VERIFIED_RESOURCES) {
    if (entry.keywords.some((kw) => hasKeyword(lower, kw))) {
      return { url: entry.url, label: entry.label };
    }
  }
  return DEFAULT_RESOURCE_BY_PLATFORM[platform];
}

function stripHashtags(text: string): string {
  return text.replace(/(^|\s)#[\w-]+/g, "").replace(/\s{2,}/g, " ").trim();
}

function stripUnverifiedUrls(text: string): string {
  return text
    .replace(/https?:\/\/[^\s),]+/gi, (match) => {
      const cleaned = match.replace(/[.,!?;:]+$/, "");
      if (ALLOWLISTED_URLS.has(cleaned.toLowerCase())) {
        return match;
      }
      return "";
    })
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .trim();
}

function limitEmojis(text: string, max = 1): string {
  const emojiRegex = /\p{Extended_Pictographic}/gu;
  let count = 0;
  return text
    .replace(emojiRegex, (match) => {
      count += 1;
      return count <= max ? match : "";
    })
    .replace(/\s{2,}/g, " ")
    .trim();
}

function enforceGuardrails(text: string, maxChars = 280): string {
  let out = stripHashtags(text);
  out = stripUnverifiedUrls(out);
  out = limitEmojis(out, 1);

  const audit = auditCopy(out);
  if (!audit.clean) {
    for (const phrase of audit.flagged) {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(`\\b${escaped}\\b`, "gi"), "").replace(/\s{2,}/g, " ").trim();
    }
  }

  out = out.replace(/\s+([,.!?;:])/g, "$1").replace(/^[,.\s]+/, "").trim();

  if (out.length > maxChars) {
    out = out.slice(0, maxChars - 1).trimEnd();
    const lastSpace = out.lastIndexOf(" ");
    if (lastSpace > maxChars * 0.6) {
      out = out.slice(0, lastSpace);
    }
    out = `${out}…`;
  }

  return out;
}

const HELPFUL_BY_TOPIC: Record<MentionTopic, readonly string[]> = {
  jobs: [
    "Skip mass-applying with the same PDF. Match your top 2 bullets to the JD and apply within the first 24 hours of a posting.",
    "For fresher and off-campus roles, a crisp project README with live metrics beats a 2-page resume every time.",
    "Track referrals separately from cold apps — even a short 3-line message asking about team fit gets way more replies.",
  ],
  events: [
    "Best hackathons reward a working end-to-end demo over slide polish. Ship the core flow first, then clean the UI.",
    "Lock your team scope in the first 2 hours and cut half the features before anyone opens a terminal.",
    "Record a quick backup demo video before judging — wifi always drops right when it's your turn.",
  ],
  dsa: [
    "Don't grind random problems. Pick 1 pattern a week, solve 5 problems on it, and redo the 2 you got stuck on.",
    "Say the brute-force approach out loud first, then look for repeated work. Most optimizations jump right out.",
    "Consistency beats marathon weekends — 45 focused minutes daily sticks way better before interviews.",
  ],
  tools: [
    "Browser-based utilities that run client-side are usually faster and safer when you're handling work docs or JSON payloads.",
    "Bookmark a single clean toolkit instead of googling random ad-heavy converter sites every time you need a quick fix.",
    "If you repeat the same formatting or conversion twice a week, pin it in your browser bar — tiny time saver that adds up.",
  ],
  debug: [
    "Start with the smallest reproducible case first and check logs before changing configs. One change per test saves hours.",
    "Isolate input vs logic vs environment before rewriting anything — once you know which layer broke, the fix is usually fast.",
    "Write down expected vs actual output in 2 lines. Half the time the missing assumption pops out right away.",
  ],
  general: [
    "Keeping the scope tight and shipping the smallest working version first usually gets better feedback than waiting for perfect.",
    "Writing down the exact constraint you're solving for makes the tradeoff obvious pretty quickly.",
    "Good reminder to keep things simple before adding extra layers — maintainability pays off fast.",
  ],
};

function buildFallbackDrafts(
  cleanText: string,
  platform: ReplyPlatform,
  resource: { url: string; label: string },
  variantSeed = 0
): { helpful: string; witty: string; resource: string } {
  const topic = detectTopic(cleanText);
  const maxLen = platform === "x" ? 240 : 320;
  const idx = Math.abs(variantSeed) % 3;

  const helpfulOptions = HELPFUL_BY_TOPIC[topic];

  const wittyOptions = [
    "Works perfectly on localhost until someone actually needs it in front of a deadline.",
    "Every quick 5-minute task somehow turns into a 3-hour side quest.",
    "Reads simple on paper, humbles you five minutes before lunch.",
  ];

  const resourceOptions = [
    `If you're actively looking for this, ${resource.label} stays updated with no login walls.`,
    `Quick free bookmark for this thread: ${resource.url}.`,
    `We keep a lightweight free list for this at ${resource.url} — reply if anything useful is missing.`,
  ];

  return {
    helpful: enforceGuardrails(helpfulOptions[idx], maxLen),
    witty: enforceGuardrails(wittyOptions[idx], maxLen),
    resource: enforceGuardrails(resourceOptions[idx], maxLen),
  };
}

function nextVariantSeed(currentDrafts?: { helpful: string; witty: string; resource: string }): number {
  if (!currentDrafts) return 0;
  // Deterministically pick the next index based on matching current draft text
  for (let i = 0; i < 3; i++) {
    const wittyMatch = [
      "Works perfectly on localhost until someone actually needs it in front of a deadline.",
      "Every quick 5-minute task somehow turns into a 3-hour side quest.",
      "Reads simple on paper, humbles you five minutes before lunch.",
    ][i];
    if (currentDrafts.witty.includes(wittyMatch)) {
      return (i + 1) % 3;
    }
  }
  const hash = currentDrafts.witty.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return (hash + 1) % 3;
}

export interface GeneratedRepliesResult {
  cleanText: string;
  recommendedTone: ReplyTone;
  resourceUrl: string;
  drafts: {
    helpful: string;
    witty: string;
    resource: string;
  };
  engine: "gemini" | "fallback";
}

export async function generateReplyDrafts(params: {
  rawText: string;
  platform: ReplyPlatform;
  authorName?: string;
  tweak?: ReplyTweakMode;
  currentDrafts?: { helpful: string; witty: string; resource: string };
  variantSeed?: number;
}): Promise<GeneratedRepliesResult> {
  const cleanText = cleanPastedMention(params.rawText);
  const recommendedTone = detectRecommendedTone(cleanText);
  const resource = selectVerifiedResource(cleanText, params.platform);
  const maxLen = params.platform === "x" ? 240 : 320;
  const resolvedSeed =
    params.variantSeed !== undefined
      ? params.variantSeed
      : params.tweak === "regen"
      ? nextVariantSeed(params.currentDrafts)
      : 0;

  let drafts = buildFallbackDrafts(cleanText, params.platform, resource, resolvedSeed);
  let engine: "gemini" | "fallback" = "fallback";

  // Try Gemini when configured and not just doing simple deterministic tweaks
  if (isGeminiConfigured() && params.tweak !== "no_link" && params.tweak !== "add_question") {
    const voiceGuide =
      params.platform === "li_devengers"
        ? "Devengers community page (warm, sharp, helpful Indian tech community voice)"
        : params.platform === "li_personal"
        ? "Kishan's personal voice (sharp Indian tech builder/senior, direct, zero fluff)"
        : "Personal X/Twitter voice (punchy, witty, concise under 220 chars)";

    const tweakNote =
      params.tweak === "shorter"
        ? "Make every reply extra short (1 crisp sentence, under 140 chars)."
        : params.tweak === "regen"
        ? "Generate fresh angles completely different from previous wording."
        : "Keep each reply 1-2 crisp sentences.";

    const prompt = `You are writing 3 human social media reply drafts.
Platform voice: ${voiceGuide}
${params.authorName ? `Original author: ${params.authorName}` : ""}
Post/mention to reply to:
"""
${cleanText.slice(0, 1200)}
"""

Verified allowlisted URL (use ONLY this URL if you include a link in the "resource" draft, never invent any other URL): ${resource.url}

Rules:
- Return strict JSON: {"helpful": "...", "witty": "...", "resource": "..."}
- Zero hashtags (#).
- Max 0-1 emoji per reply.
- Never quote the author's words back like a bot.
- Never use AI or reply-bot clichés: game-changer, unlock, supercharge, level up, delve, seamless, elevate, revolutionize, smart builders, dive in, empower, curated fresh, transform, look no further, great post, thanks for sharing, feel free to reach out, hope this helps, spot on, well said.
- Sound like a real Indian developer typing fast from their phone.
- ${tweakNote}`;

    const ai = await callGeminiJson<{
      helpful?: unknown;
      witty?: unknown;
      resource?: unknown;
    }>(prompt);

    if (
      ai &&
      typeof ai.helpful === "string" &&
      typeof ai.witty === "string" &&
      typeof ai.resource === "string"
    ) {
      drafts = {
        helpful: enforceGuardrails(ai.helpful, maxLen),
        witty: enforceGuardrails(ai.witty, maxLen),
        resource: enforceGuardrails(ai.resource, maxLen),
      };
      engine = "gemini";
    }
  }

  // Apply deterministic micro-tweaks cleanly
  if (params.tweak === "shorter") {
    const src = engine === "gemini" ? drafts : params.currentDrafts || drafts;
    drafts = {
      helpful: enforceGuardrails(shortenOneLiner(src.helpful), 150),
      witty: enforceGuardrails(shortenOneLiner(src.witty), 150),
      resource: enforceGuardrails(shortenOneLiner(src.resource), 150),
    };
  } else if (params.tweak === "no_link") {
    const src = params.currentDrafts || drafts;
    drafts = {
      helpful: enforceGuardrails(stripUrlsCleanly(src.helpful), maxLen),
      witty: enforceGuardrails(stripUrlsCleanly(src.witty), maxLen),
      resource: enforceGuardrails(buildNoLinkResource(src.resource, cleanText), maxLen),
    };
  } else if (params.tweak === "add_question") {
    const src = params.currentDrafts || drafts;
    drafts = {
      helpful: enforceGuardrails(appendQuestion(src.helpful, "What have you tried so far?"), maxLen),
      witty: enforceGuardrails(appendQuestion(src.witty, "Anyone else running into this lately?"), maxLen),
      resource: enforceGuardrails(appendQuestion(src.resource, "Want a quick walkthrough for your case?"), maxLen),
    };
  }

  return {
    cleanText,
    recommendedTone,
    resourceUrl: resource.url,
    drafts,
    engine,
  };
}

function shortenOneLiner(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length === 0) return text.trim();

  // Avoid leaving tiny 1-word fragments like "Classic."
  let candidate = sentences[0];
  if (candidate.split(/\s+/).length < 4 && sentences[1]) {
    candidate = `${candidate} ${sentences[1]}`;
  }

  return candidate.length > 140 ? `${candidate.slice(0, 137).trimEnd()}…` : candidate;
}

function stripUrlsCleanly(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\b(?:www\.)?(?:devengers\.org|webhurry\.com)(?:\/\S*)?/gi, "")
    .replace(/\s*(?:at|on|via|from|check)\s*(?=[.,!?;:]|$)/gi, "")
    .replace(/:\s*(?=[.,!?;:]|$)/g, "")
    .replace(/\s*—\s*(?=[.,!?;:]|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .trim();
}

function buildNoLinkResource(resourceDraft: string, cleanText: string): string {
  const hasUrl = /https?:\/\/|\b(?:devengers\.org|webhurry\.com)\b/i.test(resourceDraft);
  if (!hasUrl) return resourceDraft.trim();

  const topic = detectTopic(cleanText);
  const byTopic: Record<MentionTopic, string> = {
    jobs: "We keep an updated list of verified fresher and dev openings without login walls — happy to drop the link if you need it.",
    events: "We track active hackathons and builder events each week — happy to share the page if you want to browse.",
    dsa: "We have a clean topic-wise DSA practice tracker with no paywall — happy to point you to it if useful.",
    tools: "There are free client-side browser tools for this with no signup needed — let me know if you want the bookmark.",
    debug: "Happy to share a short checklist we use for isolating issues like this if that would help.",
    general: "Happy to share the bookmark we keep updated for this if anyone wants it.",
  };

  return byTopic[topic];
}

function appendQuestion(text: string, question: string): string {
  const trimmed = text.trim();
  if (trimmed.endsWith("?")) return trimmed;
  return `${trimmed} ${question}`;
}
