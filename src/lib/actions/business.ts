"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BRAND_BUCKET } from "@/lib/supabase/env";
import { ACTIVE_BUSINESS_COOKIE, can, getAppContext } from "@/lib/session";
import { onboardingSchema } from "@/lib/validation/onboarding";
import { fieldErrors, type FieldErrors } from "@/lib/validation/auth";

const COOKIE_OPTS = { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 365 };

export async function switchBusinessAction(businessId: string) {
  const ctx = await getAppContext();
  if (!ctx) redirect("/login");
  if (!ctx.businesses.some((b) => b.id === businessId)) return; // not a member: ignore silently
  (await cookies()).set(ACTIVE_BUSINESS_COOKIE, businessId, COOKIE_OPTS);
  revalidatePath("/", "layout");
  redirect("/");
}

export type SaveBrandResult = { ok: boolean; message?: string; errors?: FieldErrors };

export async function updateBrandProfileAction(businessId: string, input: unknown): Promise<SaveBrandResult> {
  const ctx = await getAppContext();
  if (!ctx) return { ok: false, message: "Your session has expired. Please log in again." };
  const membership = ctx.businesses.find((b) => b.id === businessId);
  if (!membership || !can(membership.role, "editor")) return { ok: false, message: "You don't have permission to edit this business." };

  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error), message: "Please fix the highlighted fields." };
  const d = parsed.data;
  const supabase = await createClient();

  if (can(membership.role, "admin")) {
    const { error } = await supabase.from("businesses").update({
      name: d.name, business_type: d.businessType, location: d.location, language: d.language,
      website: d.website || null, instagram_url: d.instagram || null, facebook_url: d.facebook || null,
    }).eq("id", businessId);
    if (error) {
      console.error("[brand] business update failed", error.code, error.message);
      return { ok: false, message: "We couldn't save your business details. Please try again." };
    }
  }
  const { error } = await supabase.from("brand_profiles").update({
    description: d.description || null, target_customers: d.targetCustomers, personality: d.personality, goals: d.goals,
    primary_color: d.primaryColor.toUpperCase(), secondary_color: d.secondaryColor.toUpperCase(),
  }).eq("business_id", businessId);
  if (error) {
    console.error("[brand] profile update failed", error.code, error.message);
    return { ok: false, message: "We couldn't save your brand profile. Please try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setLogoAction(businessId: string, assetId: string | null): Promise<{ ok: boolean; message?: string }> {
  if (!z.uuid().safeParse(businessId).success || (assetId && !z.uuid().safeParse(assetId).success)) return { ok: false, message: "Invalid request." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("brand_profiles").update({ logo_asset_id: assetId }).eq("business_id", businessId).select("business_id");
  if (error || !data?.length) return { ok: false, message: "We couldn't update your logo." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export type DeleteResult = { ok: false; message: string } | undefined;

export async function deleteBusinessAction(_: DeleteResult, fd: FormData): Promise<DeleteResult> {
  const businessId = String(fd.get("businessId") ?? "");
  const confirm = String(fd.get("confirmName") ?? "").trim();
  const ctx = await getAppContext();
  if (!ctx) redirect("/login");
  const membership = ctx.businesses.find((b) => b.id === businessId);
  if (!membership || !can(membership.role, "owner")) return { ok: false, message: "Only the owner can delete this business." };
  if (confirm !== membership.name.trim()) return { ok: false, message: "The name you typed doesn't match. Nothing was deleted." };

  const supabase = await createClient();
  // Remove stored files first (database rows cascade when the business is deleted).
  for (;;) {
    const { data: files } = await supabase.storage.from(BRAND_BUCKET).list(businessId, { limit: 100 });
    if (!files?.length) break;
    const { error } = await supabase.storage.from(BRAND_BUCKET).remove(files.map((f) => `${businessId}/${f.name}`));
    if (error) return { ok: false, message: "We couldn't remove your files, so nothing was deleted. Please try again." };
  }
  const { data, error } = await supabase.from("businesses").delete().eq("id", businessId).select("id");
  if (error || !data?.length) return { ok: false, message: "We couldn't delete the business. Please try again." };

  const jar = await cookies();
  const remaining = ctx.businesses.filter((b) => b.id !== businessId);
  if (remaining[0]) jar.set(ACTIVE_BUSINESS_COOKIE, remaining[0].id, COOKIE_OPTS);
  else jar.delete(ACTIVE_BUSINESS_COOKIE);
  revalidatePath("/", "layout");
  redirect(remaining.length ? "/?deleted=1" : "/onboarding");
}
