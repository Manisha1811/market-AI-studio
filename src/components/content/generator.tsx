"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2, PlugZap, Sparkles } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { studioGenerateAction } from "@/lib/actions/content";
import { CONTENT_TYPES } from "@/lib/ai/schemas";
import { PLATFORM_LIMITS } from "@/lib/content/schema";
import type { FieldErrors } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";

const TYPE_LABEL: Record<string, string> = {
  promotional: "Promotional", product: "Product / dish", food_photography: "Food photo caption", room_promotion: "Room promotion",
  customer_experience: "Customer experience", offer: "Offer / discount", festival: "Festival", educational: "Educational", brand_awareness: "Brand awareness",
};

export function StudioGenerator({ aiConfigured, defaultOpen }: { aiConfigured: boolean; defaultOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [topic, setTopic] = useState("");
  const [platforms, setPlatforms] = useState<string[]>(["instagram"]);
  const [contentType, setContentType] = useState<string>("promotional");
  const [count, setCount] = useState(3);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = (p: string) => setPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  function submit() {
    setMessage(null);
    start(async () => {
      const r = await studioGenerateAction({ topic, platforms, contentType, count, notes });
      if (r.ok) {
        setTopic(""); setNotes(""); setErrors({});
        router.push(`/content?new=${r.ids.join(",")}`);
        router.refresh();
      } else {
        setErrors(r.errors ?? {});
        setMessage(r.message);
      }
    });
  }

  return (
    <Card>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-4 text-left">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><Sparkles className="h-5 w-5" /></span>
        <span className="flex-1"><span className="block font-semibold">Create new content</span><span className="block text-sm text-muted">Posts for a dish, room, offer or occasion, without a full campaign.</span></span>
        <ChevronDown className={cn("h-5 w-5 text-subtle transition", open && "rotate-180")} />
      </button>
      {open && (
        <CardBody className="space-y-5 border-t border-border">
          {!aiConfigured && (
            <p className="flex gap-2 rounded-xl bg-warning-soft px-3.5 py-3 text-sm text-warning" role="status"><PlugZap className="h-4 w-4 shrink-0" /> MarketAI&apos;s AI service isn&apos;t connected yet, so new content can&apos;t be generated. You can still edit, copy and download existing content.</p>
          )}
          <Field label="What should the posts be about?" htmlFor="topic" error={errors.topic}>
            <Input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. our new mango cheesecake, available this weekend" aria-invalid={!!errors.topic} maxLength={500} />
          </Field>
          <div className="grid gap-5 md:grid-cols-3">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Platforms</legend>
              <div className="flex flex-wrap gap-2">
                {Object.entries(PLATFORM_LIMITS).map(([k, v]) => (
                  <button key={k} type="button" aria-pressed={platforms.includes(k)} onClick={() => toggle(k)}
                    className={cn("rounded-full border px-3.5 py-1.5 text-sm", platforms.includes(k) ? "border-brand bg-brand text-brand-ink" : "border-border bg-surface hover:border-brand/50")}>{v.label}</button>
                ))}
              </div>
              {errors.platforms && <p role="alert" className="mt-1.5 text-xs text-danger">{errors.platforms}</p>}
            </fieldset>
            <Field label="Type of post" htmlFor="ctype">
              <select id="ctype" value={contentType} onChange={(e) => setContentType(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand focus:outline-none">
                {CONTENT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t] ?? t}</option>)}
              </select>
            </Field>
            <Field label="How many posts?" htmlFor="count">
              <select id="count" value={count} onChange={(e) => setCount(Number(e.target.value))} className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand focus:outline-none">
                {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Anything else? (optional)" htmlFor="notes" error={errors.notes} hint="Tone, price to mention, dates, what to avoid…">
            <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} />
          </Field>
          {message && <p role="alert" className="text-sm text-danger">{message}</p>}
          <div className="flex items-center gap-3">
            <Button onClick={submit} disabled={pending || !aiConfigured} aria-busy={pending}>
              {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Writing your posts…</> : <><Sparkles className="h-4 w-4" /> Create posts</>}
            </Button>
            {pending && <span className="text-sm text-muted" role="status">This usually takes under a minute.</span>}
          </div>
        </CardBody>
      )}
    </Card>
  );
}
