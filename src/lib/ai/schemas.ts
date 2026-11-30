import { z } from "zod";

/**
 * Shapes Claude must return (enforced with structured outputs), followed by our own
 * clamps. Numeric limits are applied after parsing so the JSON schema stays simple.
 */
export const PLATFORMS = ["instagram", "facebook", "linkedin"] as const;

export const PlanSchema = z.object({
  title: z.string().describe("Short name for this piece of work, e.g. 'Weekend brunch push'"),
  deliverable: z.enum(["campaign", "content", "advice"]).describe(
    "campaign = strategy + content around one goal; content = posts/reels without a full campaign; advice = recommendations only, no content",
  ),
  objective: z.string(),
  audience: z.string(),
  timeframe_days: z.number().int().describe("How many days the content should cover (1-31)"),
  posts: z.number().int().describe("Number of social posts to write (0-14)"),
  reels: z.number().int().describe("Number of Reel/short-video scripts (0-5)"),
  offers: z.number().int().describe("Number of offer ideas (0-3). Only if an offer would help"),
  platforms: z.array(z.enum(PLATFORMS)),
  summary_for_owner: z.string().describe("Two plain-English sentences telling the owner what you will create and why"),
});
export type Plan = z.infer<typeof PlanSchema>;

export function clampPlan(p: Plan): Plan {
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(n) ? n : lo)));
  const advice = p.deliverable === "advice";
  const platforms = p.platforms.length ? [...new Set(p.platforms)] : (["instagram"] as Plan["platforms"]);
  return {
    ...p,
    title: p.title.slice(0, 160),
    timeframe_days: clamp(p.timeframe_days, 1, 31),
    posts: advice ? 0 : clamp(p.posts, 0, 14),
    reels: advice ? 0 : clamp(p.reels, 0, 5),
    offers: clamp(p.offers, 0, 3),
    platforms,
  };
}

export const StrategySchema = z.object({
  campaign_name: z.string(),
  objective: z.string(),
  target_audience: z.string(),
  key_message: z.string(),
  tone: z.string(),
  content_pillars: z.array(z.object({ name: z.string(), description: z.string() })),
  tactics: z.array(z.string()).describe("Concrete actions for the owner, plain English"),
  what_to_watch: z.array(z.string()).describe("Signals of success to look at. Never invent numbers or forecasts"),
});
export type Strategy = z.infer<typeof StrategySchema>;

export const AdviceSchema = z.object({
  summary: z.string(),
  recommendations: z.array(z.object({
    title: z.string(),
    why: z.string(),
    steps: z.array(z.string()),
    effort: z.enum(["low", "medium", "high"]),
  })),
});
export type Advice = z.infer<typeof AdviceSchema>;

export const CONTENT_TYPES = [
  "promotional", "product", "food_photography", "room_promotion", "customer_experience",
  "offer", "festival", "educational", "brand_awareness",
] as const;

export const PostsSchema = z.object({
  posts: z.array(z.object({
    day: z.number().int().describe("Day number within the timeframe, starting at 1"),
    platform: z.enum(PLATFORMS),
    content_type: z.enum(CONTENT_TYPES),
    headline: z.string(),
    body: z.string().describe("Main text of the post"),
    caption: z.string().describe("Ready-to-paste caption formatted for the platform, line breaks allowed"),
    call_to_action: z.string(),
    hashtags: z.array(z.string()).describe("Without the # sign"),
    visual_suggestion: z.string().describe("What photo or design to use. Prefer the owner's own photos"),
    design_brief: z.object({
      format: z.enum(["square_post", "portrait_post", "story", "landscape"]),
      layout: z.string(),
      text_on_image: z.string(),
    }),
  })),
});
export type Post = z.infer<typeof PostsSchema>["posts"][number];

export const ReelsSchema = z.object({
  reels: z.array(z.object({
    day: z.number().int(),
    title: z.string(),
    duration_seconds: z.enum(["15", "30", "60"]),
    hook: z.string().describe("What happens in the first 2 seconds"),
    scenes: z.array(z.object({
      time: z.string().describe("e.g. 0-3s"),
      shot: z.string(),
      camera: z.string().describe("Camera movement: close-up, slow pan, drone, handheld..."),
      on_screen_text: z.string(),
    })),
    voiceover: z.string(),
    music_mood: z.string(),
    caption: z.string(),
    hashtags: z.array(z.string()),
  })),
});
export type Reel = z.infer<typeof ReelsSchema>["reels"][number];

export const OffersSchema = z.object({
  offers: z.array(z.object({
    name: z.string(),
    description: z.string(),
    suggested_terms: z.string().describe("Suggested conditions. Do not invent prices the owner has not given"),
    why_it_works: z.string(),
    how_to_promote: z.string(),
  })),
});
export type Offer = z.infer<typeof OffersSchema>["offers"][number];

export type CalendarEntry = {
  date: string;      // YYYY-MM-DD
  time: string;      // HH:MM, local to the business
  platform: string;
  kind: "post" | "reel";
  title: string;
  stepId: string;
  index: number;
};
export type CalendarOutput = { entries: CalendarEntry[]; timing_note: string; start_date: string };

/** Post-parse clean-up shared by all content: strip leading #, de-duplicate, cap counts. */
export function cleanHashtags(tags: string[], max = 15) {
  return [...new Set(tags.map((t) => t.trim().replace(/^#+/, "").replace(/\s+/g, "")).filter(Boolean))].slice(0, max);
}
