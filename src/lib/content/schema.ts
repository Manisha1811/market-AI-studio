import { z } from "zod";
import { CONTENT_TYPES, PLATFORMS } from "@/lib/ai/schemas";

/** Platform limits shown in the editor (caption + hashtags). */
export const PLATFORM_LIMITS = {
  instagram: { label: "Instagram", caption: 2200, hashtags: 30 },
  facebook: { label: "Facebook", caption: 5000, hashtags: 30 },
  linkedin: { label: "LinkedIn", caption: 3000, hashtags: 10 },
} as const;
export type Platform = keyof typeof PLATFORM_LIMITS;

const text = (max: number, msg = `Keep this under ${max.toLocaleString()} characters.`) => z.string().trim().max(max, msg);
const hashtag = z.string().trim().transform((t) => t.replace(/^#+/, "").replace(/\s+/g, ""))
  .pipe(z.string().min(1).max(60, "Hashtags must be under 60 characters.").regex(/^[\p{L}\p{N}_]+$/u, "Hashtags can only use letters, numbers and underscores."));

export const PostDataSchema = z.object({
  day: z.number().int().min(1).max(31),
  platform: z.enum(PLATFORMS),
  content_type: z.enum(CONTENT_TYPES),
  headline: text(200).min(1, "Add a headline."),
  body: text(3000),
  caption: text(5000).min(1, "Add a caption."),
  call_to_action: text(200),
  hashtags: z.array(hashtag).max(30, "Use 30 hashtags or fewer.").transform((h) => [...new Set(h)]),
  visual_suggestion: text(600),
  design_brief: z.object({
    format: z.enum(["square_post", "portrait_post", "story", "landscape"]),
    layout: text(600),
    text_on_image: text(200),
  }),
}).superRefine((p, ctx) => {
  const lim = PLATFORM_LIMITS[p.platform];
  const total = captionWithHashtags(p.caption, p.hashtags).length;
  if (total > lim.caption) ctx.addIssue({ code: "custom", path: ["caption"], message: `${lim.label} allows ${lim.caption.toLocaleString()} characters including hashtags (now ${total.toLocaleString()}).` });
  if (p.hashtags.length > lim.hashtags) ctx.addIssue({ code: "custom", path: ["hashtags"], message: `Use ${lim.hashtags} hashtags or fewer on ${lim.label}.` });
});
export type PostData = z.infer<typeof PostDataSchema>;

export const ReelDataSchema = z.object({
  day: z.number().int().min(1).max(31),
  title: text(200).min(1, "Add a title."),
  duration_seconds: z.enum(["15", "30", "60"]),
  hook: text(400),
  scenes: z.array(z.object({
    time: text(20),
    shot: text(400).min(1, "Describe the shot."),
    camera: text(200),
    on_screen_text: text(200),
  })).min(1, "Keep at least one scene.").max(12, "Use 12 scenes or fewer."),
  voiceover: text(2000),
  music_mood: text(300),
  caption: text(2200).min(1, "Add a caption."),
  hashtags: z.array(hashtag).max(30, "Use 30 hashtags or fewer.").transform((h) => [...new Set(h)]),
});
export type ReelData = z.infer<typeof ReelDataSchema>;

export function captionWithHashtags(caption: string, hashtags: string[]) {
  return hashtags.length ? `${caption}\n\n${hashtags.map((h) => "#" + h).join(" ")}` : caption;
}

export type ContentItem = {
  id: string; business_id: string; request_id: string | null; kind: "post" | "reel"; platform: Platform;
  content_type: string | null; day: number | null; data: PostData | ReelData; status: "draft" | "approved";
  source: "campaign" | "studio" | "duplicate"; version: number; created_at: string; updated_at: string;
};

export const itemTitle = (i: Pick<ContentItem, "kind" | "data">) =>
  i.kind === "post" ? (i.data as PostData).headline : (i.data as ReelData).title;
