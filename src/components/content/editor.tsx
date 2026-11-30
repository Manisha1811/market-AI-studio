"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowLeft, Check, CheckCircle2, Copy, CopyPlus, Download, History, Loader2, Plus, RotateCcw, Sparkles, Trash2, X,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, STATUS_TONE } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import {
  deleteItemAction, duplicateItemAction, regenerateItemAction, restoreVersionAction, saveItemAction, setItemStatusAction,
} from "@/lib/actions/content";
import { CONTENT_TYPES } from "@/lib/ai/schemas";
import { PLATFORM_LIMITS, captionWithHashtags, type ContentItem, type Platform, type PostData, type ReelData } from "@/lib/content/schema";
import type { FieldErrors } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";

export type VersionView = { id: string; version: number; reason: string; created_at: string; data: PostData | ReelData };

const QUICK = ["Make it shorter", "Make it more festive", "Make it more luxurious", "Add a few emojis", "More professional tone", "Stronger call to action"];
const REASON: Record<string, string> = { edit: "Saved before you edited", regenerate: "Saved before you regenerated", restore: "Saved before you restored" };
const tagsToText = (h: string[]) => h.map((t) => "#" + t).join(" ");
const textToTags = (s: string) => s.split(/[\s,]+/).map((t) => t.replace(/^#+/, "")).filter(Boolean);

export function ContentEditor({ item, versions, canEdit, aiConfigured, fromRequest }: {
  item: ContentItem; versions: VersionView[]; canEdit: boolean; aiConfigured: boolean; fromRequest: { id: string; title: string } | null;
}) {
  const router = useRouter();
  const isPost = item.kind === "post";
  const initial = useMemo(() => ({ ...item.data, hashtagsText: tagsToText(item.data.hashtags) }), [item]);
  const [d, setD] = useState<typeof initial>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const dirty = JSON.stringify(d) !== JSON.stringify(initial);
  // A new version arrived from the server (regenerate / restore): show it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setD(initial); setErrors({}); }, [item.version]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = (k: string, v: unknown) => { setD((x) => ({ ...x, [k]: v })); setStatus(null); if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined })); };
  const payload = () => { const { hashtagsText, ...rest } = d; return { ...rest, hashtags: textToTags(hashtagsText) }; };

  const run = (label: string, fn: () => Promise<{ ok: boolean; message?: string; errors?: FieldErrors }>, success?: string, after?: () => void) => {
    setBusy(label); setStatus(null);
    start(async () => {
      const r = await fn();
      setBusy(null);
      if (r.ok) { if (success) setStatus({ tone: "success", text: success }); after?.(); router.refresh(); }
      else { setErrors(r.errors ?? {}); setStatus({ tone: "danger", text: r.message ?? "That didn't work. Please try again." }); }
    });
  };

  const save = () => run("save", () => saveItemAction(item.id, payload()), "Saved. Your changes are in the Content Studio.");
  const current = payload();
  const caption = captionWithHashtags(current.caption, current.hashtags);
  const platform: Platform = isPost ? (current as PostData).platform : "instagram";
  const lim = PLATFORM_LIMITS[platform];

  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={STATUS_TONE[item.status]} className="capitalize" data-testid="item-status">{item.status}</Badge>
          <Badge tone={isPost ? "info" : "accent"}>{isPost ? lim.label + " post" : "Reel script · not a video"}</Badge>
          <span className="text-muted">Version {item.version}</span>
          {fromRequest && <Link href={`/assistant/${fromRequest.id}`} className="text-brand hover:underline">From: {fromRequest.title}</Link>}
        </div>

        {!canEdit && <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">You have view-only access. You can copy and download this content.</p>}

        <fieldset disabled={!canEdit || pending} className="space-y-6">
          {isPost ? (
            <PostFields d={d as unknown as PostData & { hashtagsText: string }} set={set} errors={errors} />
          ) : (
            <ReelFields d={d as unknown as ReelData & { hashtagsText: string }} set={set} errors={errors} />
          )}
        </fieldset>
      </div>

      <aside className="space-y-4">
        <Card>
          <CardHeader title="Preview" description={`${caption.length.toLocaleString()} / ${lim.caption.toLocaleString()} characters · ${current.hashtags.length} hashtags`} />
          <CardBody>
            <div className="rounded-xl border border-border p-3 text-sm" data-testid="preview">
              <p className="font-semibold">{isPost ? (current as PostData).headline : (current as ReelData).title}</p>
              <p className="mt-2 whitespace-pre-line break-words">{current.caption}</p>
              <p className="mt-2 break-words text-brand">{tagsToText(current.hashtags)}</p>
            </div>
            {caption.length > lim.caption && <p className="mt-2 flex gap-1.5 text-xs text-danger"><AlertCircle className="h-4 w-4 shrink-0" /> Too long for {lim.label}.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyButton text={caption} />
              <Button size="sm" variant="secondary" onClick={() => download(item, current)}><Download className="h-3.5 w-3.5" /> Download</Button>
            </div>
          </CardBody>
        </Card>

        {canEdit && (
          <Card>
            <CardHeader title="Actions" />
            <CardBody className="space-y-2">
              {item.status === "approved" ? (
                <Button variant="secondary" className="w-full" onClick={() => run("status", () => setItemStatusAction(item.id, "draft"), "Moved back to draft.")} disabled={pending || dirty}>Move back to draft</Button>
              ) : (
                <Button className="w-full" onClick={() => run("status", () => setItemStatusAction(item.id, "approved"), "Approved.")} disabled={pending || dirty}><Check className="h-4 w-4" /> Approve</Button>
              )}
              {dirty && <p className="text-xs text-muted">Save your changes before approving.</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="sm" onClick={() => run("dup", () => duplicateItemAction(item.id), undefined)} disabled={pending}><CopyPlus className="h-3.5 w-3.5" /> Duplicate</Button>
                <DeleteButton onConfirm={() => run("del", () => deleteItemAction(item.id), undefined, () => router.push("/content"))} disabled={pending} />
              </div>
            </CardBody>
          </Card>
        )}

        {canEdit && (
          <RegenerateCard aiConfigured={aiConfigured} busy={busy === "regen"} disabled={pending} dirty={dirty}
            onRun={(ins) => run("regen", () => regenerateItemAction(item.id, ins), "Regenerated. The previous version is saved in History.")} />
        )}

        <Card>
          <CardHeader icon={<History className="h-4 w-4" />} title="History" description={versions.length ? `${versions.length} earlier version${versions.length === 1 ? "" : "s"}` : "No earlier versions yet"} />
          {versions.length > 0 && (
            <CardBody className="pt-3">
              <ol className="space-y-2" data-testid="history">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate">v{v.version}: {"headline" in v.data ? v.data.headline : v.data.title}</p>
                      <p className="text-xs text-muted">{REASON[v.reason] ?? v.reason} · {new Date(v.created_at).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</p>
                    </div>
                    {canEdit && <Button size="sm" variant="ghost" onClick={() => run("restore", () => restoreVersionAction(item.id, v.id), `Restored version ${v.version}.`)} disabled={pending}><RotateCcw className="h-3.5 w-3.5" /> Restore</Button>}
                  </li>
                ))}
              </ol>
            </CardBody>
          )}
        </Card>
      </aside>

      {canEdit && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:left-64">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div aria-live="polite" className="min-w-0 text-sm">
              {status ? (
                <span className={cn("flex items-center gap-2", status.tone === "success" ? "text-success" : "text-danger")}>
                  {status.tone === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />} {status.text}
                </span>
              ) : busy === "regen" ? <span className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> MarketAI is rewriting this…</span>
                : dirty ? <span className="text-muted">You have unsaved changes.</span> : <span className="text-muted">All changes saved.</span>}
            </div>
            <div className="flex gap-2">
              {dirty ? <Button variant="ghost" onClick={() => { setD(initial); setErrors({}); setStatus(null); }} disabled={pending}>Discard</Button>
                : <Link href="/content" className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Library</Link>}
              <Button onClick={save} disabled={!dirty || pending}>{busy === "save" ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : "Save changes"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── field groups ───────────────────────── */

type SetFn = (k: string, v: unknown) => void;
const select = "h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand focus:shadow-glow focus:outline-none";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <Card><CardHeader title={title} /><CardBody className="space-y-4">{children}</CardBody></Card>;
}

function PostFields({ d, set, errors }: { d: PostData & { hashtagsText: string }; set: SetFn; errors: FieldErrors }) {
  return (
    <>
      <Section title="Where and when">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Platform" htmlFor="platform"><select id="platform" className={select} value={d.platform} onChange={(e) => set("platform", e.target.value)}>{Object.entries(PLATFORM_LIMITS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
          <Field label="Type" htmlFor="content_type"><select id="content_type" className={select} value={d.content_type} onChange={(e) => set("content_type", e.target.value)}>{CONTENT_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}</select></Field>
          <Field label="Plan day" htmlFor="day" error={errors.day}><Input id="day" type="number" min={1} max={31} value={d.day} onChange={(e) => set("day", Math.max(1, Math.min(31, Number(e.target.value) || 1)))} /></Field>
        </div>
      </Section>
      <Section title="Post">
        <Field label="Headline" htmlFor="headline" error={errors.headline}><Input id="headline" value={d.headline} maxLength={200} onChange={(e) => set("headline", e.target.value)} aria-invalid={!!errors.headline} /></Field>
        <Field label="Main text" htmlFor="body" error={errors.body}><Textarea id="body" rows={4} value={d.body} maxLength={3000} onChange={(e) => set("body", e.target.value)} /></Field>
        <Field label="Caption" htmlFor="caption" error={errors.caption} hint="This is what you paste into the platform."><Textarea id="caption" rows={6} value={d.caption} onChange={(e) => set("caption", e.target.value)} aria-invalid={!!errors.caption} /></Field>
        <Field label="Hashtags" htmlFor="hashtags" error={errors.hashtags} hint="Separate with spaces. The # is optional."><Input id="hashtags" value={d.hashtagsText} onChange={(e) => set("hashtagsText", e.target.value)} aria-invalid={!!errors.hashtags} /></Field>
        <Field label="Call to action" htmlFor="call_to_action" error={errors.call_to_action}><Input id="call_to_action" value={d.call_to_action} maxLength={200} onChange={(e) => set("call_to_action", e.target.value)} /></Field>
      </Section>
      <Section title="Visual">
        <Field label="Suggested visual" htmlFor="visual_suggestion"><Textarea id="visual_suggestion" rows={2} value={d.visual_suggestion} maxLength={600} onChange={(e) => set("visual_suggestion", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <Field label="Format" htmlFor="format"><select id="format" className={select} value={d.design_brief.format} onChange={(e) => set("design_brief", { ...d.design_brief, format: e.target.value })}>{["square_post", "portrait_post", "story", "landscape"].map((f) => <option key={f} value={f}>{f.replace("_", " ")}</option>)}</select></Field>
          <Field label="Text on image" htmlFor="text_on_image"><Input id="text_on_image" value={d.design_brief.text_on_image} maxLength={200} onChange={(e) => set("design_brief", { ...d.design_brief, text_on_image: e.target.value })} /></Field>
        </div>
        <Field label="Layout notes" htmlFor="layout"><Textarea id="layout" rows={2} value={d.design_brief.layout} maxLength={600} onChange={(e) => set("design_brief", { ...d.design_brief, layout: e.target.value })} /></Field>
      </Section>
    </>
  );
}

function ReelFields({ d, set, errors }: { d: ReelData & { hashtagsText: string }; set: SetFn; errors: FieldErrors }) {
  const scene = (i: number, k: string, v: string) => set("scenes", d.scenes.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  return (
    <>
      <Section title="Reel">
        <div className="grid gap-4 sm:grid-cols-[1fr_140px_120px]">
          <Field label="Title" htmlFor="title" error={errors.title}><Input id="title" value={d.title} maxLength={200} onChange={(e) => set("title", e.target.value)} aria-invalid={!!errors.title} /></Field>
          <Field label="Length" htmlFor="duration"><select id="duration" className={select} value={d.duration_seconds} onChange={(e) => set("duration_seconds", e.target.value)}>{["15", "30", "60"].map((s) => <option key={s} value={s}>{s} seconds</option>)}</select></Field>
          <Field label="Plan day" htmlFor="day"><Input id="day" type="number" min={1} max={31} value={d.day} onChange={(e) => set("day", Math.max(1, Math.min(31, Number(e.target.value) || 1)))} /></Field>
        </div>
        <Field label="Hook (first 2 seconds)" htmlFor="hook"><Input id="hook" value={d.hook} maxLength={400} onChange={(e) => set("hook", e.target.value)} /></Field>
      </Section>
      <Section title="Scenes">
        {errors.scenes && <p role="alert" className="text-xs text-danger">{errors.scenes}</p>}
        <ol className="space-y-3">
          {d.scenes.map((s, i) => (
            <li key={i} className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[80px_1fr_1fr_auto]">
              <Input aria-label={`Scene ${i + 1} time`} value={s.time} maxLength={20} onChange={(e) => scene(i, "time", e.target.value)} />
              <Input aria-label={`Scene ${i + 1} shot`} value={s.shot} maxLength={400} placeholder="Shot" onChange={(e) => scene(i, "shot", e.target.value)} />
              <Input aria-label={`Scene ${i + 1} camera`} value={s.camera} maxLength={200} placeholder="Camera movement" onChange={(e) => scene(i, "camera", e.target.value)} />
              <Button variant="ghost" size="icon" aria-label={`Remove scene ${i + 1}`} disabled={d.scenes.length <= 1} onClick={() => set("scenes", d.scenes.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
              <Input className="sm:col-span-3 sm:col-start-2" aria-label={`Scene ${i + 1} on-screen text`} value={s.on_screen_text} maxLength={200} placeholder="On-screen text" onChange={(e) => scene(i, "on_screen_text", e.target.value)} />
            </li>
          ))}
        </ol>
        <Button variant="secondary" size="sm" disabled={d.scenes.length >= 12} onClick={() => set("scenes", [...d.scenes, { time: "", shot: "", camera: "", on_screen_text: "" }])}><Plus className="h-4 w-4" /> Add scene</Button>
      </Section>
      <Section title="Sound & caption">
        <Field label="Voiceover" htmlFor="voiceover"><Textarea id="voiceover" rows={3} value={d.voiceover} maxLength={2000} onChange={(e) => set("voiceover", e.target.value)} /></Field>
        <Field label="Music mood" htmlFor="music_mood" hint="Describe a mood. Only use music you have the rights to."><Input id="music_mood" value={d.music_mood} maxLength={300} onChange={(e) => set("music_mood", e.target.value)} /></Field>
        <Field label="Caption" htmlFor="caption" error={errors.caption}><Textarea id="caption" rows={4} value={d.caption} onChange={(e) => set("caption", e.target.value)} aria-invalid={!!errors.caption} /></Field>
        <Field label="Hashtags" htmlFor="hashtags" error={errors.hashtags} hint="Separate with spaces. The # is optional."><Input id="hashtags" value={d.hashtagsText} onChange={(e) => set("hashtagsText", e.target.value)} /></Field>
      </Section>
    </>
  );
}

/* ───────────────────────── small pieces ───────────────────────── */

function RegenerateCard({ aiConfigured, busy, disabled, dirty, onRun }: { aiConfigured: boolean; busy: boolean; disabled: boolean; dirty: boolean; onRun: (ins: string) => void }) {
  const [custom, setCustom] = useState("");
  const off = disabled || !aiConfigured || dirty;
  return (
    <Card>
      <CardHeader icon={<Sparkles className="h-4 w-4" />} title="Regenerate with AI" description="Rewrites only this item. The current version is kept in History." />
      <CardBody className="space-y-3 pt-3">
        {!aiConfigured && <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">The AI service isn&apos;t connected yet.</p>}
        {aiConfigured && dirty && <p className="text-xs text-muted">Save or discard your changes first.</p>}
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((q) => <button key={q} type="button" disabled={off} onClick={() => onRun(q)} className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-brand hover:bg-brand-soft/50 disabled:opacity-50">{q}</button>)}
        </div>
        <div className="flex gap-2">
          <label htmlFor="custom-ins" className="sr-only">Your own instruction</label>
          <Input id="custom-ins" value={custom} maxLength={500} onChange={(e) => setCustom(e.target.value)} placeholder="Or say what to change…" className="h-9" disabled={off} />
          <Button size="sm" className="h-9" disabled={off || custom.trim().length < 3} onClick={() => onRun(custom)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Go"}</Button>
        </div>
      </CardBody>
    </Card>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button size="sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* blocked */ } }}>
      {done ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy caption</>}
    </Button>
  );
}

function DeleteButton({ onConfirm, disabled }: { onConfirm: () => void; disabled: boolean }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <Button variant="secondary" size="sm" className="text-danger" onClick={() => setAsk(true)} disabled={disabled}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>;
  return <Button variant="danger" size="sm" onClick={onConfirm} disabled={disabled} onBlur={() => setTimeout(() => setAsk(false), 200)}>Confirm delete</Button>;
}

function download(item: ContentItem, d: PostData | ReelData) {
  const lines = "headline" in d
    ? [d.headline, "", d.body, "", "CAPTION", captionWithHashtags(d.caption, d.hashtags), "", `Call to action: ${d.call_to_action}`, `Visual: ${d.visual_suggestion}`, `Design: ${d.design_brief.format.replace("_", " ")}, ${d.design_brief.layout}`, `Text on image: ${d.design_brief.text_on_image}`]
    : [d.title, `${d.duration_seconds} seconds, vertical 9:16 (script, not a video)`, "", `Hook: ${d.hook}`, "", "SCENES", ...d.scenes.map((s, i) => `${i + 1}. [${s.time}] ${s.shot} | Camera: ${s.camera} | Text: ${s.on_screen_text}`), "", `Voiceover: ${d.voiceover}`, `Music mood: ${d.music_mood}`, "", "CAPTION", captionWithHashtags(d.caption, d.hashtags)];
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${("headline" in d ? d.headline : d.title).replace(/[^\w-]+/g, "-").slice(0, 60).toLowerCase() || item.kind}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}
