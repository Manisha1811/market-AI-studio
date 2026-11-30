import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Design Studio" };

export default function Page() {
  return (
    <PhasePage
      href="/design"
      features={[
        "Instagram posts, stories, banners and ads",
        "Restaurant menus and hotel offer flyers",
        "Festival creatives",
        "Uses your saved brand colours and logo automatically",
        "Image generation through a connected provider",
        "Edit, download and save to your Media Library",
      ]}
      note="Only your own assets and properly licensed images are used, never other brands' copyrighted material."
    />
  );
}
