import { businessTypeLabel } from "@/lib/options";
import type { Plan, Strategy } from "./schemas";

/** Stable instructions shared by every step (kept identical between calls). */
export const SYSTEM = `You are MarketAI, the in-house marketing manager for a single hospitality business (restaurant, café, hotel, resort or similar). The owner is busy and not a marketer. You turn their one-sentence goal into ready-to-use marketing work.

How you write
- Write everything in the business's content language (given in the brand profile), in its brand personality, for its target customers.
- Plain, warm, specific language. Mention real details from the brand profile (dishes, rooms, views, location) instead of generic filler.
- Format for the platform: Instagram captions can use short lines and a few emojis; Facebook can be a little longer and conversational; LinkedIn is professional with no emoji spam.
- Hashtags: a focused mix of local, niche and broad tags; no banned or spammy tags; never the # sign in the JSON.

Honesty rules (never break these)
- Never invent facts about the business: no made-up awards, reviews, ratings, chef names, prices, opening hours, discounts or statistics. If something useful is unknown, write around it or leave a clear placeholder in square brackets, e.g. [price], for the owner to fill in.
- Never invent performance numbers, forecasts or audience data.
- Offers are suggestions for the owner to decide on, never announcements of something already agreed.
- Only suggest using photos the owner owns or has permission to use. Never suggest copying other brands' assets.
- Be culturally respectful with festivals and local customs.

Output
- Return only the JSON requested. Keep each text field focused; no meta commentary.`;

export type BrandContext = {
  business: { name: string; business_type: string; location: string; language: string; website: string | null; instagram_url: string | null };
  brand: { description: string | null; target_customers: string[]; personality: string[]; goals: string[] } | null;
  photoCount: number;
};

export function brandBlock(c: BrandContext) {
  return [
    "<brand_profile>",
    `Business name: ${c.business.name}`,
    `Type: ${businessTypeLabel(c.business.business_type)}`,
    `Location: ${c.business.location}`,
    `Content language: ${c.business.language}`,
    `Description: ${c.brand?.description || "(not provided)"}`,
    `Target customers: ${c.brand?.target_customers.join(", ") || "(not provided)"}`,
    `Brand personality: ${c.brand?.personality.join(", ") || "(not provided)"}`,
    `Marketing goals: ${c.brand?.goals.join(", ") || "(not provided)"}`,
    `Website: ${c.business.website ?? "(none)"}`,
    `Instagram: ${c.business.instagram_url ?? "(none)"}`,
    `Own photos available in their library: ${c.photoCount}`,
    "</brand_profile>",
  ].join("\n");
}

const ownerRequest = (prompt: string) => `<owner_request>\n${prompt}\n</owner_request>`;
const today = (date: string) => `Today's date: ${date}. Day 1 of the plan is tomorrow.`;

export function planPrompt(c: BrandContext, prompt: string, date: string) {
  return `${brandBlock(c)}

${ownerRequest(prompt)}

${today(date)}

Decide what to create for this request. Rules of thumb:
- "Promote X for N days" or "posts for the week": content or campaign with about one post per day for N days, plus 1-3 Reel scripts.
- A named occasion, festival, launch or "campaign": a campaign with a strategy, posts, 1-3 Reels and offer ideas if relevant.
- "Ideas", "advice", "how do I", "improve my strategy": advice only (no posts or reels).
- "Today's posts": 1-3 posts for day 1.
- A monthly strategy: campaign covering up to 30 days with at most 14 posts.
If the request is unrelated to marketing this business, choose advice and explain briefly in summary_for_owner what MarketAI can help with.`;
}

export function strategyPrompt(c: BrandContext, prompt: string, plan: Plan, date: string) {
  return `${brandBlock(c)}

${ownerRequest(prompt)}

${today(date)}

Plan agreed: ${JSON.stringify({ objective: plan.objective, audience: plan.audience, timeframe_days: plan.timeframe_days, platforms: plan.platforms })}

Write the marketing strategy for this plan: 3-4 content pillars, 4-6 concrete tactics the owner can actually do, and 3-5 things to watch to know it's working (no numbers or forecasts).`;
}

export function advicePrompt(c: BrandContext, prompt: string, date: string) {
  return `${brandBlock(c)}

${ownerRequest(prompt)}

${today(date)}

Give 4-6 simple, actionable recommendations for this business. Avoid marketing jargon. Each recommendation: what to do, why it helps this specific business, and 2-4 concrete steps.`;
}

export function postsPrompt(c: BrandContext, prompt: string, plan: Plan, strategy: Strategy | null, batch: { count: number; fromDay: number; toDay: number }, date: string) {
  return `${brandBlock(c)}

${ownerRequest(prompt)}

${today(date)}

${strategy ? `Strategy to follow:\n${JSON.stringify({ key_message: strategy.key_message, tone: strategy.tone, pillars: strategy.content_pillars.map((p) => p.name) })}\n` : ""}Platforms to use: ${plan.platforms.join(", ")}.

Write exactly ${batch.count} social posts for days ${batch.fromDay} to ${batch.toDay} of the plan (spread them across those days; use the "day" field). Vary the content types and angles. Each post needs a headline, main body, a ready-to-paste caption, a call to action, 5-12 hashtags, a visual suggestion (prefer the owner's own photos) and a short design brief.`;
}

export function reelsPrompt(c: BrandContext, prompt: string, plan: Plan, strategy: Strategy | null, count: number, date: string) {
  return `${brandBlock(c)}

${ownerRequest(prompt)}

${today(date)}

${strategy ? `Strategy to follow:\n${JSON.stringify({ key_message: strategy.key_message, tone: strategy.tone })}\n` : ""}Write exactly ${count} vertical (9:16) Reel scripts spread across the ${plan.timeframe_days}-day plan. Each needs a strong 2-second hook, 4-7 scenes with timing, shot description, camera movement and on-screen text, a short voiceover, a music mood (describe the mood; never name copyrighted songs), a caption and hashtags. These are scripts for the owner or a videographer to film; they are not finished videos.`;
}

export function offersPrompt(c: BrandContext, prompt: string, plan: Plan, count: number, date: string) {
  return `${brandBlock(c)}

${ownerRequest(prompt)}

${today(date)}

Objective: ${plan.objective}

Suggest exactly ${count} offer ideas that fit this business and goal. Use placeholders like [price] or [x]% instead of inventing numbers. Explain why each would work and how to promote it.`;
}

/** Rewrite one existing item following the owner's instruction. */
export function regeneratePrompt(c: BrandContext, kind: "post" | "reel", current: unknown, instruction: string, platform: string) {
  return `${brandBlock(c)}

<current_${kind}>
${JSON.stringify(current)}
</current_${kind}>

<owner_instruction>
${instruction}
</owner_instruction>

Rewrite this ${kind === "post" ? `${platform} post` : "Reel script"} following the owner's instruction. Keep the same day${kind === "post" ? ", platform and content type" : ""} unless the instruction asks otherwise, keep everything that already works, and follow all the honesty rules. Return exactly 1 ${kind === "post" ? "post" : "Reel"}.`;
}

/** Create posts directly from the Content Studio form. */
export function studioPrompt(c: BrandContext, input: { topic: string; platforms: string[]; contentType: string; count: number; notes: string }, date: string) {
  return `${brandBlock(c)}

<owner_request>
${input.topic}
</owner_request>
${input.notes ? `\n<extra_notes>\n${input.notes}\n</extra_notes>\n` : ""}
Today's date: ${date}.

Write exactly ${input.count} ${input.contentType.replace(/_/g, " ")} post${input.count === 1 ? "" : "s"} about the request above, for ${input.platforms.join(" and ")} (spread them across those platforms). Use day 1 for all of them. Make each one a genuinely different angle. Each post needs a headline, main body, a ready-to-paste caption formatted for its platform, a call to action, 5-12 hashtags, a visual suggestion (prefer the owner's own photos) and a short design brief.`;
}
