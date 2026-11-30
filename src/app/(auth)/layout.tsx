import { Sparkles, CalendarCheck2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { SetupRequired } from "@/components/layout/setup-required";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupRequired />;
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <header><Logo /></header>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand to-[#2a1a63] p-12 text-white lg:flex lg:flex-col lg:justify-end">
        <div aria-hidden className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />
        <div className="relative max-w-md space-y-8">
          <p className="font-display text-4xl font-semibold leading-tight">Your whole marketing team, in one sentence.</p>
          <ul className="space-y-4 text-white/85">
            <li className="flex gap-3"><Sparkles className="h-5 w-5 shrink-0" /> Tell MarketAI your goal. It plans, writes and designs for you.</li>
            <li className="flex gap-3"><CalendarCheck2 className="h-5 w-5 shrink-0" /> Everything lands on one calendar, ready for your approval.</li>
            <li className="flex gap-3"><ShieldCheck className="h-5 w-5 shrink-0" /> Nothing is published without your say-so.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
