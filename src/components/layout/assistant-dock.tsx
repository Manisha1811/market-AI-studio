"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NAV, navFor } from "@/lib/nav";
import { PromptBox } from "./prompt-box";
import { cn } from "@/lib/utils";

type Ctx = { open: (prefill?: string) => void; close: () => void };
const AssistantContext = createContext<Ctx | null>(null);

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used inside <AssistantProvider>");
  return ctx;
}

/** Universal assistant, reachable from every page via the floating button or "Ask MarketAI". */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const pathname = usePathname();
  const page = navFor(pathname);
  const onAssistantPage = pathname.startsWith("/assistant");
  // Pages with a sticky action bar at the bottom: lift the button above it so it never covers Save.
  const hasBottomBar = pathname === "/brand/edit" || /^\/content\/[0-9a-f-]{36}$/.test(pathname);

  const open = useCallback((prefill?: string) => {
    if (prefill) setDraft(prefill);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const suggestions = page.suggestions.length ? page.suggestions : NAV[0].suggestions;

  return (
    <AssistantContext.Provider value={{ open, close }}>
      {children}

      {!onAssistantPage && !isOpen && (
        <Button
          onClick={() => open()}
          className={cn("fixed right-5 z-40 h-14 rounded-full px-5 shadow-float", hasBottomBar ? "bottom-24" : "bottom-5")}
          aria-label="Ask MarketAI"
        >
          <Sparkles className="h-5 w-5" />
          <span className="hidden sm:inline">Ask MarketAI</span>
        </Button>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="assistant-title">
          <div className="absolute inset-0 bg-ink/30" onClick={close} />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-md animate-slide-in flex-col bg-surface shadow-float">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="assistant-title" className="font-semibold leading-tight">MarketAI Assistant</h2>
                  <p className="text-xs text-muted">Your personal AI marketing manager</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" aria-label="Close assistant" onClick={close}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="rounded-xl bg-surface-2 p-4 text-sm">
                <p className="font-medium">You&apos;re on {page.label}.</p>
                <p className="mt-1 text-muted">{page.blurb}</p>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Try asking</p>
                <div className="flex flex-col gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDraft(s)}
                      className="rounded-xl border border-border px-3.5 py-2.5 text-left text-sm transition-colors hover:border-brand hover:bg-brand-soft/50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-border p-4">
              <PromptBox size="md" value={draft} onChange={setDraft} onSubmitted={close} autoFocus />
            </div>
          </div>
        </div>
      )}
    </AssistantContext.Provider>
  );
}
