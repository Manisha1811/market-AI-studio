"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, Plus, RotateCcw, Upload, X, AlertCircle, CheckCircle2, Pencil,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";
import { BRAND_BUCKET } from "@/lib/supabase/env";
import {
  BUSINESS_TYPES, COLOUR_PRESETS, GOALS, LANGUAGES, LOGO_TYPES, MAX_LOGO_BYTES, MAX_PHOTO_BYTES, MAX_PHOTOS,
  PERSONALITIES, PHOTO_TYPES, TARGET_CUSTOMERS, businessTypeLabel,
} from "@/lib/options";
import { STEP_SCHEMAS } from "@/lib/validation/onboarding";
import { fieldErrors, type FieldErrors } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";
import { createBusinessAction, registerAssetsAction } from "./actions";

type Data = {
  name: string; businessType: string; location: string; language: string;
  description: string; website: string; instagram: string; facebook: string;
  targetCustomers: string[]; personality: string[]; goals: string[];
  primaryColor: string; secondaryColor: string;
};

const EMPTY: Data = {
  name: "", businessType: "", location: "", language: "English",
  description: "", website: "", instagram: "", facebook: "",
  targetCustomers: [], personality: [], goals: [],
  primaryColor: COLOUR_PRESETS[0].primary, secondaryColor: COLOUR_PRESETS[0].secondary,
};

const STEPS = [
  { title: "Your business", subtitle: "The basics MarketAI needs to get started." },
  { title: "About you", subtitle: "All optional, but it helps MarketAI sound like you." },
  { title: "Your customers", subtitle: "Tap everything that fits. You can change this later." },
  { title: "Look & feel", subtitle: "Your colours, logo and photos make every design on-brand." },
  { title: "All set?", subtitle: "Check everything once. MarketAI will remember it from now on." },
];

type Upload = { id: string; file: File; kind: "logo" | "photo"; status: "pending" | "uploading" | "done" | "failed"; path?: string; error?: string };

export function OnboardingWizard({ userId, firstName }: { userId: string; firstName: string | null }) {
  const router = useRouter();
  const draftKey = `marketai.onboarding.${userId}`;
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Data>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"editing" | "saving" | "uploading" | "upload-issues">("editing");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const restored = useRef(false);

  // Restore and auto-save the draft (files can't be stored, so they're re-selected if the page reloads).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const saved = JSON.parse(raw);
        setData({ ...EMPTY, ...saved.data });
        if (typeof saved.step === "number") setStep(Math.min(Math.max(saved.step, 0), 4));
      }
    } catch { /* ignore broken drafts */ }
    restored.current = true;
  }, [draftKey]);
  useEffect(() => {
    if (!restored.current || businessId) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ data, step })); } catch { /* storage unavailable */ }
  }, [data, step, draftKey, businessId]);

  useEffect(() => { headingRef.current?.focus(); }, [step]);

  const set = <K extends keyof Data>(k: K, v: Data[K]) => {
    setData((d) => ({ ...d, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function validate(i: number) {
    if (i > 3) return true;
    const r = STEP_SCHEMAS[i].safeParse(data);
    if (!r.success) { setErrors(fieldErrors(r.error)); return false; }
    setErrors({});
    return true;
  }

  function next() { if (validate(step)) setStep((s) => Math.min(s + 1, 4)); }
  function back() { setErrors({}); setStep((s) => Math.max(s - 1, 0)); }
  function goTo(i: number) {
    for (let j = 0; j < i; j++) if (!validate(j)) { setStep(j); return; }
    setStep(i);
  }

  function pickLogo(f: File | undefined) {
    setFileError(null);
    if (!f) return;
    if (!LOGO_TYPES.includes(f.type)) return setFileError("Logos must be PNG, JPG or WebP.");
    if (f.size > MAX_LOGO_BYTES) return setFileError("Logos must be 2 MB or smaller.");
    setLogo(f);
  }
  function pickPhotos(list: FileList | null) {
    setFileError(null);
    if (!list) return;
    const ok: File[] = [];
    for (const f of Array.from(list)) {
      if (!PHOTO_TYPES.includes(f.type)) { setFileError(`“${f.name}” isn't a PNG, JPG or WebP image.`); continue; }
      if (f.size > MAX_PHOTO_BYTES) { setFileError(`“${f.name}” is larger than 8 MB.`); continue; }
      ok.push(f);
    }
    setPhotos((p) => {
      const merged = [...p, ...ok];
      if (merged.length > MAX_PHOTOS) setFileError(`You can add up to ${MAX_PHOTOS} photos now, and more later in the Media Library.`);
      return merged.slice(0, MAX_PHOTOS);
    });
  }

  async function uploadAll(bid: string, items: Upload[]) {
    setPhase("uploading");
    const supabase = createClient();
    const results = [...items];
    for (let i = 0; i < results.length; i++) {
      const u = results[i];
      if (u.status === "done") continue;
      results[i] = { ...u, status: "uploading", error: undefined };
      setUploads([...results]);
      const ext = u.file.type === "image/png" ? "png" : u.file.type === "image/webp" ? "webp" : "jpg";
      const path = `${bid}/${u.kind}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(BRAND_BUCKET).upload(path, u.file, { contentType: u.file.type, upsert: false });
      results[i] = error
        ? { ...u, status: "failed", error: "Upload failed. Check your connection and retry." }
        : { ...u, status: "done", path };
      setUploads([...results]);
    }

    const fresh = results.filter((u, i) => u.status === "done" && items[i].status !== "done");
    if (fresh.length) {
      const r = await registerAssetsAction(bid, fresh.map((u) => ({ path: u.path!, kind: u.kind, fileName: u.file.name.slice(0, 255), mimeType: u.file.type, size: u.file.size })));
      if (!r.ok) {
        // Mark them failed so the user can retry; nothing already saved is lost.
        const failedIds = new Set(fresh.map((u) => u.id));
        const marked = results.map((u) => (failedIds.has(u.id) ? { ...u, status: "failed" as const, error: r.message } : u));
        setUploads(marked);
        setPhase("upload-issues");
        return;
      }
    }
    if (results.some((u) => u.status === "failed")) { setPhase("upload-issues"); return; }
    finish();
  }

  function finish() {
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
    router.replace("/?welcome=1");
    router.refresh();
  }

  async function submit() {
    for (let i = 0; i < 4; i++) if (!validate(i)) { setStep(i); return; }
    setSaveError(null);
    setPhase("saving");
    let bid = businessId;
    if (!bid) {
      const r = await createBusinessAction(data);
      if (!r.ok) {
        setSaveError(r.message);
        setPhase("editing");
        if (r.step !== undefined) { setStep(r.step); validate(r.step); }
        return;
      }
      bid = r.businessId;
      setBusinessId(bid);
    }
    const items: Upload[] = [
      ...(logo ? [{ id: "logo", file: logo, kind: "logo" as const, status: "pending" as const }] : []),
      ...photos.map((f, i) => ({ id: `photo-${i}`, file: f, kind: "photo" as const, status: "pending" as const })),
    ];
    if (!items.length) return finish();
    setUploads(items);
    await uploadAll(bid, items);
  }

  const busy = phase === "saving" || phase === "uploading";

  if (phase === "uploading" || phase === "upload-issues") {
    const done = uploads.filter((u) => u.status === "done").length;
    return (
      <Shell step={4}>
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-semibold sm:text-3xl">
              {phase === "uploading" ? "Saving your logo and photos…" : "A few files didn't upload"}
            </h1>
            <p className="mt-2 text-muted">
              {phase === "uploading"
                ? `Your business profile is saved. Uploading ${done} of ${uploads.length}.`
                : "Your business profile is saved. You can retry the files below, or continue and add them later."}
            </p>
          </div>
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface" aria-live="polite">
            {uploads.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                {u.status === "done" ? <CheckCircle2 className="h-5 w-5 text-success" aria-label="Uploaded" />
                  : u.status === "failed" ? <AlertCircle className="h-5 w-5 text-danger" aria-label="Failed" />
                  : u.status === "uploading" ? <Loader2 className="h-5 w-5 animate-spin text-brand" aria-label="Uploading" />
                  : <Upload className="h-5 w-5 text-subtle" aria-label="Waiting" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{u.kind === "logo" ? "Logo: " : ""}{u.file.name}</span>
                  {u.error && <span className="block text-xs text-danger">{u.error}</span>}
                </span>
              </li>
            ))}
          </ul>
          {phase === "upload-issues" && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => uploadAll(businessId!, uploads)}><RotateCcw className="h-4 w-4" /> Retry failed files</Button>
              <Button variant="secondary" onClick={finish}>Continue without them</Button>
            </div>
          )}
        </div>
      </Shell>
    );
  }

  return (
    <Shell step={step} onStepClick={busy ? undefined : goTo}>
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium text-brand">Step {step + 1} of {STEPS.length}</p>
          <h1 ref={headingRef} tabIndex={-1} className="mt-1 font-display text-2xl font-semibold outline-none sm:text-3xl">
            {step === 0 && firstName ? `Welcome, ${firstName}! ` : ""}{STEPS[step].title}
          </h1>
          <p className="mt-1.5 text-muted">{STEPS[step].subtitle}</p>
        </div>

        {saveError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-danger-soft px-3.5 py-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {saveError}
          </div>
        )}

        {step === 0 && (
          <div className="space-y-5">
            <Field label="Business name" htmlFor="name" error={errors.name}>
              <Input id="name" value={data.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. The Saffron Table" aria-invalid={!!errors.name} autoComplete="organization" />
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">What kind of business is it?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-invalid={!!errors.businessType}>
                {BUSINESS_TYPES.map((t) => (
                  <button
                    key={t.value} type="button" role="radio" aria-checked={data.businessType === t.value}
                    onClick={() => set("businessType", t.value)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors",
                      data.businessType === t.value ? "border-brand bg-brand-soft text-brand" : "border-border bg-surface hover:border-brand/50",
                    )}
                  >
                    <span aria-hidden className="text-lg">{t.emoji}</span> {t.label}
                  </button>
                ))}
              </div>
              {errors.businessType && <p role="alert" className="mt-1.5 text-xs text-danger">{errors.businessType}</p>}
            </fieldset>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="City or area" htmlFor="location" error={errors.location}>
                <Input id="location" value={data.location} onChange={(e) => set("location", e.target.value)} placeholder="e.g. Bandra, Mumbai" aria-invalid={!!errors.location} />
              </Field>
              <Field label="Language for your content" htmlFor="language" error={errors.language}>
                <select
                  id="language" value={data.language} onChange={(e) => set("language", e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand focus:shadow-glow focus:outline-none"
                >
                  {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
                </select>
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <Field label="Describe your business in a few sentences" htmlFor="description" error={errors.description} hint={`${data.description.length}/1000 · What makes you special? Signature dishes, views, history…`}>
              <Textarea id="description" rows={4} maxLength={1000} value={data.description} onChange={(e) => set("description", e.target.value)} placeholder="e.g. A rooftop restaurant serving modern Indian food with sunset views over the sea." />
            </Field>
            <Field label="Website" htmlFor="website" error={errors.website}>
              <Input id="website" inputMode="url" value={data.website} onChange={(e) => set("website", e.target.value)} placeholder="yourbusiness.com" aria-invalid={!!errors.website} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Instagram" htmlFor="instagram" error={errors.instagram}>
                <Input id="instagram" value={data.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@yourbusiness" aria-invalid={!!errors.instagram} />
              </Field>
              <Field label="Facebook page" htmlFor="facebook" error={errors.facebook}>
                <Input id="facebook" value={data.facebook} onChange={(e) => set("facebook", e.target.value)} placeholder="facebook.com/yourbusiness" aria-invalid={!!errors.facebook} />
              </Field>
            </div>
            <p className="text-xs text-muted">These links are saved for reference. Connecting accounts for publishing comes later, and only with your permission.</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <ChipGroup label="Who are your customers?" options={[...TARGET_CUSTOMERS]} value={data.targetCustomers} onChange={(v) => set("targetCustomers", v)} error={errors.targetCustomers} allowCustom />
            <ChipGroup label="Which words describe your brand? (up to 5)" options={[...PERSONALITIES]} value={data.personality} onChange={(v) => set("personality", v)} error={errors.personality} max={5} />
            <ChipGroup label="What do you want marketing to achieve?" options={[...GOALS]} value={data.goals} onChange={(v) => set("goals", v)} error={errors.goals} />
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
            <div className="space-y-6">
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Brand colours</legend>
                <div className="flex flex-wrap gap-2">
                  {COLOUR_PRESETS.map((p) => {
                    const active = p.primary === data.primaryColor && p.secondary === data.secondaryColor;
                    return (
                      <button key={p.name} type="button" aria-pressed={active}
                        onClick={() => { set("primaryColor", p.primary); set("secondaryColor", p.secondary); }}
                        className={cn("flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-medium", active ? "border-brand bg-brand-soft" : "border-border bg-surface hover:border-brand/50")}
                      >
                        <span className="flex"><span className="h-4 w-4 rounded-full ring-2 ring-surface" style={{ background: p.primary }} /><span className="-ml-1 h-4 w-4 rounded-full ring-2 ring-surface" style={{ background: p.secondary }} /></span>
                        {p.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <ColourInput id="primary" label="Main colour" value={data.primaryColor} onChange={(v) => set("primaryColor", v)} error={errors.primaryColor} />
                  <ColourInput id="secondary" label="Accent colour" value={data.secondaryColor} onChange={(v) => set("secondaryColor", v)} error={errors.secondaryColor} />
                </div>
              </fieldset>

              <div>
                <p className="mb-2 text-sm font-medium">Logo <span className="font-normal text-muted">(optional)</span></p>
                {logo ? (
                  <FileChip file={logo} onRemove={() => setLogo(null)} />
                ) : (
                  <DropButton id="logo-input" label="Upload your logo" hint="PNG, JPG or WebP, up to 2 MB" accept={LOGO_TYPES.join(",")} onFiles={(fl) => pickLogo(fl?.[0])} />
                )}
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">Business photos <span className="font-normal text-muted">(optional, up to {MAX_PHOTOS})</span></p>
                {photos.length > 0 && (
                  <ul className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {photos.map((f, i) => (
                      <li key={f.name + i}><Thumb file={f} onRemove={() => setPhotos((p) => p.filter((_, j) => j !== i))} /></li>
                    ))}
                  </ul>
                )}
                {photos.length < MAX_PHOTOS && (
                  <DropButton id="photos-input" label="Add photos" hint="Food, rooms, interiors, views. PNG, JPG or WebP, up to 8 MB each" accept={PHOTO_TYPES.join(",")} multiple onFiles={pickPhotos} />
                )}
                {fileError && <p role="alert" className="mt-2 text-xs text-danger">{fileError}</p>}
                <p className="mt-2 text-xs text-muted">Only upload photos you own or have permission to use.</p>
              </div>
            </div>
            <BrandPreview data={data} logo={logo} />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <Summary title="Your business" onEdit={() => setStep(0)} rows={[
              ["Name", data.name], ["Type", businessTypeLabel(data.businessType)], ["Location", data.location], ["Language", data.language],
            ]} />
            <Summary title="About you" onEdit={() => setStep(1)} rows={[
              ["Description", data.description || "Not added"], ["Website", data.website || "Not added"],
              ["Instagram", data.instagram || "Not added"], ["Facebook", data.facebook || "Not added"],
            ]} />
            <Summary title="Your customers" onEdit={() => setStep(2)} rows={[
              ["Customers", data.targetCustomers.join(", ")], ["Personality", data.personality.join(", ")], ["Goals", data.goals.join(", ")],
            ]} />
            <Summary title="Look & feel" onEdit={() => setStep(3)} rows={[
              ["Colours", <span key="c" className="flex items-center gap-2"><Swatch c={data.primaryColor} /><Swatch c={data.secondaryColor} /></span>],
              ["Logo", logo ? logo.name : "Not added"], ["Photos", photos.length ? `${photos.length} selected` : "Not added"],
            ]} />
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
          <Button variant="ghost" onClick={back} disabled={step === 0 || busy} className={step === 0 ? "invisible" : ""}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="flex items-center gap-2">
            {(step === 1 || step === 3) && <Button variant="ghost" onClick={() => { setErrors({}); setStep(step + 1); }} disabled={busy}>Skip</Button>}
            {step < 4 ? (
              <Button onClick={next} size="lg">Continue <ArrowRight className="h-4 w-4" /></Button>
            ) : (
              <Button onClick={submit} size="lg" disabled={busy} aria-busy={busy}>
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <>Finish setup <Check className="h-4 w-4" /></>}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

function Shell({ step, onStepClick, children }: { step: number; onStepClick?: (i: number) => void; children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <span className="text-sm text-muted">Takes about 2 minutes</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <ol className="mb-8 grid grid-cols-5 gap-2" aria-label="Setup progress">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button
                type="button" disabled={!onStepClick || i > step} onClick={() => onStepClick?.(i)}
                aria-current={i === step ? "step" : undefined}
                className="group w-full text-left disabled:cursor-default"
              >
                <span className={cn("block h-1.5 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-surface-2")} />
                <span className={cn("mt-2 hidden text-xs font-medium sm:block", i === step ? "text-ink" : "text-subtle")}>{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-card sm:p-8">{children}</div>
      </main>
    </div>
  );
}

function ChipGroup({ label, options, value, onChange, error, max, allowCustom }: {
  label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; error?: string; max?: number; allowCustom?: boolean;
}) {
  const [custom, setCustom] = useState("");
  const all = useMemo(() => [...options, ...value.filter((v) => !options.includes(v))], [options, value]);
  const toggle = (o: string) => {
    if (value.includes(o)) onChange(value.filter((v) => v !== o));
    else if (!max || value.length < max) onChange([...value, o]);
  };
  const addCustom = () => {
    const t = custom.trim().slice(0, 40);
    if (t && !value.includes(t) && value.length < 15) onChange([...value, t]);
    setCustom("");
  };
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {all.map((o) => {
          const on = value.includes(o);
          const disabled = !on && !!max && value.length >= max;
          return (
            <button key={o} type="button" aria-pressed={on} disabled={disabled} onClick={() => toggle(o)}
              className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors disabled:opacity-40",
                on ? "border-brand bg-brand text-brand-ink" : "border-border bg-surface hover:border-brand/50")}
            >
              {on && <Check className="h-3.5 w-3.5" aria-hidden />} {o}
            </button>
          );
        })}
      </div>
      {allowCustom && (
        <div className="mt-2 flex max-w-sm gap-2">
          <label htmlFor="custom-chip" className="sr-only">Add your own</label>
          <Input id="custom-chip" value={custom} maxLength={40} onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} placeholder="Add your own…" className="h-9" />
          <Button variant="secondary" size="sm" className="h-9" onClick={addCustom} disabled={!custom.trim()}><Plus className="h-4 w-4" /> Add</Button>
        </div>
      )}
      {error && <p role="alert" className="mt-1.5 text-xs text-danger">{error}</p>}
    </fieldset>
  );
}

function ColourInput({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted">{label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface p-1.5">
        <input type="color" aria-label={`${label} picker`} value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
        <input id={id} value={text} maxLength={7}
          onChange={(e) => { const v = e.target.value; setText(v); if (/^#[0-9A-Fa-f]{6}$/.test(v)) onChange(v.toUpperCase()); }}
          className="w-full bg-transparent font-mono text-sm uppercase focus:outline-none" />
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

function DropButton({ id, label, hint, accept, multiple, onFiles }: { id: string; label: string; hint: string; accept: string; multiple?: boolean; onFiles: (f: FileList | null) => void }) {
  const [over, setOver] = useState(false);
  return (
    <label htmlFor={id}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}
      className={cn("flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-4 transition-colors focus-within:ring-2 focus-within:ring-brand/60",
        over ? "border-brand bg-brand-soft/50" : "border-border hover:border-brand/60 hover:bg-surface-2/60")}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><ImagePlus className="h-5 w-5" /></span>
      <span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
      <input id={id} type="file" accept={accept} multiple={multiple} className="sr-only" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
    </label>
  );
}

function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

function FileChip({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useObjectUrl(file);
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="Logo preview" className="h-12 w-12 rounded-lg bg-surface-2 object-contain" />}
      <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
      <Button variant="ghost" size="icon" aria-label="Remove logo" onClick={onRemove}><X className="h-4 w-4" /></Button>
    </div>
  );
}

function Thumb({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useObjectUrl(file);
  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg bg-surface-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt={file.name} className="h-full w-full object-cover" />}
      <button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-white">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function BrandPreview({ data, logo }: { data: Data; logo: File | null }) {
  const url = useObjectUrl(logo);
  return (
    <div aria-label="Brand preview" className="h-fit">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Preview</p>
      <div className="overflow-hidden rounded-2xl border border-border shadow-card">
        <div className="flex aspect-square flex-col justify-between p-5 text-white" style={{ background: `linear-gradient(135deg, ${data.primaryColor}, ${data.primaryColor}cc)` }}>
          <div className="flex items-center gap-2">
            {url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={url} alt="" className="h-8 w-8 rounded-md bg-white object-contain p-0.5" />
              : <span className="grid h-8 w-8 place-items-center rounded-md bg-white/20 text-sm font-bold">{(data.name || "M")[0].toUpperCase()}</span>}
            <span className="truncate text-sm font-semibold">{data.name || "Your business"}</span>
          </div>
          <div>
            <p className="font-display text-xl font-semibold leading-tight">This weekend only</p>
            <span className="mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ background: data.secondaryColor }}>Book now</span>
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">A rough idea of how your colours look on a post.</p>
    </div>
  );
}

function Summary({ title, rows, onEdit }: { title: string; rows: [string, ReactNode][]; onEdit: () => void }) {
  return (
    <section className="rounded-xl border border-border p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${title}`}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
      </div>
      <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[120px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Swatch({ c }: { c: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className="h-4 w-4 rounded-full border border-border" style={{ background: c }} /><span className="font-mono text-xs">{c}</span></span>;
}
