import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Billing" };

export default function Page() {
  return (
    <PhasePage
      href="/billing"
      features={[
        "Free, Pro and Business plans with a free trial",
        "Secure checkout with Stripe",
        "AI usage this month and plan limits",
        "Invoices and billing history",
      ]}
    />
  );
}
