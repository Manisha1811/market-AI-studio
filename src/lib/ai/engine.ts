import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { EngineError, generate, isAiConfigured } from "./client";
import {
  AdviceSchema, OffersSchema, PlanSchema, PostsSchema, ReelsSchema, StrategySchema,
  clampPlan, cleanHashtags, type Plan, type Post, type Reel, type Strategy,
} from "./schemas";
import { SYSTEM, advicePrompt, offersPrompt, planPrompt, postsPrompt, reelsPrompt, strategyPrompt, type BrandContext } from "./prompts";
import { buildCalendar } from "./calendar";

/**
 * MarketAI orchestration engine.
 *
 * A request becomes an ordered list of steps stored in ai_steps. Workers claim one step at a
 * time with a lease (claim_next_step), run it, and save the result before moving on, so:
 *  - work survives page reloads and server restarts (a stale lease is reclaimed),
 *  - several triggers can call advanceRequest at once without doing work twice,
 *  - a failed step stops the run, keeps everything already finished, and can be retried alone.
 */

type StepRow = {
  id: string; request_id: string; business_id: string; position: number; kind: string;
  label: string; input: Record<string, number>; status: string; output: unknown; attempts: number;
};
type RequestRow = { id: string; business_id: string; prompt: string; status: string; created_at: string; plan: Plan | null };

const MAX_AUTO_ATTEMPTS = 2;  // per step, on top of the SDK's own network retries
const POSTS_PER_STEP = 7;
const REELS_PER_STEP = 3;

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Queue a request for the engine. Leaves it visibly waiting when the AI isn't connected. */
export async function startRequest(requestId: string): Promise<"queued" | "awaiting_engine"> {
  if (!isAiConfigured()) return "awaiting_engine";
  const admin = createAdminClient();
  const { data: req } = await admin.from("ai_requests").select("id, business_id, status").eq("id", requestId).single();
  if (!req || !["awaiting_engine", "queued"].includes(req.status)) return "queued";
  await admin.from("ai_steps").upsert(
    { request_id: req.id, business_id: req.business_id, position: 0, kind: "plan", label: "Understand your goal and plan the work" },
    { onConflict: "request_id,position", ignoreDuplicates: true },
  );
  await admin.from("ai_requests").update({ status: "queued" }).eq("id", req.id).in("status", ["awaiting_engine", "queued"]);
  return "queued";
}

/** Run steps until the request is finished, blocked, or the time budget is used. Safe to call concurrently. */
export async function advanceRequest(requestId: string, budgetMs = 240_000) {
  if (!isAiConfigured()) return;
  const admin = createAdminClient();
  const started = Date.now();

  while (Date.now() - started < budgetMs) {
    const { data: claimed, error } = await admin.rpc("claim_next_step", { p_request_id: requestId });
    if (error) { console.error("[engine] claim failed", error.message); return; }
    const step = (claimed as StepRow[] | null)?.[0];
    if (!step) { await finalize(admin, requestId); return; }

    const { data: req } = await admin.from("ai_requests").select("id, business_id, prompt, status, created_at, plan").eq("id", requestId).single<RequestRow>();
    if (!req || req.status === "cancelled") {
      await admin.from("ai_steps").update({ status: "skipped", locked_until: null }).eq("id", step.id);
      return;
    }
    await admin.from("ai_requests").update({ status: "running", started_at: req.status === "queued" ? new Date().toISOString() : undefined })
      .eq("id", requestId).in("status", ["queued", "running", "needs_attention"]);

    const t0 = Date.now();
    try {
      const result = await runStep(admin, step, req);
      await admin.from("ai_steps").update({
        status: "completed", output: result.output, model: result.model ?? null,
        input_tokens: result.inputTokens ?? 0, output_tokens: result.outputTokens ?? 0,
        finished_at: new Date().toISOString(), locked_until: null, error: null,
      }).eq("id", step.id).eq("status", "running");
      console.info(`[engine] ${requestId} step ${step.position} ${step.kind} done in ${Date.now() - t0}ms`);
      // The owner may have cancelled while this step was running: keep what's done, start nothing new.
      const { data: now } = await admin.from("ai_requests").select("status").eq("id", requestId).single();
      if (now?.status === "cancelled") {
        await admin.from("ai_steps").update({ status: "skipped", locked_until: null }).eq("request_id", requestId).in("status", ["pending", "failed"]);
        return;
      }
      if (step.kind === "plan") await createStepsFromPlan(admin, req, result.output as Plan);
      if (step.kind === "posts" || step.kind === "reels") {
        const { error: mErr } = await admin.rpc("materialize_step_content", { p_step_id: step.id });
        if (mErr) console.error("[engine] could not add items to the content library", mErr.message);
      }
    } catch (e) {
      const err = e instanceof EngineError ? e : new EngineError("Something unexpected went wrong in this step. Please retry.", true, String(e));
      console.error(`[engine] ${requestId} step ${step.position} ${step.kind} failed (attempt ${step.attempts}): ${err.detail ?? err.message}`);
      if (err.retryable && step.attempts < MAX_AUTO_ATTEMPTS) {
        await admin.from("ai_steps").update({ status: "pending", locked_until: null }).eq("id", step.id);
        await new Promise((r) => setTimeout(r, 1500 * step.attempts));
        continue;
      }
      await admin.from("ai_steps").update({ status: "failed", error: err.friendly, locked_until: null, finished_at: new Date().toISOString() }).eq("id", step.id);
      await finalize(admin, requestId);
      return;
    }
  }
}

/** Set the request's overall status from its steps, and total its token usage. */
async function finalize(admin: SupabaseClient, requestId: string) {
  const { data: steps } = await admin.from("ai_steps").select("status, input_tokens, output_tokens").eq("request_id", requestId);
  if (!steps?.length) return;
  const usage = {
    input_tokens: steps.reduce((s, x) => s + (x.input_tokens ?? 0), 0),
    output_tokens: steps.reduce((s, x) => s + (x.output_tokens ?? 0), 0),
  };
  if (steps.some((s) => s.status === "failed")) {
    await admin.from("ai_requests").update({ status: "needs_attention", ...usage }).eq("id", requestId).neq("status", "cancelled");
  } else if (steps.every((s) => s.status === "completed" || s.status === "skipped")) {
    await admin.from("ai_requests").update({ status: "needs_review", finished_at: new Date().toISOString(), ...usage })
      .eq("id", requestId).in("status", ["queued", "running", "needs_attention"]);
  } else {
    await admin.from("ai_requests").update(usage).eq("id", requestId);
  }
}

async function createStepsFromPlan(admin: SupabaseClient, req: RequestRow, plan: Plan) {
  type NewStep = { kind: string; label: string; input?: Record<string, number> };
  const steps: NewStep[] = [];
  if (plan.deliverable === "advice") {
    steps.push({ kind: "advice", label: "Write recommendations" });
  } else {
    if (plan.deliverable === "campaign") steps.push({ kind: "strategy", label: "Create the marketing strategy" });
    for (let done = 0, b = 1; done < plan.posts; done += POSTS_PER_STEP, b++) {
      const count = Math.min(POSTS_PER_STEP, plan.posts - done);
      // spread batches evenly across the timeframe
      const fromDay = Math.floor((done / plan.posts) * plan.timeframe_days) + 1;
      const toDay = Math.max(fromDay, Math.floor(((done + count) / plan.posts) * plan.timeframe_days));
      steps.push({ kind: "posts", label: plan.posts > POSTS_PER_STEP ? `Write posts, captions & hashtags (part ${b})` : "Write posts, captions & hashtags", input: { count, fromDay, toDay } });
    }
    for (let done = 0; done < plan.reels; done += REELS_PER_STEP) {
      steps.push({ kind: "reels", label: "Script Reels", input: { count: Math.min(REELS_PER_STEP, plan.reels - done) } });
    }
    if (plan.posts + plan.reels > 0) steps.push({ kind: "calendar", label: "Organise everything on a content calendar" });
  }
  if (plan.offers > 0) steps.push({ kind: "offers", label: "Suggest offers", input: { count: plan.offers } });

  await admin.from("ai_requests").update({ plan, title: plan.title }).eq("id", req.id);
  if (steps.length) {
    await admin.from("ai_steps").upsert(
      steps.map((s, i) => ({ request_id: req.id, business_id: req.business_id, position: i + 1, kind: s.kind, label: s.label, input: s.input ?? {} })),
      { onConflict: "request_id,position", ignoreDuplicates: true },
    );
  }
}

type StepResult = { output: unknown; model?: string; inputTokens?: number; outputTokens?: number };

async function runStep(admin: SupabaseClient, step: StepRow, req: RequestRow): Promise<StepResult> {
  const ctx = await loadBrandContext(admin, req.business_id);
  const date = isoDate(new Date(req.created_at));
  const plan = req.plan ? clampPlan(req.plan) : null;
  const strategy = plan ? await priorOutput<Strategy>(admin, req.id, "strategy") : null;
  const needPlan = () => { if (!plan) throw new EngineError("The plan for this request is missing. Please retry the first step.", false, "no plan"); return plan; };

  switch (step.kind) {
    case "plan": {
      const r = await generate({ schema: PlanSchema, system: SYSTEM, prompt: planPrompt(ctx, req.prompt, date), effort: "low", maxTokens: 8000 });
      return { ...r, output: clampPlan(r.data) };
    }
    case "strategy": {
      const r = await generate({ schema: StrategySchema, system: SYSTEM, prompt: strategyPrompt(ctx, req.prompt, needPlan(), date) });
      return { ...r, output: r.data };
    }
    case "advice": {
      const r = await generate({ schema: AdviceSchema, system: SYSTEM, prompt: advicePrompt(ctx, req.prompt, date) });
      return { ...r, output: r.data };
    }
    case "posts": {
      const p = needPlan();
      const batch = { count: step.input.count ?? 1, fromDay: step.input.fromDay ?? 1, toDay: step.input.toDay ?? p.timeframe_days };
      const r = await generate({ schema: PostsSchema, system: SYSTEM, prompt: postsPrompt(ctx, req.prompt, p, strategy, batch, date), maxTokens: 24000 });
      const posts: Post[] = r.data.posts.slice(0, batch.count).map((x) => ({ ...x, hashtags: cleanHashtags(x.hashtags) }));
      if (!posts.length) throw new EngineError("The AI didn't return any posts. Retrying usually fixes this.", true, "empty posts");
      return { ...r, output: { posts } };
    }
    case "reels": {
      const count = step.input.count ?? 1;
      const r = await generate({ schema: ReelsSchema, system: SYSTEM, prompt: reelsPrompt(ctx, req.prompt, needPlan(), strategy, count, date), maxTokens: 24000 });
      const reels: Reel[] = r.data.reels.slice(0, count).map((x) => ({ ...x, hashtags: cleanHashtags(x.hashtags) }));
      if (!reels.length) throw new EngineError("The AI didn't return any Reel scripts. Retrying usually fixes this.", true, "empty reels");
      return { ...r, output: { reels } };
    }
    case "offers": {
      const count = step.input.count ?? 1;
      const r = await generate({ schema: OffersSchema, system: SYSTEM, prompt: offersPrompt(ctx, req.prompt, needPlan(), count, date) });
      return { ...r, output: { offers: r.data.offers.slice(0, count) } };
    }
    case "calendar": {
      // No AI call: deterministic scheduling from the finished posts and reels.
      const p = needPlan();
      const { data: rows } = await admin.from("ai_steps").select("id, kind, output").eq("request_id", req.id).in("kind", ["posts", "reels"]).eq("status", "completed").order("position");
      const start = new Date(req.created_at); start.setUTCDate(start.getUTCDate() + 1);
      const { data: biz } = await admin.from("businesses").select("business_type").eq("id", req.business_id).single();
      return {
        output: buildCalendar({
          businessType: biz?.business_type ?? "other",
          startDate: isoDate(start),
          timeframeDays: p.timeframe_days,
          posts: (rows ?? []).filter((x) => x.kind === "posts").map((x) => ({ stepId: x.id, items: (x.output as { posts: Post[] }).posts })),
          reels: (rows ?? []).filter((x) => x.kind === "reels").map((x) => ({ stepId: x.id, items: (x.output as { reels: Reel[] }).reels })),
        }),
      };
    }
    default:
      throw new EngineError("This step type isn't supported.", false, step.kind);
  }
}

async function priorOutput<T>(admin: SupabaseClient, requestId: string, kind: string): Promise<T | null> {
  const { data } = await admin.from("ai_steps").select("output").eq("request_id", requestId).eq("kind", kind).eq("status", "completed").maybeSingle();
  return (data?.output as T) ?? null;
}

async function loadBrandContext(admin: SupabaseClient, businessId: string): Promise<BrandContext> {
  const [{ data: business }, { data: brand }, { count }] = await Promise.all([
    admin.from("businesses").select("name, business_type, location, language, website, instagram_url").eq("id", businessId).single(),
    admin.from("brand_profiles").select("description, target_customers, personality, goals").eq("business_id", businessId).maybeSingle(),
    admin.from("assets").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("kind", "photo"),
  ]);
  if (!business) throw new EngineError("This business no longer exists.", false, "business missing");
  return { business, brand, photoCount: count ?? 0 };
}

/** Put a failed step (and everything after it) back in the queue. Finished steps are kept. */
export async function retryFailedStep(requestId: string, stepId: string) {
  const admin = createAdminClient();
  const { data: step } = await admin.from("ai_steps").select("id, status").eq("id", stepId).eq("request_id", requestId).single();
  if (!step || step.status !== "failed") return false;
  await admin.from("ai_steps").update({ status: "pending", error: null, attempts: 0, locked_until: null, finished_at: null }).eq("id", stepId);
  await admin.from("ai_requests").update({ status: "queued" }).eq("id", requestId).eq("status", "needs_attention");
  return true;
}
