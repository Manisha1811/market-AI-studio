import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Media Library" };

export default function Page() {
  return (
    <PhasePage
      href="/media"
      features={[
        "Business photos, logos and videos in one place",
        "Generated images and designs saved automatically",
        "Reuse any asset without uploading again",
        "Private, secure storage only your team can access",
      ]}
    />
  );
}
