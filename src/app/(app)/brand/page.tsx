import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Brand Profile" };

export default function Page() {
  return (
    <PhasePage
      href="/brand"
      features={[
        "Business name, type, location and description",
        "Website, Instagram and Facebook links",
        "Target customers, language and brand personality",
        "Brand colours, logo and business photos",
        "Marketing goals",
        "Used automatically every time MarketAI creates something",
      ]}
      note="Sign-up and the onboarding wizard arrive in Phase 2; profile storage and editing in Phase 3. You'll only be asked once."
    />
  );
}
