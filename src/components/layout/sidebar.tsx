"use client";

import Link from "next/link";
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

export type BusinessSummary = { name: string; type: string; logoUrl: string | null };

export function Sidebar({ business }: { business: BusinessSummary }) {
  return (
    <div className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">
      <aside className="sticky top-0 flex h-screen flex-col">
        <div className="px-6 py-5"><Logo /></div>
        <SidebarNav />
        <BusinessChip business={business} />
      </aside>
    </div>
  );
}

export function BusinessChip({ business, onNavigate }: { business: BusinessSummary; onNavigate?: () => void }) {
  return (
    <Link href="/brand" onClick={onNavigate} className="m-3 flex items-center gap-3 rounded-xl border border-border bg-surface-2/60 p-3 transition-colors hover:border-brand/50">
      {business.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={business.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-surface object-contain" />
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand text-sm font-bold text-brand-ink">
          {business.name[0]?.toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium" data-testid="business-name">{business.name}</span>
        <span className="block truncate text-xs text-muted">{business.type}</span>
      </span>
    </Link>
  );
}
