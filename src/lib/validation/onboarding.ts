import { z } from "zod";
import { BUSINESS_TYPES, GOALS, LANGUAGES, PERSONALITIES } from "@/lib/options";

/** Empty string is always allowed; anything else must pass the schema. */
const optional = <T extends z.ZodType<string, string>>(s: T) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v ?? ""),
    z.union([z.literal(""), s]),
  ).transform((v) => v || "");

/** Accepts "example.com" or a full URL and returns https://… */
export function normaliseWebsite(v: string) {
  const t = v.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** Accepts "@handle", "handle" or an Instagram URL. */
export function normaliseInstagram(v: string) {
  const t = v.trim();
  if (!t) return "";
  const m = t.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]+)/i);
  const handle = m ? m[1] : t.replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? `https://instagram.com/${handle}` : t;
}

/** Accepts a page name or a Facebook URL. */
export function normaliseFacebook(v: string) {
  const t = v.trim();
  if (!t) return "";
  const m = t.match(/^(?:https?:\/\/)?(?:www\.|m\.)?facebook\.com\/(.+)$/i);
  const page = m ? m[1] : t.replace(/^@/, "");
  return /^[A-Za-z0-9.\-_/?=]{1,100}$/.test(page) ? `https://facebook.com/${page}` : t;
}

/** Same result in every browser and on the server (browsers' URL parsers are more lenient than Node's). */
export function isWebsite(v: string) {
  if (/\s/.test(v) || v.length > 300) return false;
  try {
    const u = new URL(v);
    return /^https?:$/.test(u.protocol) && /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(u.hostname);
  } catch {
    return false;
  }
}

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Choose a colour.");

export const basicsSchema = z.object({
  name: z.string().trim().min(2, "Enter your business name.").max(120, "That name is too long."),
  businessType: z.enum(BUSINESS_TYPES.map((t) => t.value) as [string, ...string[]], { error: "Choose your business type." }),
  location: z.string().trim().min(2, "Enter your city or area.").max(160, "That location is too long."),
  language: z.enum(LANGUAGES, { error: "Choose a language." }),
});

export const aboutSchema = z.object({
  description: optional(z.string().trim().max(1000, "Keep it under 1,000 characters.")),
  website: optional(
    z.string().trim().transform(normaliseWebsite).pipe(z.string().refine(isWebsite, "Enter a website like yourbusiness.com")),
  ),
  instagram: optional(
    z.string().trim().transform(normaliseInstagram)
      .pipe(z.string().regex(/^https:\/\/instagram\.com\/[A-Za-z0-9._]{1,30}$/, "Enter an Instagram handle like @yourbusiness")),
  ),
  facebook: optional(
    z.string().trim().transform(normaliseFacebook)
      .pipe(z.string().regex(/^https:\/\/facebook\.com\/.+/, "Enter a Facebook page link or name").max(300)),
  ),
});

const tag = z.string().trim().min(1).max(40);

export const audienceSchema = z.object({
  targetCustomers: z.array(tag).min(1, "Pick at least one type of customer.").max(15),
  personality: z.array(z.enum(PERSONALITIES)).min(1, "Pick at least one word that describes your brand.").max(5, "Pick up to 5."),
  goals: z.array(z.enum(GOALS)).min(1, "Pick at least one goal.").max(10),
});

export const lookSchema = z.object({ primaryColor: hex, secondaryColor: hex });

export const onboardingSchema = basicsSchema.and(aboutSchema).and(audienceSchema).and(lookSchema);
export type OnboardingInput = z.input<typeof onboardingSchema>;
export type OnboardingData = z.output<typeof onboardingSchema>;

export const STEP_SCHEMAS = [basicsSchema, aboutSchema, audienceSchema, lookSchema] as const;
