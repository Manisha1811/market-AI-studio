import { DashboardHero } from "@/components/dashboard/hero";
import { GettingStarted, Performance, PipelineCards, RecentActivity, Recommendations } from "@/components/dashboard/widgets";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <DashboardHero />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Recommendations />
        <GettingStarted />
      </div>
      <PipelineCards />
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentActivity />
        <Performance />
      </div>
    </div>
  );
}
