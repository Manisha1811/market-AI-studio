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

export function Sidebar() {
  return (
    <div className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">
      <aside className="sticky top-0 flex h-screen flex-col">
        <div className="px-6 py-5"><Logo /></div>
        <SidebarNav />
        <BusinessChip />
      </aside>
    </div>
  );
}

function BusinessChip() {
  return (
    <div className="m-3 rounded-xl border border-border bg-surface-2/60 p-3">
      <p className="text-xs text-muted">Business</p>
      <p className="mt-0.5 truncate text-sm font-medium">Not set up yet</p>
      <Link href="/brand" className="mt-1 inline-block text-xs font-medium text-brand hover:underline">
        Set up your Brand Profile
      </Link>
    </div>
  );
}
