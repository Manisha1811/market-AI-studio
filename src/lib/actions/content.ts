"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { can, getAppContext } from "@/lib/session";
import { EngineError, generate, isAiConfigured } from "@/lib/ai/client";
import { PostsSchema, ReelsSchema, CONTENT_TYPES, PLATFORMS, cleanHashtags } from "@/lib/ai/schemas";
import { SYSTEM, regeneratePrompt, studioPrompt, type BrandContext } from "@/lib/ai/prompts";
import { PostDataSchema, ReelDataSchema, type ContentItem } from "@/lib/content/schema";
import { fieldErrors, type FieldErrors } from "@/lib/validation/auth";

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string; errors?: FieldErrors };
const uuid = z.uuid();
const MAX_AI_ACTIONS_PER_MINUTE = 10;

/** The item, if the signed-in user may edit it (editor or above in its business). */
async function editableItem(id: string) {
  if (!uuid.safeParse(id).success) return null;
  const ctx = await getAppContext();
  if (!ctx) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle<ContentItem>();
  if (!data) return null;
  const m = ctx.businesses.find((b) => b.id === data.business_id);
  return m && can(m.role, "editor") ? { item: data, ctx, supabase } : null;
}

function refresh(id?: string) {
  revalidatePath("/content");
  if (id) revalidatePath(`/content/${id}`);
  revalidatePath("/");
}

export async function saveItemAction(id: string, data: unknown): Promise<Result<{ version: number }>> {
  const e = await editableItem(id);
  if (!e) return { ok: false, message: "You don't have permission to edit this." };
  const parsed = (e.item.kind === "post" ? PostDataSchema : ReelDataSchema).safeParse(data);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const platform = e.item.kind === "post" ? (parsed.data as { platform: string }).platform : e.item.platform;
  const { data: row, error } = await e.supabase.rpc("save_content_item", { p_id: id, p_data: parsed.data, p_platform: platform, p_reason: "edit" }).single<ContentItem>();
  if (error || !row) return { ok: false, message: "We couldn't save your changes. Please try again." };
  await e.supabase.from("content_items").update({ day: (parsed.data as { day: number }).day, content_type: e.item.kind === "post" ? (parsed.data as { content_type: string }).content_type : "reel" }).eq("id", id);
  refresh(id);
  return { ok: true, version: row.version };
}

export async function setItemStatusAction(id: string, status: "draft" | "approved"): Promise<Result> {
  const e = await editableItem(id);
  if (!e || !["draft", "approved"].includes(status)) return { ok: false, message: "You don't have permission to change this." };
  const { error } = await e.supabase.from("content_items").update({ status }).eq("id", id);
  if (error) return { ok: false, message: "We couldn't update this item." };
  refresh(id);
  return { ok: true };
}

export async function restoreVersionAction(id: string, versionId: string): Promise<Result> {
  const e = await editableItem(id);
  if (!e || !uuid.safeParse(versionId).success) return { ok: false, message: "You don't have permission to restore this." };
  const { data: v } = await e.supabase.from("content_item_versions").select("data, platform").eq("id", versionId).eq("item_id", id).maybeSingle();
  if (!v) return { ok: false, message: "That version no longer exists." };
  const { error } = await e.supabase.rpc("save_content_item", { p_id: id, p_data: v.data, p_platform: v.platform, p_reason: "restore" });
  if (error) return { ok: false, message: "We couldn't restore that version." };
  refresh(id);
  return { ok: true };
}

export async function duplicateItemAction(id: string): Promise<Result<{ id: string }>> {
  const e = await editableItem(id);
  if (!e) return { ok: false, message: "You don't have permission to duplicate this." };
  const { data, error } = await e.supabase.from("content_items").insert({
    business_id: e.item.business_id, kind: e.item.kind, platform: e.item.platform, content_type: e.item.content_type,
    day: e.item.day, data: e.item.data, source: "duplicate", created_by: e.ctx.user.id,
  }).select("id").single();
  if (error || !data) return { ok: false, message: "We couldn't duplicate this item." };
  refresh();
  return { ok: true, id: data.id };
}

export async function deleteItemAction(id: string): Promise<Result> {
  const e = await editableItem(id);
  if (!e) return { ok: false, message: "You don't have permission to delete this." };
  const { data, error } = await e.supabase.from("content_items").delete().eq("id", id).select("id");
  if (error || !data?.length) return { ok: false, message: "We couldn't delete this item." };
  refresh();
  return { ok: true };
}

/* ───────────────────────── AI actions ───────────────────────── */

async function guardAi(userId: string): Promise<string | null> {
  if (!isAiConfigured()) return "MarketAI's AI service isn't connected yet, so nothing can be generated.";
  const admin = createAdminClient();
  const { count } = await admin.from("usage_events").select("id", { count: "exact", head: true })
    .eq("user_id", userId).gt("created_at", new Date(Date.now() - 60_000).toISOString());
  if ((count ?? 0) >= MAX_AI_ACTIONS_PER_MINUTE) return "You're going a little fast. Please wait a minute and try again.";
  return null;
}

async function brandContext(businessId: string): Promise<BrandContext> {
  const admin = createAdminClient();
  const [{ data: business }, { data: brand }, { count }] = await Promise.all([
    admin.from("businesses").select("name, business_type, location, language, website, instagram_url").eq("id", businessId).single(),
    admin.from("brand_profiles").select("description, target_customers, personality, goals").eq("business_id", businessId).maybeSingle(),
    admin.from("assets").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("kind", "photo"),
  ]);
  return { business: business!, brand, photoCount: count ?? 0 };
}

const instructionSchema = z.string().trim().min(3, "Tell MarketAI what to change.").max(500, "Keep the instruction under 500 characters.");

export async function regenerateItemAction(id: string, instruction: string): Promise<Result<{ version: number }>> {
  const e = await editableItem(id);
  if (!e) return { ok: false, message: "You don't have permission to regenerate this." };
  const ins = instructionSchema.safeParse(instruction);
  if (!ins.success) return { ok: false, message: ins.error.issues[0].message };
  const blocked = await guardAi(e.ctx.user.id);
  if (blocked) return { ok: false, message: blocked };

  try {
    const ctx = await brandContext(e.item.business_id);
    const prompt = regeneratePrompt(ctx, e.item.kind, e.item.data, ins.data, e.item.platform);
    let next: unknown, usage: { inputTokens: number; outputTokens: number };
    if (e.item.kind === "post") {
      const r = await generate({ schema: PostsSchema, system: SYSTEM, prompt, maxTokens: 8000 });
      const p = r.data.posts[0];
      if (!p) throw new EngineError("The AI didn't return a post. Please try again.", true);
      next = { ...p, day: (e.item.data as { day: number }).day, hashtags: cleanHashtags(p.hashtags) };
      usage = r;
    } else {
      const r = await generate({ schema: ReelsSchema, system: SYSTEM, prompt, maxTokens: 8000 });
      const reel = r.data.reels[0];
      if (!reel) throw new EngineError("The AI didn't return a Reel script. Please try again.", true);
      next = { ...reel, day: (e.item.data as { day: number }).day, hashtags: cleanHashtags(reel.hashtags) };
      usage = r;
    }
    const parsed = (e.item.kind === "post" ? PostDataSchema : ReelDataSchema).safeParse(next);
    if (!parsed.success) return { ok: false, message: "The AI's new version didn't fit the platform's limits. Try a different instruction, such as “shorter”." };
    const platform = e.item.kind === "post" ? (parsed.data as { platform: string }).platform : e.item.platform;
    const { data: row, error } = await e.supabase.rpc("save_content_item", { p_id: id, p_data: parsed.data, p_platform: platform, p_reason: "regenerate" }).single<ContentItem>();
    await createAdminClient().from("usage_events").insert({ business_id: e.item.business_id, user_id: e.ctx.user.id, kind: "regenerate", input_tokens: usage.inputTokens, output_tokens: usage.outputTokens });
    if (error || !row) return { ok: false, message: "We couldn't save the new version." };
    refresh(id);
    return { ok: true, version: row.version };
  } catch (err) {
    const m = err instanceof EngineError ? err.friendly : "Something went wrong while regenerating. Please try again.";
    console.error("[content] regenerate failed", err instanceof EngineError ? err.detail : err);
    return { ok: false, message: m };
  }
}

const studioSchema = z.object({
  topic: z.string().trim().min(4, "Tell MarketAI what to promote.").max(500, "Keep it under 500 characters."),
  platforms: z.array(z.enum(PLATFORMS)).min(1, "Pick at least one platform."),
  contentType: z.enum(CONTENT_TYPES),
  count: z.number().int().min(1).max(5),
  notes: z.string().trim().max(300, "Keep notes under 300 characters.").default(""),
});

export async function studioGenerateAction(input: unknown): Promise<Result<{ ids: string[] }>> {
  const ctx = await getAppContext();
  if (!ctx?.business) return { ok: false, message: "Please log in again." };
  if (!can(ctx.business.role, "editor")) return { ok: false, message: "You have view-only access to this business." };
  const parsed = studioSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const blocked = await guardAi(ctx.user.id);
  if (blocked) return { ok: false, message: blocked };

  try {
    const bctx = await brandContext(ctx.business.id);
    const r = await generate({ schema: PostsSchema, system: SYSTEM, prompt: studioPrompt(bctx, parsed.data, new Date().toISOString().slice(0, 10)), maxTokens: 20000 });
    const admin = createAdminClient();
    await admin.from("usage_events").insert({ business_id: ctx.business.id, user_id: ctx.user.id, kind: "studio_generate", input_tokens: r.inputTokens, output_tokens: r.outputTokens });
    const rows = r.data.posts.slice(0, parsed.data.count)
      .map((p) => PostDataSchema.safeParse({ ...p, day: 1, hashtags: cleanHashtags(p.hashtags) }))
      .filter((x) => x.success)
      .map((x) => x.data!)
      .map((p) => ({ business_id: ctx.business!.id, kind: "post", platform: p.platform, content_type: p.content_type, day: 1, data: p, source: "studio", created_by: ctx.user.id }));
    if (!rows.length) return { ok: false, message: "The AI's posts didn't fit the platform limits. Please try again." };
    const { data, error } = await admin.from("content_items").insert(rows).select("id");
    if (error) return { ok: false, message: "We couldn't save the new posts. Please try again." };
    refresh();
    return { ok: true, ids: (data ?? []).map((d) => d.id) };
  } catch (err) {
    console.error("[content] studio generate failed", err instanceof EngineError ? err.detail : err);
    return { ok: false, message: err instanceof EngineError ? err.friendly : "Something went wrong while creating content. Please try again." };
  }
}
