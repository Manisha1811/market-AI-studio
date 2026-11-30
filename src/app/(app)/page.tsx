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
  const [{ data: pending }, { count: posts }, { count: reels }, { data: recent }] = await Promise.all([
    supabase.from("ai_requests").select("id, title, prompt").eq("business_id", businessId).eq("status", "needs_review").order("created_at", { ascending: false }).limit(10),
    supabase.from("content_items").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("kind", "post"),
    supabase.from("content_items").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("kind", "reel"),
    supabase.from("content_items").select("id, kind, data").eq("business_id", businessId).order("updated_at", { ascending: false }).limit(4),
  ]);
  return {
    pending: (pending ?? []).map((r) => ({ id: r.id, title: r.title || r.prompt })),
    generated: {
      posts: posts ?? 0, reels: reels ?? 0,
      requests: (recent ?? []).map((r) => ({ id: r.id, title: (r.data as { headline?: string; title?: string }).headline ?? (r.data as { title?: string }).title ?? "Untitled" })),
    },
  };
}
