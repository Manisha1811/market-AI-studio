import type { Metadata } from "next";
import { PhasePage } from "@/components/layout/phase-page";

export const metadata: Metadata = { title: "Content Studio" };

export default function Page() {
  return (
    <PhasePage
      href="/content"
      features={[
        "Promotional, product, offer, festival and brand-awareness posts",
        "Headline, main text, caption, call to action and hashtags in every result",
        "Formatting tuned for Instagram, Facebook and LinkedIn",
        "Suggested visual for each post",
        "Edit, regenerate, copy, download and save",
        "Always written in your saved brand voice and language",
      ]}
    />
  );
}
