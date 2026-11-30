"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarHeart, ListChecks, CheckCircle2, Circle, Inbox, FileText, Megaphone,
  CalendarClock, Activity, BarChart3, ArrowRight, Sparkles,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useAssistant } from "@/components/layout/assistant-dock";
import { upcomingOccasions, type Occasion } from "@/lib/occasions";
import type { RequestRow } from "@/lib/actions/requests";
import { statusOf } from "@/lib/ai/status";

export function Recommendations() {
  const assistant = useAssistant();
  const [items, setItems] = useState<(Occasion & { daysAway: number })[] | null>(null);
  useEffect(() => setItems(upcomingOccasions(new Date())), []);

  return (
    <Card>
      <CardHeader
        icon={<CalendarHeart className="h-4 w-4" />}
        title="Today's recommendations"
        description="Upcoming occasions worth planning for now."
        action={<Badge>From calendar</Badge>}
      />
      <CardBody className="space-y-3">
        {items === null ? (
          <div className="h-24 animate-pulse rounded-xl bg-surface-2" />
        ) : items.length === 0 ? (
          <EmptyState title="No major occasions in the next 60 days" description="A great time to promote your everyday specials." />
        ) : (
          items.map((o) => (
            <div key={o.name} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-center text-accent">
                <span className="text-[10px] font-semibold uppercase leading-none">
                  {o.date.toLocaleDateString(undefined, { month: "short" })}
                </span>
                <span className="text-lg font-bold leading-none">{o.date.getDate()}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {o.name}{" "}
                  <span className="text-sm font-normal text-muted">
                    · {o.daysAway === 0 ? "today" : o.daysAway === 1 ? "tomorrow" : `in ${o.daysAway} days`}
                  </span>
                </p>
                <p className="text-sm text-muted">{o.idea}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => assistant.open(o.prompt)}>
                Plan it <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}

export function GettingStarted({ brandDone, hasRequest }: { brandDone: boolean; hasRequest: boolean }) {
  const steps = [
    { label: "Set up your Brand Profile", hint: brandDone ? "Saved. MarketAI will use it automatically" : "Tell MarketAI about your business", href: brandDone ? "/brand" : "/onboarding", done: brandDone },
    { label: "Ask MarketAI for your first campaign", hint: "Try one of the suggestions above", href: "/assistant", done: hasRequest },
    { label: "Connect Instagram & Facebook", hint: "Official publishing arrives in Phase 9", href: "/settings", done: false },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <Card>
      <CardHeader
        icon={<ListChecks className="h-4 w-4" />}
        title="Getting started"
        description={`${doneCount} of ${steps.length} done`}
      />
      <CardBody>
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} aria-label="Setup progress">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </div>
        <ul className="space-y-1">
          {steps.map((s) => (
            <li key={s.label}>
              <Link href={s.href} className="flex items-start gap-3 rounded-xl p-2 transition-colors hover:bg-surface-2">
                {s.done ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-label="Done" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-label="Not done" />
                )}
                <span>
                  <span className={`block text-sm font-medium ${s.done ? "text-muted line-through" : ""}`}>{s.label}</span>
                  <span className="block text-xs text-muted">{s.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

export function RecentActivity({ items }: { items: RequestRow[] }) {
  return (
    <Card>
      <CardHeader
        icon={<Activity className="h-4 w-4" />}
        title="Recent AI activity"
        action={items.length ? <LinkButton href="/assistant" variant="ghost" size="sm">View all</LinkButton> : undefined}
      />
      <CardBody>
        {items.length === 0 ? (
          <EmptyState icon={<Sparkles className="h-5 w-5" />} title="No activity yet" description="Your requests to MarketAI will appear here." />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={`/assistant/${r.id}`} className="truncate text-sm hover:text-brand">{r.title || r.prompt}</Link>
                <Badge tone={statusOf(r.status).tone} className="shrink-0">{statusOf(r.status).label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

/** Sections that fill up once later phases create real data. No placeholder numbers. */
export type PipelineData = {
  pending: { id: string; title: string }[];
  generated: { posts: number; reels: number; requests: { id: string; title: string }[] };
};

export function PipelineCards({ data }: { data: PipelineData }) {
  const assistant = useAssistant();
  const pendingCard = {
    title: "Pending approvals", icon: Inbox, count: data.pending.length,
    list: data.pending, empty: "Nothing waiting for you", desc: "When MarketAI creates something, you'll approve it here.",
    cta: <Button size="sm" variant="secondary" onClick={() => assistant.open("Create today's social media posts")}>Create something</Button>,
  };
  const generatedCard = {
    title: "Generated content", icon: FileText, count: data.generated.posts + data.generated.reels,
    list: data.generated.requests, summary: `${data.generated.posts} post${data.generated.posts === 1 ? "" : "s"} and ${data.generated.reels} Reel script${data.generated.reels === 1 ? "" : "s"} created`,
    empty: "No content yet", desc: "Posts, captions and Reel scripts will collect here.",
    cta: <LinkButton href="/content" size="sm" variant="secondary">Content Studio</LinkButton>,
    hrefBase: "/content/",
  };
  type CardSpec = { title: string; icon: typeof Inbox; count: number; list: { id: string; title: string }[]; summary?: string; empty: string; desc: string; cta: React.ReactNode; hrefBase?: string };
  const cards: CardSpec[] = [
    pendingCard,
    generatedCard,
    { title: "Upcoming campaigns", icon: Megaphone, count: 0, list: [] as { id: string; title: string }[], empty: "No campaigns planned", desc: "Ask for a campaign in one sentence.", cta: <Button size="sm" variant="secondary" onClick={() => assistant.open("Create a weekend discount campaign")}>Plan a campaign</Button> },
    { title: "Scheduled content", icon: CalendarClock, count: 0, list: [] as { id: string; title: string }[], empty: "Nothing scheduled", desc: "Approved content is placed on your calendar automatically.", cta: <LinkButton href="/calendar" size="sm" variant="secondary">Open calendar</LinkButton> },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.title} data-testid={`card-${c.title}`}>
            <CardHeader icon={<Icon className="h-4 w-4" />} title={c.title} action={<Badge tone={c.count ? "accent" : "neutral"}>{c.count}</Badge>} />
            <CardBody>
              {c.list.length ? (
                <div className="space-y-2">
                  {c.summary && <p className="text-sm text-muted">{c.summary}</p>}
                  <ul className="divide-y divide-border">
                    {c.list.slice(0, 4).map((r) => (
                      <li key={r.id}><Link href={`${c.hrefBase ?? "/assistant/"}${r.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand"><span className="truncate">{r.title}</span><ArrowRight className="h-4 w-4 shrink-0 text-subtle" /></Link></li>
                    ))}
                  </ul>
                </div>
              ) : (
                <EmptyState title={c.empty} description={c.desc} action={c.cta} className="py-6" />
              )}
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}

export function Performance() {
  return (
    <Card>
      <CardHeader
        icon={<BarChart3 className="h-4 w-4" />}
        title="Marketing performance"
        description="Reach, engagement and clicks from your social accounts."
      />
      <CardBody>
        <EmptyState
          title="No social accounts connected"
          description="We only show real numbers from Instagram, Facebook and LinkedIn, never estimates. Account connections arrive in Phase 9."
          action={<LinkButton href="/analytics" size="sm" variant="secondary">About analytics</LinkButton>}
        />
      </CardBody>
    </Card>
  );
}
