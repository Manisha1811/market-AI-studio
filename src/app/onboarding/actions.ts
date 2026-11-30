"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_BUSINESS_COOKIE } from "@/lib/session";
import { onboardingSchema } from "@/lib/validation/onboarding";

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

