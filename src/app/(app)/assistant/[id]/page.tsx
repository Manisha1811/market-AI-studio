import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { can, getAppContext } from "@/lib/session";
import { isAiConfigured } from "@/lib/ai/client";
import { statusOf } from "@/lib/ai/status";
import { RunView, type StepView } from "@/components/ai/run-view";

export const metadata: Metadata = { title: "Request" };

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const ctx = (await getAppContext())!;
  const supabase = await createClient();
  const { data: req } = await supabase
    .from("ai_requests")
    .select("id, business_id, prompt, status, title, plan, created_at, input_tokens, output_tokens")
    .eq("id", id).maybeSingle();
  if (!req) notFound();
  const { data: steps } = await supabase
    .from("ai_steps")
    .select("id, position, kind, label, status, output, error, review_status, attempts")
    .eq("request_id", id).order("position");

  const { data: items } = await supabase.from("content_items").select("id, step_id, item_index, data, status").eq("request_id", id);
  const library = Object.fromEntries((items ?? []).map((i) => [`${i.step_id}:${i.item_index}`, { id: i.id, data: i.data, status: i.status }]));
  const membership = ctx.businesses.find((b) => b.id === req.business_id);
  const s = statusOf(req.status);
  const title = req.title || req.prompt;

  return (
    <>
      <PageHeader
        title={title.length > 80 ? title.slice(0, 77) + "…" : title}
        crumbs={[{ label: "Home", href: "/" }, { label: "AI Assistant", href: "/assistant" }, { label: "Request" }]}
        actions={<Badge tone={s.tone} className="px-3 py-1 text-sm" data-testid="request-status">{s.label}</Badge>}
      />
      <RunView
        request={{ id: req.id, prompt: req.prompt, status: req.status, summary: (req.plan as { summary_for_owner?: string } | null)?.summary_for_owner ?? null }}
        steps={(steps ?? []) as StepView[]}
        library={library}
        canEdit={can(membership?.role, "editor")}
        aiConfigured={isAiConfigured()}
      />
    </>
  );
}
