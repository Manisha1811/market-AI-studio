import "server-only";
import { createClient } from "@/lib/supabase/server";
import { BRAND_BUCKET } from "@/lib/supabase/env";

export type AssetView = { id: string; fileName: string; url: string | null };

/** Brand photos with short-lived signed links (the bucket is private). */
export async function getBrandPhotos(businessId: string, limit = 12): Promise<AssetView[]> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("assets").select("id, storage_path, file_name").eq("business_id", businessId).eq("kind", "photo")
    .order("created_at", { ascending: true }).limit(limit);
  if (!rows?.length) return [];
  const { data: signed } = await supabase.storage.from(BRAND_BUCKET).createSignedUrls(rows.map((r) => r.storage_path), 3600);
  return rows.map((r, i) => ({ id: r.id, fileName: r.file_name, url: signed?.[i]?.signedUrl ?? null }));
}
