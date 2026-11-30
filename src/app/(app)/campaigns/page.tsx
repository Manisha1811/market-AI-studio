import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Campaigns" };

export default function Page() {
  return (
    <PhasePage
      href="/campaigns"
      features={[
        "A full campaign from one sentence",
        "Strategy, objective, audience and key message",
        "Posts, Reel concepts, designs and offers together",
        "Campaign schedule and calls to action",
        "Approve, edit, pause or cancel anytime",
        "Everything in one campaign workspace",
      ]}
    />
  );
}
