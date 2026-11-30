import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ContentItem } from "./schema";

export type ContentFilters = { q?: string; platform?: string; kind?: string; status?: string; source?: string; ids?: string };

/** Library query shared by the Content Studio page and the CSV export. RLS limits it to the user's business. */
export async function queryContent(businessId: string, f: ContentFilters, limit = 60) {
  const supabase = await createClient();
  let q = supabase.from("content_items").select("*", { count: "exact" }).eq("business_id", businessId).order("updated_at", { ascending: false }).limit(limit);
  if (f.platform && ["instagram", "facebook", "linkedin"].includes(f.platform)) q = q.eq("platform", f.platform);
  if (f.kind && ["post", "reel"].includes(f.kind)) q = q.eq("kind", f.kind);
  if (f.status && ["draft", "approved"].includes(f.status)) q = q.eq("status", f.status);
  if (f.source && ["campaign", "studio", "duplicate"].includes(f.source)) q = q.eq("source", f.source);
  if (f.ids) {
    const ids = f.ids.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 50);
    if (ids.length) q = q.in("id", ids);
  }
  if (f.q) {
    const term = f.q.slice(0, 100).replace(/[%_,()\\]/g, " ").trim();
    if (term) q = q.or(`data->>headline.ilike.%${term}%,data->>title.ilike.%${term}%,data->>caption.ilike.%${term}%`);
  }
  const { data, count } = await q;
  return { items: (data ?? []) as ContentItem[], total: count ?? 0 };
}
