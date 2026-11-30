"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ImagePlus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export function ChipGroup({ label, options, value, onChange, error, max, allowCustom }: {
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

export function ColourInput({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string }) {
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

export function DropButton({ id, label, hint, accept, multiple, onFiles }: { id: string; label: string; hint: string; accept: string; multiple?: boolean; onFiles: (f: FileList | null) => void }) {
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

export function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

export function FileChip({ file, onRemove }: { file: File; onRemove: () => void }) {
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

export function Thumb({ file, onRemove }: { file: File; onRemove: () => void }) {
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

