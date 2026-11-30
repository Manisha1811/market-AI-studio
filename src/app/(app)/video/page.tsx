import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Video Studio" };

export default function Page() {
  return (
    <PhasePage
      href="/video"
      features={[
        "Start from a photo or a one-line idea",
        "Scene-by-scene storyboard with camera moves, drone and close-up shots",
        "Lighting direction, voiceover script and music mood",
        "9:16, 16:9 and 1:1 formats at 15, 30 or 60 seconds",
        "Ready-to-use prompts for AI video providers",
        "Generate and preview videos once a video provider is connected",
      ]}
      note="Scripts and storyboards are never presented as finished videos. A video only appears once a connected provider has actually generated it."
    />
  );
}
