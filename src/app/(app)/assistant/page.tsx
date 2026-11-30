import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { AssistantWorkspace } from "./workspace";

export const metadata: Metadata = { title: "AI Assistant" };

export default function AssistantPage() {
  return (
    <>
      <PageHeader
        title="MarketAI Assistant"
        description="Your personal AI marketing manager. Say what you want in one sentence; MarketAI plans it, creates it and asks for your approval."
        crumbs={[{ label: "Home", href: "/" }, { label: "AI Assistant" }]}
      />
      <Suspense>
        <AssistantWorkspace />
      </Suspense>
    </>
  );
}
