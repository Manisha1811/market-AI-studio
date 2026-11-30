import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return (
    <PhasePage
      href="/analytics"
      features={[
        "Reach, impressions, engagement, clicks and audience growth",
        "Real data from your connected social accounts",
        "MarketAI activity (content created, campaigns run) shown separately",
        "Simple weekly reports: what worked, what to improve, what to create next",
      ]}
      note="If a number isn't available from a platform, we'll say why instead of estimating it."
    />
  );
}
