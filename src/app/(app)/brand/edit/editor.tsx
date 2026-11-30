"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Trash2, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ChipGroup, ColourInput, DropButton } from "@/components/brand/fields";
import { createClient } from "@/lib/supabase/client";
import { BRAND_BUCKET } from "@/lib/supabase/env";
import {
  BUSINESS_TYPES, COLOUR_PRESETS, GOALS, LANGUAGES, LOGO_TYPES, MAX_LOGO_BYTES, MAX_PHOTO_BYTES, MAX_PHOTOS,
  PERSONALITIES, PHOTO_TYPES, TARGET_CUSTOMERS,
} from "@/lib/options";
import { deleteBusinessAction, setLogoAction, updateBrandProfileAction, type DeleteResult } from "@/lib/actions/business";
import { deleteAssetAction, registerAssetsAction } from "@/lib/actions/assets";
import type { FieldErrors } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";

type Data = {
  name: string; businessType: string; location: string; language: string;
  description: string; website: string; instagram: string; facebook: string;
  targetCustomers: string[]; personality: string[]; goals: string[];
  primaryColor: string; secondaryColor: string;
};
type Photo = { id: string; fileName: string; url: string | null };

const prettyInstagram = (v: string) => v.replace(/^https:\/\/instagram\.com\//, "@");
const prettyLink = (v: string) => v.replace(/^https?:\/\//, "");

export function BrandEditor({ businessId, canEditBusiness, isOwner, initial, logo, photos }: {
  businessId: string; canEditBusiness: boolean; isOwner: boolean; initial: Data;
  logo: { id: string; url: string | null } | null; photos: Photo[];
}) {
  const router = useRouter();
  const start = useMemo<Data>(() => ({
    ...initial, instagram: prettyInstagram(initial.instagram), facebook: prettyLink(initial.facebook), website: prettyLink(initial.website),
  }), [initial]);
  const [data, setData] = useState<Data>(start);
  const [saved, setSaved] = useState<Data>(start);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  const dirty = JSON.stringify(data) !== JSON.stringify(saved);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = <K extends keyof Data>(k: K, v: Data[K]) => {
    setData((d) => ({ ...d, [k]: v }));
    setStatus(null);
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function save() {
    startSave(async () => {
      const r = await updateBrandProfileAction(businessId, data);
      if (r.ok) {
        setSaved(data);
        setErrors({});
        setStatus({ tone: "success", text: "Saved. MarketAI will use your updated profile from now on." });
        router.refresh();
      } else {
        setErrors(r.errors ?? {});
        setStatus({ tone: "danger", text: r.message ?? "Please check the highlighted fields." });
        const first = Object.keys(r.errors ?? {})[0];
        if (first) document.getElementById(first)?.focus();
      }
    });
  }

  const typeSelect = "h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand focus:shadow-glow focus:outline-none disabled:opacity-60";

  return (
    <div className="space-y-6 pb-24">
      <Section title="Business details" description={canEditBusiness ? undefined : "Only owners and admins can change these."}>
        <fieldset disabled={!canEditBusiness} className="grid gap-5 sm:grid-cols-2">
          <Field label="Business name" htmlFor="name" error={errors.name}>
            <Input id="name" value={data.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} />
          </Field>
          <Field label="Business type" htmlFor="businessType" error={errors.businessType}>
            <select id="businessType" value={data.businessType} onChange={(e) => set("businessType", e.target.value)} className={typeSelect}>
              {BUSINESS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="City or area" htmlFor="location" error={errors.location}>
            <Input id="location" value={data.location} onChange={(e) => set("location", e.target.value)} aria-invalid={!!errors.location} />
          </Field>
          <Field label="Language for your content" htmlFor="language" error={errors.language}>
            <select id="language" value={data.language} onChange={(e) => set("language", e.target.value)} className={typeSelect}>
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Website" htmlFor="website" error={errors.website}>
            <Input id="website" inputMode="url" value={data.website} onChange={(e) => set("website", e.target.value)} placeholder="yourbusiness.com" aria-invalid={!!errors.website} />
          </Field>
          <Field label="Instagram" htmlFor="instagram" error={errors.instagram}>
            <Input id="instagram" value={data.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@yourbusiness" aria-invalid={!!errors.instagram} />
          </Field>
          <Field label="Facebook page" htmlFor="facebook" error={errors.facebook}>
            <Input id="facebook" value={data.facebook} onChange={(e) => set("facebook", e.target.value)} placeholder="facebook.com/yourbusiness" aria-invalid={!!errors.facebook} />
          </Field>
        </fieldset>
      </Section>

      <Section title="About your business">
        <Field label="Description" htmlFor="description" error={errors.description} hint={`${data.description.length}/1000`}>
          <Textarea id="description" rows={4} maxLength={1000} value={data.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
      </Section>

      <Section title="Customers, personality & goals">
        <div className="space-y-6">
          <ChipGroup label="Who are your customers?" options={[...TARGET_CUSTOMERS]} value={data.targetCustomers} onChange={(v) => set("targetCustomers", v)} error={errors.targetCustomers} allowCustom />
          <ChipGroup label="Which words describe your brand? (up to 5)" options={[...PERSONALITIES]} value={data.personality} onChange={(v) => set("personality", v)} error={errors.personality} max={5} />
          <ChipGroup label="What do you want marketing to achieve?" options={[...GOALS]} value={data.goals} onChange={(v) => set("goals", v)} error={errors.goals} />
        </div>
      </Section>

      <Section title="Brand colours">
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
        <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
          <ColourInput id="primaryColor" label="Main colour" value={data.primaryColor} onChange={(v) => set("primaryColor", v)} error={errors.primaryColor} />
          <ColourInput id="secondaryColor" label="Accent colour" value={data.secondaryColor} onChange={(v) => set("secondaryColor", v)} error={errors.secondaryColor} />
        </div>
      </Section>

      <MediaSection businessId={businessId} logo={logo} photos={photos} />

      {isOwner && <DangerZone businessId={businessId} name={saved.name} />}

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div aria-live="polite" className="min-w-0 text-sm">
            {status ? (
              <span className={cn("flex items-center gap-2", status.tone === "success" ? "text-success" : "text-danger")}>
                {status.tone === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />} {status.text}
              </span>
            ) : dirty ? <span className="text-muted">You have unsaved changes.</span> : <span className="text-muted">All changes saved.</span>}
          </div>
          <div className="flex gap-2">
            {dirty ? (
              <Button variant="ghost" onClick={() => { setData(saved); setErrors({}); setStatus(null); }} disabled={saving}>Discard</Button>
            ) : (
              <Link href="/brand" className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink">Done</Link>
            )}
            <Button onClick={save} disabled={!dirty || saving} aria-busy={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : "Save changes"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

/** Logo and photo changes apply immediately (files are uploaded straight to private storage). */
function MediaSection({ businessId, logo, photos }: { businessId: string; logo: { id: string; url: string | null } | null; photos: Photo[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: File[], kind: "logo" | "photo") {
    const supabase = createClient();
    const done: { path: string; kind: "logo" | "photo"; fileName: string; mimeType: string; size: number }[] = [];
    const failed: string[] = [];
    for (const f of files) {
      const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
      const path = `${businessId}/${kind}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(BRAND_BUCKET).upload(path, f, { contentType: f.type, upsert: false });
      if (error) failed.push(f.name);
      else done.push({ path, kind, fileName: f.name.slice(0, 255), mimeType: f.type, size: f.size });
    }
    if (done.length) {
      const r = await registerAssetsAction(businessId, done);
      if (!r.ok) {
        await supabase.storage.from(BRAND_BUCKET).remove(done.map((d) => d.path));
        return { ok: false, message: r.message ?? "Upload failed." };
      }
    }
    return failed.length ? { ok: false, message: `Couldn't upload: ${failed.join(", ")}. Please try again.` } : { ok: true };
  }

  async function replaceLogo(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return setError("Logos must be PNG, JPG or WebP.");
    if (file.size > MAX_LOGO_BYTES) return setError("Logos must be 2 MB or smaller.");
    setBusy("logo");
    const r = await upload([file], "logo");
    if (r.ok && logo) await deleteAssetAction(logo.id); // old logo is no longer needed
    if (!r.ok) setError(r.message ?? null);
    setBusy(null);
    router.refresh();
  }

  async function removeLogo() {
    if (!logo) return;
    setBusy("logo"); setError(null);
    const r = await setLogoAction(businessId, null);
    if (r.ok) await deleteAssetAction(logo.id); else setError(r.message ?? null);
    setBusy(null);
    router.refresh();
  }

  async function addPhotos(list: FileList | null) {
    setError(null);
    if (!list) return;
    const room = MAX_PHOTOS - photos.length;
    const files = Array.from(list);
    const bad = files.find((f) => !PHOTO_TYPES.includes(f.type) || f.size > MAX_PHOTO_BYTES);
    if (bad) return setError(`“${bad.name}” must be a PNG, JPG or WebP image up to 8 MB.`);
    if (files.length > room) setError(`Only ${room} more photo${room === 1 ? "" : "s"} can be added here. More storage arrives with the Media Library.`);
    if (room <= 0) return;
    setBusy("photos");
    const r = await upload(files.slice(0, room), "photo");
    if (!r.ok) setError(r.message ?? null);
    setBusy(null);
    router.refresh();
  }

  async function removePhoto(id: string) {
    setBusy(id); setError(null);
    const r = await deleteAssetAction(id);
    if (!r.ok) setError(r.message ?? null);
    setBusy(null);
    router.refresh();
  }

  return (
    <Section title="Logo & photos" description="Changes here are saved straight away.">
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div>
          <p className="mb-2 text-sm font-medium">Logo</p>
          <div className="flex items-center gap-3">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-border bg-surface-2">
              {busy === "logo" ? <Loader2 className="h-5 w-5 animate-spin text-brand" />
                // eslint-disable-next-line @next/next/no-img-element
                : logo?.url ? <img src={logo.url} alt="Current logo" className="h-full w-full object-contain p-1" />
                : <span className="text-xs text-muted">No logo</span>}
            </div>
            <div className="flex flex-col gap-2">
              <label className={cn("inline-flex h-8 cursor-pointer items-center rounded-xl border border-border px-3 text-sm font-medium hover:bg-surface-2 focus-within:ring-2 focus-within:ring-brand/60", busy && "pointer-events-none opacity-50")}>
                {logo ? "Replace logo" : "Upload logo"}
                <input type="file" accept={LOGO_TYPES.join(",")} className="sr-only" data-testid="logo-input" onChange={(e) => { replaceLogo(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {logo && <Button variant="ghost" size="sm" onClick={removeLogo} disabled={!!busy}>Remove</Button>}
            </div>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Business photos <span className="font-normal text-muted">({photos.length}/{MAX_PHOTOS})</span></p>
          {photos.length > 0 && (
            <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {photos.map((p) => (
                <li key={p.id} className="relative aspect-square overflow-hidden rounded-lg bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.url && <img src={p.url} alt={p.fileName} className="h-full w-full object-cover" />}
                  <button type="button" onClick={() => removePhoto(p.id)} disabled={!!busy} aria-label={`Remove ${p.fileName}`}
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-white disabled:opacity-50">
                    {busy === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {photos.length < MAX_PHOTOS && (
            busy === "photos"
              ? <p className="flex items-center gap-2 text-sm text-muted" role="status"><Loader2 className="h-4 w-4 animate-spin" /> Uploading…</p>
              : <DropButton id="photos-input" label="Add photos" hint="PNG, JPG or WebP, up to 8 MB each" accept={PHOTO_TYPES.join(",")} multiple onFiles={addPhotos} />
          )}
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    </Section>
  );
}

function DangerZone({ businessId, name }: { businessId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [state, action, pending] = useActionState<DeleteResult, FormData>(deleteBusinessAction, undefined);
  return (
    <Card className="border-danger/40">
      <CardHeader title="Danger zone" description="Deleting a business permanently removes its profile, photos, logo and requests." />
      <CardBody>
        {!open ? (
          <Button variant="secondary" className="text-danger" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /> Delete this business</Button>
        ) : (
          <form action={action} className="max-w-md space-y-3">
            <input type="hidden" name="businessId" value={businessId} />
            <Field label={`Type “${name}” to confirm`} htmlFor="confirmName">
              <Input id="confirmName" name="confirmName" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </Field>
            {state && !state.ok && <p role="alert" className="text-sm text-danger">{state.message}</p>}
            <div className="flex gap-2">
              <Button type="submit" variant="danger" disabled={typed.trim() !== name.trim() || pending}>
                {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Deleting…</> : "Delete permanently"}
              </Button>
              <Button variant="ghost" onClick={() => { setOpen(false); setTyped(""); }}>Cancel</Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
