"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_BUSINESS_COOKIE } from "@/lib/session";
import { onboardingSchema } from "@/lib/validation/onboarding";
import { LOGO_TYPES, MAX_LOGO_BYTES, MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_TYPES } from "@/lib/options";

export type CreateResult = { ok: true; businessId: string } | { ok: false; message: string; step?: number };

export async function createBusinessAction(input: unknown): Promise<CreateResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const step = ["name", "businessType", "location", "language"].includes(field) ? 0
      : ["description", "website", "instagram", "facebook"].includes(field) ? 1
      : ["targetCustomers", "personality", "goals"].includes(field) ? 2 : 3;
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your answers.", step };
  }
  const d = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Your session has expired. Please log in again." };

  const { data, error } = await supabase.rpc("create_business_with_profile", {
    p_name: d.name,
    p_business_type: d.businessType,
    p_location: d.location,
    p_language: d.language,
    p_website: d.website,
    p_instagram_url: d.instagram,
    p_facebook_url: d.facebook,
    p_description: d.description,
    p_target_customers: d.targetCustomers,
    p_personality: d.personality,
    p_goals: d.goals,
    p_primary_color: d.primaryColor.toUpperCase(),
    p_secondary_color: d.secondaryColor.toUpperCase(),
  });
  if (error || !data) {
    console.error("[onboarding] create_business_with_profile failed", error?.code, error?.message);
    if (error?.message?.includes("business limit")) return { ok: false, message: "You've reached the maximum number of businesses for now." };
    return { ok: false, message: "We couldn't save your business just now. Please try again." };
  }

  (await cookies()).set(ACTIVE_BUSINESS_COOKIE, data as string, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  return { ok: true, businessId: data as string };
}

const assetSchema = z.object({
  path: z.string().min(10).max(300),
  kind: z.enum(["logo", "photo"]),
  fileName: z.string().min(1).max(255),
  mimeType: z.string(),
  size: z.number().int().positive(),
});

export async function registerAssetsAction(businessId: string, items: unknown): Promise<{ ok: boolean; message?: string }> {
  const parsed = z.array(assetSchema).max(MAX_PHOTOS + 1).safeParse(items);
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { ok: false, message: "Invalid upload details." };

  for (const a of parsed.data) {
    const types = a.kind === "logo" ? LOGO_TYPES : PHOTO_TYPES;
    const max = a.kind === "logo" ? MAX_LOGO_BYTES : MAX_PHOTO_BYTES;
    if (!a.path.startsWith(`${businessId}/`) || a.path.includes("..") || !types.includes(a.mimeType) || a.size > max) {
      return { ok: false, message: "One of the files isn't allowed." };
    }
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assets")
    .insert(parsed.data.map((a) => ({
      business_id: businessId, kind: a.kind, storage_path: a.path, file_name: a.fileName, mime_type: a.mimeType, size_bytes: a.size,
    })))
    .select("id, kind");
  if (error) {
    console.error("[onboarding] register assets failed", error.code, error.message);
    return { ok: false, message: "Your files uploaded but we couldn't record them. Please try again." };
  }
  const logo = data?.find((r) => r.kind === "logo");
  if (logo) {
    const { error: e2 } = await supabase.from("brand_profiles").update({ logo_asset_id: logo.id }).eq("business_id", businessId);
    if (e2) return { ok: false, message: "We couldn't set your logo. Please try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
