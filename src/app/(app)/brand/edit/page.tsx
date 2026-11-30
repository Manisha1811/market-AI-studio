import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { can, getAppContext } from "@/lib/session";
import { getBrandPhotos } from "@/lib/brand-assets";
import { BrandEditor } from "./editor";

export const metadata: Metadata = { title: "Edit Brand Profile" };

export default async function EditBrandPage() {
  const ctx = (await getAppContext())!;
  const b = ctx.business!;
  if (!can(b.role, "editor")) redirect("/brand");
  const brand = ctx.brand!;
  const photos = await getBrandPhotos(b.id);

  return (
    <>
      <PageHeader
        title="Edit Brand Profile"
        description="Changes are used by MarketAI the next time it creates anything for you."
        crumbs={[{ label: "Home", href: "/" }, { label: "Brand Profile", href: "/brand" }, { label: "Edit" }]}
      />
      <BrandEditor
        key={b.id}
        businessId={b.id}
        canEditBusiness={can(b.role, "admin")}
        isOwner={can(b.role, "owner")}
        initial={{
          name: b.name, businessType: b.business_type, location: b.location, language: b.language,
          description: brand.description ?? "", website: b.website ?? "",
          instagram: b.instagram_url ?? "", facebook: b.facebook_url ?? "",
          targetCustomers: brand.target_customers, personality: brand.personality, goals: brand.goals,
          primaryColor: brand.primary_color, secondaryColor: brand.secondary_color,
        }}
        logo={brand.logo_asset_id ? { id: brand.logo_asset_id, url: ctx.logoUrl } : null}
        photos={photos}
      />
    </>
  );
}
