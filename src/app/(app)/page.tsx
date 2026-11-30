import { CheckCircle2 } from "lucide-react";
import { DashboardHero } from "@/components/dashboard/hero";
import { GettingStarted, Performance, PipelineCards, RecentActivity, Recommendations } from "@/components/dashboard/widgets";
import { getAppContext } from "@/lib/session";
import { listRequests } from "@/lib/actions/requests";
import { createClient } from "@/lib/supabase/server";
import type { PipelineData } from "@/components/dashboard/widgets";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [ctx, sp] = await Promise.all([getAppContext(), searchParams]);
  const recent = await listRequests(ctx!.business!.id, 4);
  const pipeline = await getPipeline(ctx!.business!.id);
  const notice = sp.welcome
    ? `Welcome to MarketAI! ${ctx?.business?.name ?? "Your business"} is all set up. Tell MarketAI what you'd like to grow.`
    : sp.password === "updated" ? "Your password has been updated."
    : sp.deleted ? "The business was deleted." : sp.saved ? "Your Brand Profile has been saved." : null;

  return (
    <div className="space-y-6">
      {notice && (
        <div role="status" className="flex items-center gap-3 rounded-2xl bg-success-soft px-4 py-3 text-sm font-medium text-success">
          <CheckCircle2 className="h-5 w-5 shrink-0" /> {notice}
        </div>
      )}
      <DashboardHero />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Recommendations />
        <GettingStarted brandDone={Boolean(ctx?.brand)} hasRequest={recent.length > 0} />
      </div>
      <PipelineCards data={pipeline} />
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentActivity items={recent} />
        <Performance />
      </div>
    </div>
  );
}

/** Real counts only: requests waiting for review and content the AI has actually produced. */
async function getPipeline(businessId: string): Promise<PipelineData> {
  const supabase = await createClient();
  const [{ data: pending }, { data: steps }] = await Promise.all([
    supabase.from("ai_requests").select("id, title, prompt").eq("business_id", businessId).eq("status", "needs_review").order("created_at", { ascending: false }).limit(10),
    supabase.from("ai_steps").select("request_id, kind, output").eq("business_id", businessId).in("kind", ["posts", "reels"]).eq("status", "completed").limit(200),
  ]);
  let posts = 0, reels = 0;
  const ids = new Set<string>();
  for (const s of steps ?? []) {
    const o = s.output as { posts?: unknown[]; reels?: unknown[] } | null;
    posts += o?.posts?.length ?? 0;
    reels += o?.reels?.length ?? 0;
    ids.add(s.request_id);
  }
  const { data: reqs } = ids.size
    ? await supabase.from("ai_requests").select("id, title, prompt").in("id", [...ids]).order("created_at", { ascending: false }).limit(4)
    : { data: [] as { id: string; title: string | null; prompt: string }[] };
  return {
    pending: (pending ?? []).map((r) => ({ id: r.id, title: r.title || r.prompt })),
    generated: { posts, reels, requests: (reqs ?? []).map((r) => ({ id: r.id, title: r.title || r.prompt })) },
  };
}
