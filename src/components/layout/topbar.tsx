"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, X, Bell, Sparkles, LogOut, Store } from "lucide-react";
import { signOutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { navFor } from "@/lib/nav";
import { Logo } from "./logo";
import { SidebarNav, BusinessChip, type BusinessSummary } from "./sidebar";
import { useAssistant } from "./assistant-dock";

export type AccountSummary = { name: string | null; email: string; initials: string };

export function Topbar({ account, business }: { account: AccountSummary; business: BusinessSummary }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const current = navFor(pathname);
  const assistant = useAssistant();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur sm:px-6">
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
          <Menu className="h-5 w-5" />
        </Button>
        <div className="lg:hidden"><Logo /></div>
        <p className="hidden text-sm font-medium text-muted lg:block">{current.label}</p>
        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="secondary" size="sm" className="hidden sm:inline-flex" onClick={() => assistant.open()}>
            <Sparkles className="h-4 w-4 text-brand" /> Ask MarketAI
          </Button>
          <NotificationsButton />
          <AccountMenu account={account} />
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-in-left flex-col bg-surface shadow-float">
            <div className="flex items-center justify-between px-5 py-4">
              <Logo onClick={() => setOpen(false)} />
              <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <SidebarNav onNavigate={() => setOpen(false)} />
            <BusinessChip business={business} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

function NotificationsButton() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Bell className="h-5 w-5" />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 z-20 mt-2 w-72 animate-fade-up rounded-xl border border-border bg-surface p-4 shadow-float">
            <p className="text-sm font-medium">No notifications</p>
            <p className="mt-1 text-sm text-muted">
              You&apos;ll be told here when MarketAI finishes work or needs your approval.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function AccountMenu({ account }: { account: AccountSummary }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative ml-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Account menu"
        className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-semibold text-brand-ink"
      >
        {account.initials}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 z-20 mt-2 w-64 animate-fade-up rounded-xl border border-border bg-surface p-1.5 shadow-float">
            <div className="px-3 py-2.5">
              <p className="truncate text-sm font-medium">{account.name ?? "Your account"}</p>
              <p className="truncate text-xs text-muted">{account.email}</p>
            </div>
            <div className="my-1 h-px bg-border" />
            <Link href="/brand" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-surface-2">
              <Store className="h-4 w-4 text-muted" /> Brand Profile
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2">
                <LogOut className="h-4 w-4 text-muted" /> Sign out
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
