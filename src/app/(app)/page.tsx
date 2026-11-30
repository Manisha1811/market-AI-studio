import { CheckCircle2 } from "lucide-react";
import { DashboardHero } from "@/components/dashboard/hero";
import { GettingStarted, Performance, PipelineCards, RecentActivity, Recommendations } from "@/components/dashboard/widgets";
import { getAppContext } from "@/lib/session";
import { listRequests } from "@/lib/actions/requests";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [ctx, sp] = await Promise.all([getAppContext(), searchParams]);
  const recent = await listRequests(ctx!.business!.id, 4);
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
      <PipelineCards />
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentActivity items={recent} />
        <Performance />
      </div>
    </div>
  );
}
