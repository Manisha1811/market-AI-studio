"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle, CalendarDays, Check, CheckCircle2, Circle, Clapperboard, Copy, Lightbulb, Loader2,
  Megaphone, PenLine, PlugZap, RotateCcw, Sparkles, Tag, X,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  approveAllAction, cancelRequestAction, retryStepAction, reviewStepAction, runRequestAction,
} from "@/lib/actions/requests";
import type { Advice, CalendarOutput, Offer, Post, Reel, Strategy } from "@/lib/ai/schemas";
import { cn } from "@/lib/utils";

export type StepView = {
  id: string; position: number; kind: string; label: string; status: string;
  output: unknown; error: string | null; review_status: string; attempts: number;
};
type Req = { id: string; prompt: string; status: string; summary: string | null };
/** Latest (possibly edited) version of each post / Reel, keyed by "stepId:index". */
export type Library = Record<string, { id: string; data: unknown; status: string }>;

const ACTIVE = ["queued", "running"];

export function RunView({ request, steps, canEdit, aiConfigured, library = {} }: {
  request: Req; steps: StepView[]; canEdit: boolean; aiConfigured: boolean; library?: Library;
}) {
  const router = useRouter();
  const active = ACTIVE.includes(request.status);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // While working: refresh the view every 3s and nudge the engine every 20s.
  useEffect(() => {
    if (!active) return;
    const nudge = () => fetch(`/api/requests/${request.id}/advance`, { method: "POST" }).catch(() => {});
    nudge();
    const r = setInterval(() => router.refresh(), 3000);
    const n = setInterval(nudge, 20000);
    return () => { clearInterval(r); clearInterval(n); };
  }, [active, request.id, router]);

  const act = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      setMessage(null);
      const r = await fn();
      if (!r.ok) setMessage(r.message ?? "That didn't work. Please try again.");
      router.refresh();
    });

  const results = steps.filter((s) => s.kind !== "plan" && s.status === "completed");
  const reviewable = results.filter((s) => s.review_status !== "approved");
  const finished = steps.length > 0 && steps.every((s) => ["completed", "skipped"].includes(s.status));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        <Card>
          <CardBody className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-subtle">You asked</p>
            <p className="text-lg">“{request.prompt}”</p>
            {request.summary && (
              <p className="flex gap-2 rounded-xl bg-brand-soft/60 px-3.5 py-3 text-sm"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {request.summary}</p>
            )}
          </CardBody>
        </Card>

        {message && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{message}</p>}

        {request.status === "awaiting_engine" && (
          <Card>
            <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning"><PlugZap className="h-5 w-5" /></span>
              <div className="flex-1 text-sm">
                <p className="font-medium">Your request is saved and waiting for the AI service.</p>
                <p className="mt-1 text-muted">
                  {aiConfigured
                    ? "The AI service is connected now. Start it whenever you're ready."
                    : "MarketAI's AI service isn't connected on this server yet, so nothing has been generated. An administrator needs to add the Anthropic API key."}
                </p>
              </div>
              {canEdit && <Button onClick={() => act(() => runRequestAction(request.id))} disabled={!aiConfigured || pending}>Run now</Button>}
            </CardBody>
          </Card>
        )}

        {active && results.length === 0 && (
          <Card><CardBody className="flex items-center gap-3 text-sm text-muted" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-brand" /> MarketAI is working on this. You can leave this page; the work continues and will be here when you come back.
          </CardBody></Card>
        )}

        {canEdit && finished && reviewable.length > 0 && request.status !== "cancelled" && (
          <div className="flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent-soft/50 p-4 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm"><strong>Everything is ready for your review.</strong> Approve what you like; nothing is published or sent anywhere.</p>
            <Button onClick={() => act(() => approveAllAction(request.id))} disabled={pending}><Check className="h-4 w-4" /> Approve all</Button>
          </div>
        )}

        {results.map((s) => (
          <ResultSection key={s.id} step={s} requestId={request.id} canEdit={canEdit} steps={steps} library={library} />
        ))}
      </div>

      <aside className="space-y-4">
        <Card className="lg:sticky lg:top-24">
          <CardHeader title="Progress" description={active ? "Working through the plan…" : undefined} />
          <CardBody>
            {steps.length === 0 ? (
              <p className="text-sm text-muted">{request.status === "awaiting_engine" ? "Not started yet." : "Starting…"}</p>
            ) : (
              <ol className="space-y-3" aria-live="polite">
                {steps.map((s) => (
                  <li key={s.id} className="text-sm" data-testid={`step-${s.position}`} data-status={s.status}>
                    <div className="flex items-start gap-2.5">
                      <StepIcon status={s.status} />
                      <span className={cn("flex-1", s.status === "pending" && "text-muted", s.status === "skipped" && "text-subtle line-through")}>{s.label}</span>
                    </div>
                    {s.status === "failed" && (
                      <div className="ml-7 mt-1.5 space-y-2">
                        <p className="text-xs text-danger">{s.error}</p>
                        {canEdit && request.status !== "cancelled" && (
                          <Button size="sm" variant="secondary" onClick={() => act(() => retryStepAction(request.id, s.id))} disabled={pending}>
                            <RotateCcw className="h-3.5 w-3.5" /> Retry this step
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {canEdit && (active || request.status === "needs_attention" || request.status === "awaiting_engine") && (
              <Button variant="ghost" size="sm" className="mt-4 text-muted" onClick={() => act(() => cancelRequestAction(request.id))} disabled={pending}>
                <X className="h-3.5 w-3.5" /> Cancel request
              </Button>
            )}
            {request.status === "needs_attention" && (
              <p className="mt-3 text-xs text-muted">Everything already finished is saved. Retrying only redoes the failed step and what comes after it.</p>
            )}
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}

function StepIcon({ status }: { status: string }) {
  if (status === "completed") return <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-success" aria-label="Done" />;
  if (status === "running") return <Loader2 className="mt-0.5 h-[18px] w-[18px] shrink-0 animate-spin text-brand" aria-label="Working" />;
  if (status === "failed") return <AlertCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-danger" aria-label="Failed" />;
  if (status === "skipped") return <X className="mt-0.5 h-[18px] w-[18px] shrink-0 text-subtle" aria-label="Skipped" />;
  return <Circle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-subtle" aria-label="Waiting" />;
}

/* ───────────────────────── result sections ───────────────────────── */

const SECTION: Record<string, { title: string; icon: ReactNode }> = {
  strategy: { title: "Marketing strategy", icon: <Megaphone className="h-4 w-4" /> },
  advice: { title: "Recommendations", icon: <Lightbulb className="h-4 w-4" /> },
  posts: { title: "Social media posts", icon: <PenLine className="h-4 w-4" /> },
  reels: { title: "Reel scripts", icon: <Clapperboard className="h-4 w-4" /> },
  offers: { title: "Offer ideas", icon: <Tag className="h-4 w-4" /> },
  calendar: { title: "Content calendar", icon: <CalendarDays className="h-4 w-4" /> },
};

function ResultSection({ step, requestId, canEdit, steps, library }: { step: StepView; requestId: string; canEdit: boolean; steps: StepView[]; library: Library }) {
  const lib = (i: number) => library[`${step.id}:${i}`];
  const router = useRouter();
  const [pending, start] = useTransition();
  const meta = SECTION[step.kind];
  const review = (d: "approved" | "changes_requested" | "pending") => start(async () => { await reviewStepAction(requestId, step.id, d); router.refresh(); });
  const title = step.kind === "posts" && step.label.includes("part") ? `${meta.title} (${step.label.match(/part \d+/)?.[0]})` : meta.title;

  return (
    <section aria-label={title} data-testid={`result-${step.kind}`}>
      <Card>
        <CardHeader
          icon={meta.icon}
          title={title}
          action={
            step.review_status === "approved" ? <Badge tone="success"><Check className="h-3 w-3" /> Approved</Badge>
              : step.review_status === "changes_requested" ? <Badge tone="warning">Changes requested</Badge>
              : <Badge>Awaiting review</Badge>
          }
        />
        <CardBody>
          {step.kind === "strategy" && <StrategyBlock s={step.output as Strategy} />}
          {step.kind === "advice" && <AdviceBlock a={step.output as Advice} />}
          {step.kind === "posts" && <div className="grid gap-4 xl:grid-cols-2">{(step.output as { posts: Post[] }).posts.map((p, i) => <PostCard key={i} post={(lib(i)?.data as Post) ?? p} editId={lib(i)?.id} canEdit={canEdit} />)}</div>}
          {step.kind === "reels" && <div className="space-y-4">{(step.output as { reels: Reel[] }).reels.map((r, i) => <ReelCard key={i} reel={(lib(i)?.data as Reel) ?? r} editId={lib(i)?.id} canEdit={canEdit} />)}</div>}
          {step.kind === "offers" && <OffersBlock offers={(step.output as { offers: Offer[] }).offers} />}
          {step.kind === "calendar" && <CalendarBlock cal={step.output as CalendarOutput} steps={steps} />}

          {canEdit && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
              {step.review_status !== "approved" ? (
                <Button size="sm" onClick={() => review("approved")} disabled={pending}><Check className="h-4 w-4" /> Approve</Button>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => review("pending")} disabled={pending}>Undo approval</Button>
              )}
              {step.review_status !== "changes_requested" && (
                <Button size="sm" variant="secondary" onClick={() => review("changes_requested")} disabled={pending}>Request changes</Button>
              )}
              {step.review_status === "changes_requested" && (
                <span className="text-xs text-muted">{step.kind === "posts" || step.kind === "reels" ? "Use Edit on any item to change it yourself, or regenerate it with AI." : "Noted. You can ask the AI Assistant for a new version."}</span>
              )}
            </div>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button size="sm" variant="ghost" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked */ }
    }} aria-label={label}>
      {done ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> {label}</>}
    </Button>
  );
}

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn" };
const label = (s: string) => s.replace(/_/g, " ");

function EditLink({ id, canEdit }: { id?: string; canEdit: boolean }) {
  if (!id) return null;
  return <a href={`/content/${id}`} className="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-brand hover:bg-brand-soft"><PenLine className="h-3.5 w-3.5" /> {canEdit ? "Edit" : "Open"}</a>;
}

function PostCard({ post, editId, canEdit }: { post: Post; editId?: string; canEdit: boolean }) {
  const captionWithTags = `${post.caption}\n\n${post.hashtags.map((h) => "#" + h).join(" ")}`;
  return (
    <article className="flex flex-col rounded-xl border border-border p-4" data-testid="post-card">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="brand">Day {post.day}</Badge>
        <Badge tone="info">{PLATFORM_LABEL[post.platform] ?? post.platform}</Badge>
        <Badge className="capitalize">{label(post.content_type)}</Badge>
        <span className="ml-auto"><EditLink id={editId} canEdit={canEdit} /></span>
      </div>
      <h3 className="font-semibold">{post.headline}</h3>
      <p className="mt-1.5 whitespace-pre-line text-sm">{post.body}</p>
      <div className="mt-3 rounded-lg bg-surface-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">Caption</p>
          <CopyButton text={captionWithTags} label="Copy caption" />
        </div>
        <p className="mt-1 whitespace-pre-line text-sm">{post.caption}</p>
        <p className="mt-2 break-words text-sm text-brand">{post.hashtags.map((h) => "#" + h).join(" ")}</p>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm">
        <div><dt className="inline font-medium">Call to action: </dt><dd className="inline">{post.call_to_action}</dd></div>
        <div><dt className="inline font-medium">Visual: </dt><dd className="inline text-muted">{post.visual_suggestion}</dd></div>
        <div><dt className="inline font-medium">Design brief: </dt><dd className="inline text-muted"><span className="capitalize">{label(post.design_brief.format)}</span>. {post.design_brief.layout}{post.design_brief.text_on_image ? ` Text on image: “${post.design_brief.text_on_image}”` : ""}</dd></div>
      </dl>
    </article>
  );
}

function ReelCard({ reel, editId, canEdit }: { reel: Reel; editId?: string; canEdit: boolean }) {
  return (
    <article className="rounded-xl border border-border p-4" data-testid="reel-card">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="brand">Day {reel.day}</Badge>
        <Badge tone="info">9:16 · {reel.duration_seconds}s</Badge>
        <Badge tone="warning">Script only, not a video</Badge>
        <span className="ml-auto"><EditLink id={editId} canEdit={canEdit} /></span>
      </div>
      <h3 className="font-semibold">{reel.title}</h3>
      <p className="mt-1 text-sm"><span className="font-medium">Hook:</span> {reel.hook}</p>
      <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={`Scenes for ${reel.title}`}>
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.08em] text-subtle">
            <tr><th className="py-1.5 pr-3 font-semibold">Time</th><th className="py-1.5 pr-3 font-semibold">Shot</th><th className="py-1.5 pr-3 font-semibold">Camera</th><th className="py-1.5 font-semibold">On-screen text</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {reel.scenes.map((sc, i) => (
              <tr key={i} className="align-top"><td className="py-2 pr-3 whitespace-nowrap text-muted">{sc.time}</td><td className="py-2 pr-3">{sc.shot}</td><td className="py-2 pr-3 text-muted">{sc.camera}</td><td className="py-2">{sc.on_screen_text}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm">
        <div><dt className="inline font-medium">Voiceover: </dt><dd className="inline">{reel.voiceover}</dd></div>
        <div><dt className="inline font-medium">Music mood: </dt><dd className="inline text-muted">{reel.music_mood}</dd></div>
      </dl>
      <div className="mt-3 flex items-start justify-between gap-2 rounded-lg bg-surface-2 p-3 text-sm">
        <p className="whitespace-pre-line">{reel.caption}<br /><span className="text-brand">{reel.hashtags.map((h) => "#" + h).join(" ")}</span></p>
        <CopyButton text={`${reel.caption}\n\n${reel.hashtags.map((h) => "#" + h).join(" ")}`} label="Copy caption" />
      </div>
    </article>
  );
}

function StrategyBlock({ s }: { s: Strategy }) {
  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <Fact k="Campaign" v={s.campaign_name} />
        <Fact k="Objective" v={s.objective} />
        <Fact k="Who it's for" v={s.target_audience} />
        <Fact k="Tone" v={s.tone} />
      </div>
      <Fact k="Key message" v={s.key_message} />
      <div>
        <p className="mb-1.5 font-medium">Content pillars</p>
        <ul className="grid gap-2 sm:grid-cols-2">{s.content_pillars.map((p) => <li key={p.name} className="rounded-lg bg-surface-2 p-3"><p className="font-medium">{p.name}</p><p className="text-muted">{p.description}</p></li>)}</ul>
      </div>
      <List title="What to do" items={s.tactics} />
      <List title="How you'll know it's working" items={s.what_to_watch} />
    </div>
  );
}

function AdviceBlock({ a }: { a: Advice }) {
  return (
    <div className="space-y-4 text-sm">
      <p>{a.summary}</p>
      <ol className="space-y-3">
        {a.recommendations.map((r, i) => (
          <li key={i} className="rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{i + 1}. {r.title}</p><Badge className="capitalize">{r.effort} effort</Badge></div>
            <p className="mt-1 text-muted">{r.why}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{r.steps.map((x, j) => <li key={j}>{x}</li>)}</ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

function OffersBlock({ offers }: { offers: Offer[] }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted">Suggestions only. Fill in the [placeholders] and decide what works for your business.</p>
      {offers.map((o, i) => (
        <div key={i} className="rounded-xl border border-border p-4">
          <p className="font-semibold">{o.name}</p>
          <p className="mt-1">{o.description}</p>
          <dl className="mt-2 space-y-1">
            <div><dt className="inline font-medium">Suggested terms: </dt><dd className="inline text-muted">{o.suggested_terms}</dd></div>
            <div><dt className="inline font-medium">Why it works: </dt><dd className="inline text-muted">{o.why_it_works}</dd></div>
            <div><dt className="inline font-medium">How to promote: </dt><dd className="inline text-muted">{o.how_to_promote}</dd></div>
          </dl>
        </div>
      ))}
    </div>
  );
}

function CalendarBlock({ cal, steps }: { cal: CalendarOutput; steps: StepView[] }) {
  const byDate = new Map<string, CalendarOutput["entries"]>();
  for (const e of cal.entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const live = new Set(steps.filter((s) => s.status === "completed").map((s) => s.id));
  return (
    <div className="space-y-3 text-sm">
      <p className="flex gap-2 rounded-lg bg-info-soft px-3 py-2 text-xs text-info"><AlertCircle className="h-4 w-4 shrink-0" /> {cal.timing_note}</p>
      <ol className="divide-y divide-border rounded-xl border border-border">
        {[...byDate.entries()].map(([date, entries]) => (
          <li key={date} className="flex flex-col gap-2 p-3 sm:flex-row">
            <p className="w-32 shrink-0 font-medium">{fmt(date)}</p>
            <ul className="flex-1 space-y-1.5">
              {entries.filter((e) => live.has(e.stepId)).map((e, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className="w-12 text-muted">{e.time}</span>
                  <Badge tone={e.kind === "reel" ? "accent" : "info"}>{e.kind === "reel" ? "Reel" : PLATFORM_LABEL[e.platform] ?? e.platform}</Badge>
                  <span className="min-w-0 flex-1">{e.title}</span>
                  <Badge>Draft</Badge>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted">All items are drafts. The full calendar with drag-and-drop and publishing arrives in Phases 7 and 9.</p>
    </div>
  );
}

const Fact = ({ k, v }: { k: string; v: string }) => (
  <div><p className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">{k}</p><p className="mt-0.5">{v}</p></div>
);
const List = ({ title, items }: { title: string; items: string[] }) => (
  <div><p className="mb-1.5 font-medium">{title}</p><ul className="list-disc space-y-1 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
);
