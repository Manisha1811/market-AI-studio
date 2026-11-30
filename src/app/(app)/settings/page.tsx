import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <PhasePage
      href="/settings"
      features={[
        "Automation mode: Manual, Assisted (default) or Auto",
        "Spending and publishing limits, plus an instant pause button",
        "Connect Instagram, Facebook and LinkedIn through official APIs",
        "Team members and roles",
        "Notification preferences",
        "Full activity log of everything MarketAI does",
      ]}
    />
  );
}
