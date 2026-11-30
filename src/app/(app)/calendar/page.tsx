import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Calendar" };

export default function Page() {
  return (
    <PhasePage
      href="/calendar"
      features={[
        "Day, week and month views",
        "Drafts, approved, scheduled and published, each clearly labelled",
        "Drag and drop to reschedule",
        "Approved content placed automatically",
        "Campaign view across dates",
        "Posts marked published only when the platform confirms it",
      ]}
    />
  );
}
