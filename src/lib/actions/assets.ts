"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BRAND_BUCKET } from "@/lib/supabase/env";
import { LOGO_TYPES, MAX_LOGO_BYTES, MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_TYPES } from "@/lib/options";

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

/** Remove a file from storage and the media library. Clears the logo if it was the logo. */
export async function deleteAssetAction(assetId: string): Promise<{ ok: boolean; message?: string }> {
  if (!z.uuid().safeParse(assetId).success) return { ok: false, message: "Invalid file." };
  const supabase = await createClient();
  const { data: asset } = await supabase.from("assets").select("id, business_id, storage_path").eq("id", assetId).maybeSingle();
  if (!asset) return { ok: false, message: "That file no longer exists." };

  // Delete the database row first (RLS checks editor rights), then the stored file.
  const { data: deleted, error } = await supabase.from("assets").delete().eq("id", assetId).select("id");
  if (error || !deleted?.length) return { ok: false, message: "You don't have permission to remove this file." };
  const { error: e2 } = await supabase.storage.from(BRAND_BUCKET).remove([asset.storage_path]);
  if (e2) console.error("[assets] storage remove failed", asset.storage_path, e2.message);
  revalidatePath("/", "layout");
  return { ok: true };
}
