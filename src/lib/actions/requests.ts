"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { advanceRequest, retryFailedStep, startRequest } from "@/lib/ai/engine";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { can, getAppContext } from "@/lib/session";
import { MAX_REQUEST_LENGTH, validateRequest } from "@/lib/request-rules";

export type RequestRow = { id: string; prompt: string; status: string; created_at: string; title?: string | null };

const MAX_ACTIVE_PER_BUSINESS = 3;
type Result = { ok: true; request: RequestRow } | { ok: false; message: string };

export async function createRequestAction(text: string): Promise<Result> {
  const problem = validateRequest(String(text ?? ""));
  if (problem) return { ok: false, message: problem };
  const ctx = await getAppContext();
  if (!ctx?.business) return { ok: false, message: "Please log in again." };
  if (!can(ctx.business.role, "editor")) return { ok: false, message: "You have view-only access to this business." };

  const supabase = await createClient();
  const { count: active } = await supabase.from("ai_requests").select("id", { count: "exact", head: true })
    .eq("business_id", ctx.business.id).in("status", ["queued", "running"]);
  if ((active ?? 0) >= MAX_ACTIVE_PER_BUSINESS) {
    return { ok: false, message: `MarketAI is already working on ${MAX_ACTIVE_PER_BUSINESS} requests for this business. Please wait for one to finish.` };
  }
  const { data, error } = await supabase
    .from("ai_requests")
    .insert({ business_id: ctx.business.id, prompt: text.trim().slice(0, MAX_REQUEST_LENGTH) })
    .select("id, prompt, status, created_at, title")
    .single();
  if (error) {
    if (error.message.includes("rate limit")) return { ok: false, message: "You're sending requests very quickly. Please wait a minute." };
    console.error("[requests] insert failed", error.code, error.message);
    return { ok: false, message: "We couldn't save your request. Please try again." };
  }
  const state = await startRequest(data.id);
  if (state === "queued") after(() => advanceRequest(data.id));
  revalidatePath("/");
  return { ok: true, request: { ...data, status: state } };
}

/** Confirms the signed-in user can edit the business that owns this request. */
async function requireEditableRequest(requestId: string) {
  if (!z.uuid().safeParse(requestId).success) return null;
  const ctx = await getAppContext();
  if (!ctx) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("ai_requests").select("id, business_id, status").eq("id", requestId).maybeSingle();
  if (!data) return null;
  const m = ctx.businesses.find((b) => b.id === data.business_id);
  return m && can(m.role, "editor") ? data : null;
}

export async function runRequestAction(requestId: string): Promise<{ ok: boolean; message?: string }> {
  const req = await requireEditableRequest(requestId);
  if (!req) return { ok: false, message: "You don't have permission to run this request." };
  const state = await startRequest(requestId);
  if (state === "awaiting_engine") return { ok: false, message: "MarketAI's AI service isn't connected yet." };
  after(() => advanceRequest(requestId));
  revalidatePath(`/assistant/${requestId}`);
  return { ok: true };
}

export async function retryStepAction(requestId: string, stepId: string): Promise<{ ok: boolean; message?: string }> {
  const req = await requireEditableRequest(requestId);
  if (!req || !z.uuid().safeParse(stepId).success) return { ok: false, message: "You don't have permission to retry this." };
  const ok = await retryFailedStep(requestId, stepId);
  if (!ok) return { ok: false, message: "This step isn't waiting for a retry." };
  after(() => advanceRequest(requestId));
  revalidatePath(`/assistant/${requestId}`);
  return { ok: true };
}

export async function reviewStepAction(requestId: string, stepId: string, decision: "approved" | "changes_requested" | "pending") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_step", { p_step_id: stepId, p_decision: decision });
  revalidatePath(`/assistant/${requestId}`);
  revalidatePath("/");
  return error ? { ok: false, message: "You don't have permission to review this." } : { ok: true };
}

export async function approveAllAction(requestId: string) {
  if (!z.uuid().safeParse(requestId).success) return { ok: false };
  const supabase = await createClient();
  const { data: steps } = await supabase.from("ai_steps").select("id").eq("request_id", requestId).eq("status", "completed").neq("kind", "plan").neq("review_status", "approved");
  for (const s of steps ?? []) {
    const { error } = await supabase.rpc("review_step", { p_step_id: s.id, p_decision: "approved" });
    if (error) return { ok: false, message: "You don't have permission to approve this." };
  }
  revalidatePath(`/assistant/${requestId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function cancelRequestAction(requestId: string) {
  const req = await requireEditableRequest(requestId);
  if (!req) return { ok: false, message: "You don't have permission to cancel this." };
  const admin = createAdminClient();
  await admin.from("ai_requests").update({ status: "cancelled" }).eq("id", requestId).in("status", ["awaiting_engine", "queued", "running", "needs_attention"]);
  await admin.from("ai_steps").update({ status: "skipped", locked_until: null }).eq("request_id", requestId).in("status", ["pending", "failed"]);
  revalidatePath(`/assistant/${requestId}`);
  return { ok: true };
}

/** One-time move of requests typed before Phase 3 (kept in the browser) into the account. */
export async function importLocalRequestsAction(items: unknown): Promise<{ ok: boolean }> {
  const parsed = z.array(z.object({ text: z.string(), createdAt: z.string() })).max(50).safeParse(items);
  const ctx = await getAppContext();
  if (!parsed.success || !ctx?.business || !can(ctx.business.role, "editor")) return { ok: false };
  const rows = parsed.data
    .filter((r) => !validateRequest(r.text))
    .slice(0, 15) // stays under the per-minute limit
    .map((r) => ({
      business_id: ctx.business!.id,
      prompt: r.text.trim(),
      created_at: Number.isNaN(Date.parse(r.createdAt)) ? undefined : new Date(r.createdAt).toISOString(),
    }));
  if (!rows.length) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase.from("ai_requests").insert(rows);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function clearMyRequestsAction(): Promise<{ ok: boolean }> {
  const ctx = await getAppContext();
  if (!ctx?.business) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("ai_requests").delete().eq("business_id", ctx.business.id).eq("created_by", ctx.user.id);
  revalidatePath("/", "layout");
  return { ok: !error };
}

export async function listRequests(businessId: string, limit = 50): Promise<RequestRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_requests").select("id, prompt, status, created_at, title")
    .eq("business_id", businessId).order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}
