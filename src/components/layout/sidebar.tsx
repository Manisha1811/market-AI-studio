"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, ChevronsUpDown, Plus, Store } from "lucide-react";
import { switchBusinessAction } from "@/lib/actions/business";
import { usePathname } from "next/navigation";
import { NAV, NAV_GROUPS, navFor } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = navFor(pathname).href;

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 pb-4 scrollbar-thin">
      {NAV_GROUPS.map((group) => (
        <div key={group.label || "main"}>
          {group.label && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{group.label}</p>
          )}
          <ul className="space-y-0.5">
            {group.hrefs.map((href) => {
              const item = NAV.find((n) => n.href === href)!;
              const Icon = item.icon;
              const isActive = active === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      isActive ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export type BusinessSummary = {
  id: string;
  name: string;
  type: string;
  logoUrl: string | null;
  all: { id: string; name: string; type: string }[];
};

export function Sidebar({ business }: { business: BusinessSummary }) {
  return (
    <div className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">
      <aside aria-label="Sidebar" className="sticky top-0 flex h-screen flex-col">
        <div className="px-6 py-5"><Logo /></div>
        <SidebarNav />
        <BusinessChip business={business} />
      </aside>
    </div>
  );
}

function BusinessAvatar({ business }: { business: { name: string; logoUrl?: string | null } }) {
  return business.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={business.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-surface object-contain" />
  ) : (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand text-sm font-bold text-brand-ink">
      {business.name[0]?.toUpperCase()}
    </span>
  );
}

/** Shows the active business; opens a menu to switch business or add a new one. */
export function BusinessChip({ business, onNavigate }: { business: BusinessSummary; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const others = business.all.filter((b) => b.id !== business.id);

  return (
    <div className="relative m-3">
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div role="menu" aria-label="Your businesses" className="absolute bottom-full left-0 right-0 z-20 mb-2 animate-fade-up rounded-xl border border-border bg-surface p-1.5 shadow-float">
            <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">Your businesses</p>
            <div className="flex items-center gap-2.5 rounded-lg bg-brand-soft/60 px-3 py-2 text-sm">
              <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 truncate font-medium">{business.name}</span>
            </div>
            {others.map((b) => (
              <button
                key={b.id}
                type="button"
                role="menuitem"
                disabled={pending}
                onClick={() => startTransition(() => switchBusinessAction(b.id))}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
              >
                <span className="w-4" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{b.name}</span>
                <span className="shrink-0 text-xs text-muted">{b.type}</span>
              </button>
            ))}
            <div className="my-1 h-px bg-border" />
            <Link href="/brand" role="menuitem" onClick={() => { setOpen(false); onNavigate?.(); }} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-surface-2">
              <Store className="h-4 w-4 text-muted" /> Brand Profile
            </Link>
            <Link href="/onboarding?new=1" role="menuitem" onClick={() => { setOpen(false); onNavigate?.(); }} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-surface-2">
              <Plus className="h-4 w-4 text-muted" /> Add another business
            </Link>
          </div>
        </>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Current business: ${business.name}. Switch business`}
        className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-2/60 p-3 text-left transition-colors hover:border-brand/50"
      >
        <BusinessAvatar business={business} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium" data-testid="business-name">{business.name}</span>
          <span className="block truncate text-xs text-muted">{pending ? "Switching…" : business.type}</span>
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-subtle" aria-hidden />
      </button>
    </div>
  );
}
