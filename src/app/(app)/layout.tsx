import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { AssistantProvider } from "@/components/layout/assistant-dock";
import { SetupRequired } from "@/components/layout/setup-required";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAppContext, initials } from "@/lib/session";
import { businessTypeLabel } from "@/lib/options";

/** Allows background AI work started from server actions to run up to 5 minutes. */
export const maxDuration = 300;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupRequired />;
  const ctx = await getAppContext();
  if (!ctx) redirect("/login");
  if (!ctx.business) redirect("/onboarding");

  const business = {
    id: ctx.business.id,
    name: ctx.business.name,
    type: businessTypeLabel(ctx.business.business_type),
    logoUrl: ctx.logoUrl,
    all: ctx.businesses.map((b) => ({ id: b.id, name: b.name, type: businessTypeLabel(b.business_type) })),
  };
  const account = { name: ctx.user.fullName, email: ctx.user.email, initials: initials(ctx.user.fullName, ctx.user.email) };

  return (
    <AssistantProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      <div className="flex min-h-screen">
        <Sidebar business={business} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar account={account} business={business} />
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pt-8">
            {children}
          </main>
        </div>
      </div>
    </AssistantProvider>
  );
}
