import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupRequired } from "@/components/layout/setup-required";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Set up your business" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const addingAnother = (await searchParams).new === "1";
  if (!isSupabaseConfigured) return <SetupRequired />;
  const ctx = await getAppContext();
  if (!ctx) redirect("/login?next=/onboarding");
  if (ctx.business && !addingAnother) redirect("/");
  return (
    <OnboardingWizard
      userId={ctx.user.id}
      firstName={ctx.user.fullName?.split(" ")[0] ?? null}
      addingAnother={Boolean(ctx.business)}
    />
  );
}
