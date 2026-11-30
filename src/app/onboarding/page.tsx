import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupRequired } from "@/components/layout/setup-required";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Set up your business" };

export default async function OnboardingPage() {
  if (!isSupabaseConfigured) return <SetupRequired />;
  const ctx = await getAppContext();
  if (!ctx) redirect("/login?next=/onboarding");
  if (ctx.business) redirect("/");
  return <OnboardingWizard userId={ctx.user.id} firstName={ctx.user.fullName?.split(" ")[0] ?? null} />;
}
