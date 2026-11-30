import { Database } from "lucide-react";
import { Logo } from "./logo";

/** Shown instead of crashing when Supabase keys haven't been configured yet. */
export function SetupRequired() {
  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <header><Logo /></header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-warning-soft text-warning"><Database className="h-5 w-5" /></span>
          <h1 className="mt-4 font-display text-2xl font-semibold">Connect your database to continue</h1>
          <p className="mt-2 text-muted">
            MarketAI uses Supabase for accounts, data and file storage. It isn&apos;t configured on this server yet.
          </p>
          <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm text-muted">
            <li>Create a project at supabase.com (or run <code className="rounded bg-surface-2 px-1">npx supabase start</code> locally).</li>
            <li>Apply the database setup: <code className="rounded bg-surface-2 px-1">npx supabase db push</code>.</li>
            <li>Set <code className="rounded bg-surface-2 px-1">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="rounded bg-surface-2 px-1">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, then restart.</li>
          </ol>
        </div>
      </main>
    </div>
  );
}
