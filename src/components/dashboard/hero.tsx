"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PenLine, CalendarRange, BadgePercent, Clapperboard, PartyPopper, Lightbulb } from "lucide-react";
import { PromptBox } from "@/components/layout/prompt-box";
import { greetingFor } from "@/lib/utils";

const QUICK_ACTIONS = [
  { label: "Create today's social media posts", icon: PenLine },
  { label: "Plan my weekly marketing", icon: CalendarRange },
  { label: "Promote a special offer", icon: BadgePercent },
  { label: "Create a cinematic Reel", icon: Clapperboard },
  { label: "Generate a festival campaign", icon: PartyPopper },
  { label: "Improve my marketing strategy", icon: Lightbulb },
];

export function DashboardHero() {
  const router = useRouter();
  const [greeting, setGreeting] = useState("Hello");
  useEffect(() => setGreeting(greetingFor(new Date().getHours())), []);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border bg-surface px-5 py-8 shadow-card sm:px-10 sm:py-12">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative mx-auto max-w-3xl text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-tight">
          {greeting}! What would you like to grow today?
        </h1>
        <p className="mt-3 text-muted sm:text-lg">Your AI marketing team is ready to work.</p>
        <div className="mt-7 text-left">
          <PromptBox />
        </div>
        <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Suggested actions">
          {QUICK_ACTIONS.map(({ label, icon: Icon }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => router.push(`/assistant?q=${encodeURIComponent(label)}`)}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-sm text-ink transition-colors hover:border-brand hover:bg-brand-soft/60"
              >
                <Icon className="h-4 w-4 text-brand" aria-hidden />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
