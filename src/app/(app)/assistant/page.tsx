import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { getAppContext, can } from "@/lib/session";
import { listRequests } from "@/lib/actions/requests";
import { AssistantWorkspace } from "./workspace";

export const metadata: Metadata = { title: "AI Assistant" };

export default async function AssistantPage() {
  const ctx = (await getAppContext())!;
  const requests = await listRequests(ctx.business!.id);
  return (
    <>
      <PageHeader
        title="MarketAI Assistant"
        description="Your personal AI marketing manager. Say what you want in one sentence; MarketAI plans it, creates it and asks for your approval."
        crumbs={[{ label: "Home", href: "/" }, { label: "AI Assistant" }]}
      />
      <Suspense>
        <AssistantWorkspace
          key={ctx.business!.id}
          initial={requests}
          userId={ctx.user.id}
          canWrite={can(ctx.business!.role, "editor")}
          businessName={ctx.business!.name}
        />
      </Suspense>
    </>
  );
}
