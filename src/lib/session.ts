import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { BRAND_BUCKET } from "@/lib/supabase/env";

export const ACTIVE_BUSINESS_COOKIE = "mai_business";

export type BusinessRow = {
  id: string;
  name: string;
  business_type: string;
  location: string;
  language: string;
  website: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  created_at: string;
};

export type BrandProfileRow = {
  business_id: string;
  description: string | null;
  target_customers: string[];
  personality: string[];
  goals: string[];
  primary_color: string;
  secondary_color: string;
  logo_asset_id: string | null;
};

export type BusinessListItem = { id: string; name: string; business_type: string; role: string };

export type AppContext = {
  user: { id: string; email: string; fullName: string | null };
  businesses: BusinessListItem[];
  business: (BusinessRow & { role: string }) | null;
  brand: BrandProfileRow | null;
  logoUrl: string | null;
};

/** Everything a page needs about the signed-in user. Cached per request. */
export const getAppContext = cache(async (): Promise<AppContext | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase
      .from("business_members")
      .select("role, created_at, businesses(id, name, business_type, location, language, website, instagram_url, facebook_url, created_at)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
  ]);

  const list = (memberships ?? [])
    .map((m) => ({ role: m.role as string, ...(m.businesses as unknown as BusinessRow) }))
    .filter((b) => b.id);
  const preferred = (await cookies()).get(ACTIVE_BUSINESS_COOKIE)?.value;
  const business = list.find((b) => b.id === preferred) ?? list[0] ?? null;

  let brand: BrandProfileRow | null = null;
  let logoUrl: string | null = null;
  if (business) {
    const { data } = await supabase.from("brand_profiles").select("*").eq("business_id", business.id).maybeSingle();
    brand = data as BrandProfileRow | null;
    if (brand?.logo_asset_id) {
      const { data: asset } = await supabase.from("assets").select("storage_path").eq("id", brand.logo_asset_id).maybeSingle();
      if (asset) {
        const { data: signed } = await supabase.storage.from(BRAND_BUCKET).createSignedUrl(asset.storage_path, 60 * 60);
        logoUrl = signed?.signedUrl ?? null;
      }
    }
  }

  return {
    user: { id: user.id, email: user.email ?? "", fullName: profile?.full_name ?? null },
    businesses: list.map((b) => ({ id: b.id, name: b.name, business_type: b.business_type, role: b.role })),
    business,
    brand,
    logoUrl,
  };
});

export function initials(name: string | null, email: string) {
  const src = (name || email.split("@")[0] || "?").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

const RANK = { viewer: 0, editor: 1, admin: 2, owner: 3 } as const;
export type Role = keyof typeof RANK;
/** UI convenience only; the database enforces the same rules with RLS. */
export function can(role: string | undefined, min: Role) {
  return role !== undefined && role in RANK && RANK[role as Role] >= RANK[min];
}
