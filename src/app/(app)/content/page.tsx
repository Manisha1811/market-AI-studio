import type { Metadata } from "next";
import Link from "next/link";
import { Download, PenLine, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, STATUS_TONE } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { can, getAppContext } from "@/lib/session";
import { isAiConfigured } from "@/lib/ai/client";
import { queryContent, type ContentFilters } from "@/lib/content/query";
import { PLATFORM_LIMITS, itemTitle, type PostData, type ReelData } from "@/lib/content/schema";
import { StudioGenerator } from "@/components/content/generator";

export const metadata: Metadata = { title: "Content Studio" };

const FILTERS: { key: keyof ContentFilters; label: string; options: [string, string][] }[] = [
  { key: "kind", label: "Type", options: [["", "All types"], ["post", "Posts"], ["reel", "Reel scripts"]] },
  { key: "platform", label: "Platform", options: [["", "All platforms"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"]] },
  { key: "status", label: "Status", options: [["", "Any status"], ["draft", "Draft"], ["approved", "Approved"]] },
  { key: "source", label: "Source", options: [["", "Any source"], ["campaign", "From AI Assistant"], ["studio", "Created here"], ["duplicate", "Duplicates"]] },
];

export default async function ContentStudioPage({ searchParams }: { searchParams: Promise<ContentFilters & { new?: string }> }) {
  const sp = await searchParams;
  const ctx = (await getAppContext())!;
  const { items, total } = await queryContent(ctx.business!.id, sp);
  const editable = can(ctx.business!.role, "editor");
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "new") as [string, string][]).toString();
  const filtered = Boolean(sp.q || sp.kind || sp.platform || sp.status || sp.source || sp.ids);

  return (
    <>
      <PageHeader
        title="Content Studio"
        description="Every post and Reel script MarketAI has written for you. Edit, regenerate, copy or download anything."
        crumbs={[{ label: "Home", href: "/" }, { label: "Content Studio" }]}
        actions={total > 0 ? <a href={`/api/content/export${exportQs ? "?" + exportQs : ""}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2" download><Download className="h-4 w-4" /> Download CSV</a> : undefined}
      />

      {editable && <StudioGenerator aiConfigured={isAiConfigured()} defaultOpen={total === 0} />}

      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Search content</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={sp.q} placeholder="Search headlines and captions…" className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm focus:border-brand focus:shadow-glow focus:outline-none" />
        </label>
        {FILTERS.map((f) => (
          <label key={f.key} className="text-sm">
            <span className="sr-only">{f.label}</span>
            <select name={f.key} defaultValue={sp[f.key] ?? ""} className="h-10 rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand focus:outline-none">
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        ))}
        <button type="submit" className="h-10 rounded-xl bg-brand px-4 text-sm font-medium text-brand-ink hover:bg-brand/90">Apply</button>
        {filtered && <Link href="/content" className="h-10 rounded-xl px-3 text-sm leading-10 text-muted hover:text-ink">Clear</Link>}
      </form>

      <p className="mt-4 text-sm text-muted" data-testid="content-count">{total === 0 ? "" : `${total} item${total === 1 ? "" : "s"}${total > items.length ? `, showing the newest ${items.length}` : ""}`}</p>

      {items.length === 0 ? (
        <EmptyState className="mt-4" icon={<PenLine className="h-5 w-5" />}
          title={filtered ? "Nothing matches these filters" : "No content yet"}
          description={filtered ? "Try clearing a filter or searching for something else." : "Create posts above, or ask the AI Assistant for a campaign. Everything it writes appears here."} />
      ) : (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((i) => {
            const isNew = sp.new?.split(",").includes(i.id);
            const caption = (i.data as PostData | ReelData).caption;
            return (
              <li key={i.id}>
                <Link href={`/content/${i.id}`} data-testid="content-card" className={`flex h-full flex-col rounded-2xl border bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand/50 ${isNew ? "border-accent ring-2 ring-accent/30" : "border-border"}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={i.kind === "reel" ? "accent" : "info"}>{i.kind === "reel" ? "Reel script" : PLATFORM_LIMITS[i.platform].label}</Badge>
                    <Badge tone={STATUS_TONE[i.status]} className="capitalize">{i.status}</Badge>
                    {isNew && <Badge tone="accent">New</Badge>}
                  </div>
                  <p className="mt-2 line-clamp-2 font-semibold">{itemTitle(i)}</p>
                  <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{caption}</p>
                  <p className="mt-3 text-xs text-subtle">Edited {new Date(i.updated_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}{i.version > 1 ? ` · v${i.version}` : ""}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
