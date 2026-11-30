"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { can, getAppContext } from "@/lib/session";
import { MAX_REQUEST_LENGTH, validateRequest } from "@/lib/request-rules";

export type RequestRow = { id: string; prompt: string; status: string; created_at: string };
type Result = { ok: true; request: RequestRow } | { ok: false; message: string };

export async function createRequestAction(text: string): Promise<Result> {
  const problem = validateRequest(String(text ?? ""));
  if (problem) return { ok: false, message: problem };
  const ctx = await getAppContext();
  if (!ctx?.business) return { ok: false, message: "Please log in again." };
  if (!can(ctx.business.role, "editor")) return { ok: false, message: "You have view-only access to this business." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_requests")
    .insert({ business_id: ctx.business.id, prompt: text.trim().slice(0, MAX_REQUEST_LENGTH) })
    .select("id, prompt, status, created_at")
    .single();
  if (error) {
    if (error.message.includes("rate limit")) return { ok: false, message: "You're sending requests very quickly. Please wait a minute." };
    console.error("[requests] insert failed", error.code, error.message);
    return { ok: false, message: "We couldn't save your request. Please try again." };
  }
  revalidatePath("/");
  return { ok: true, request: data };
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
    .from("ai_requests").select("id, prompt, status, created_at")
    .eq("business_id", businessId).order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}
