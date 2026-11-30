import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Globe, Instagram, Facebook, MapPin, Languages, Pencil, CheckCircle2 } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { can } from "@/lib/session";
import { getBrandPhotos } from "@/lib/brand-assets";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getAppContext } from "@/lib/session";
import { businessTypeLabel } from "@/lib/options";

export const metadata: Metadata = { title: "Brand Profile" };

export default async function BrandPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const ctx = (await getAppContext())!;
  const justSaved = (await searchParams).saved === "1";
  const b = ctx.business!;
  const brand = ctx.brand;

  const photos = await getBrandPhotos(b.id);
  const editable = can(b.role, "editor");

  return (
    <>
      <PageHeader
        title="Brand Profile"
        description="Everything MarketAI knows about your business. It's used automatically every time MarketAI creates something."
        crumbs={[{ label: "Home", href: "/" }, { label: "Brand Profile" }]}
        actions={editable
          ? <LinkButton href="/brand/edit"><Pencil className="h-4 w-4" /> Edit profile</LinkButton>
          : <Badge>View only</Badge>}
      />
      {justSaved && (
        <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl bg-success-soft px-4 py-3 text-sm font-medium text-success">
          <CheckCircle2 className="h-5 w-5" /> Your Brand Profile has been saved.
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardBody className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {ctx.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ctx.logoUrl} alt={`${b.name} logo`} className="h-20 w-20 rounded-2xl border border-border bg-surface object-contain p-1" />
              ) : (
                <span className="grid h-20 w-20 place-items-center rounded-2xl text-3xl font-bold text-white" style={{ background: brand?.primary_color }}>
                  {b.name[0]?.toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold">{b.name}</h2>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span>{businessTypeLabel(b.business_type)}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {b.location}</span>
                  <span className="inline-flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> {b.language}</span>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="About" />
            <CardBody className="space-y-4">
              <p className="text-sm leading-relaxed">{brand?.description || <span className="text-muted">No description added yet.</span>}</p>
              <ul className="space-y-2 text-sm">
                <LinkRow icon={<Globe className="h-4 w-4" />} href={b.website} label="Website" />
                <LinkRow icon={<Instagram className="h-4 w-4" />} href={b.instagram_url} label="Instagram" />
                <LinkRow icon={<Facebook className="h-4 w-4" />} href={b.facebook_url} label="Facebook" />
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Customers, personality & goals" />
            <CardBody className="space-y-4">
              <Tags label="Target customers" items={brand?.target_customers ?? []} tone="brand" />
              <Tags label="Brand personality" items={brand?.personality ?? []} tone="accent" />
              <Tags label="Marketing goals" items={brand?.goals ?? []} tone="info" />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Brand colours" />
            <CardBody className="flex gap-4">
              {[["Main", brand?.primary_color], ["Accent", brand?.secondary_color]].map(([k, c]) => (
                <div key={k} className="flex-1">
                  <div className="h-16 rounded-xl border border-border" style={{ background: c ?? undefined }} />
                  <p className="mt-1.5 text-xs text-muted">{k}</p>
                  <p className="font-mono text-sm">{c}</p>
                </div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Business photos" description={photos.length ? `${photos.length} saved` : undefined} />
            <CardBody>
              {photos.length ? (
                <ul className="grid grid-cols-3 gap-2">
                  {photos.map((p) => (
                    <li key={p.id} className="aspect-square overflow-hidden rounded-lg bg-surface-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.url && <img src={p.url} alt={p.fileName} className="h-full w-full object-cover" />}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No photos yet.{editable && <> <a href="/brand/edit" className="font-medium text-brand hover:underline">Add some</a></>}</p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function LinkRow({ icon, href, label }: { icon: ReactNode; href: string | null; label: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="text-muted">{icon}</span>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="truncate text-brand hover:underline">{href.replace(/^https?:\/\//, "")}</a>
      ) : (
        <span className="text-muted">{label} not added</span>
      )}
    </li>
  );
}

function Tags({ label, items, tone }: { label: string; items: string[]; tone: "brand" | "accent" | "info" }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.length ? items.map((t) => <Badge key={t} tone={tone} className="px-2.5 py-1 text-sm">{t}</Badge>) : <span className="text-sm text-muted">None selected</span>}
      </div>
    </div>
  );
}
