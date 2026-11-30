"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles, Clock, Trash2, Check, Loader2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { statusOf } from "@/lib/ai/status";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PromptBox } from "@/components/layout/prompt-box";
import { clearLegacyRequests, loadLegacyRequests, validateRequest } from "@/lib/requests";
import { clearMyRequestsAction, createRequestAction, importLocalRequestsAction, type RequestRow } from "@/lib/actions/requests";

const WORKFLOW = [
  "Understand your goal",
  "Read your Brand Profile",
  "Identify your audience",
  "Choose the tasks needed",
  "Write a strategy",
  "Create posts",
  "Write captions & hashtags",
  "Prepare design briefs",
  "Script Reels",
  "Organise into a campaign",
  "Save everything",
  "Ask for your approval",
];

export function AssistantWorkspace({ initial, userId, canWrite, businessName }: { initial: RequestRow[]; userId: string; canWrite: boolean; businessName: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const [requests, setRequests] = useState<RequestRow[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const handled = useRef<string | null>(null);
  const loaded = true;

  useEffect(() => setRequests(initial), [initial]);
  const anyActive = requests.some((r) => r.status === "queued" || r.status === "running");
  useEffect(() => {
    if (!anyActive) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [anyActive, router]);

  // Move requests typed before accounts existed (stored in this browser) into the account, once.
  useEffect(() => {
    const legacy = loadLegacyRequests();
    if (!legacy.length || !canWrite) return;
    importLocalRequestsAction(legacy).then((r) => { if (r.ok) { clearLegacyRequests(); router.refresh(); } });
  }, [canWrite, router, userId]);

  // A request arriving from Home or the assistant dock (?q=...) is saved once, then removed from the URL.
  useEffect(() => {
    const q = params.get("q");
    if (!q || handled.current === q) return;
    handled.current = q;
    router.replace("/assistant", { scroll: false });
    if (!validateRequest(q)) add(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function add(text: string) {
    setError(null);
    startTransition(async () => {
      const r = await createRequestAction(text);
      if (r.ok) {
        setRequests((prev) => [r.request, ...prev.filter((x) => x.id !== r.request.id)]);
        router.push(`/assistant/${r.request.id}`);
      } else setError(r.message);
    });
  }

  function clearAll() {
    startTransition(async () => {
      const r = await clearMyRequestsAction();
      if (r.ok) { setRequests((prev) => prev.filter(() => false)); router.refresh(); }
      else setError("We couldn't clear your requests. Please try again.");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Card>
          <CardBody>
            {canWrite ? (
              <PromptBox onSubmit={add} placeholder="e.g. Promote my restaurant for the next seven days" />
            ) : (
              <p className="text-sm text-muted">You have view-only access to {businessName}. Ask an owner or admin for editor access to send requests.</p>
            )}
            {pending && <p className="mt-2 flex items-center gap-2 text-sm text-muted" role="status"><Loader2 className="h-4 w-4 animate-spin" /> Saving…</p>}
            {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
          </CardBody>
        </Card>

        <section aria-labelledby="requests-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="requests-heading" className="text-sm font-semibold">Your requests</h2>
            {requests.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAll} disabled={pending}>
                <Trash2 className="h-4 w-4" /> Clear mine
              </Button>
            )}
          </div>

          {loaded && requests.length === 0 && (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No requests yet"
              description="Type a goal above, like “Create a weekend discount campaign”."
            />
          )}

          <ul className="space-y-2.5">
            {requests.map((r) => {
              const st = statusOf(r.status);
              return (
                <li key={r.id} className="animate-fade-up">
                  <Link href={`/assistant/${r.id}`} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-brand/50 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.title || r.prompt}</p>
                      {r.title && <p className="truncate text-sm text-muted">“{r.prompt}”</p>}
                      <p className="mt-0.5 text-xs text-subtle">{new Date(r.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                    </div>
                    <Badge tone={st.tone} className="w-fit shrink-0">{st.active && <Loader2 className="h-3 w-3 animate-spin" />}{st.label}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
          {requests.length > 0 && (
            <p className="text-xs text-subtle">Saved to {businessName}. Everyone on your team sees the same list.</p>
          )}
        </section>
      </div>

      <aside>
        <Card className="lg:sticky lg:top-24">
          <CardHeader
            icon={<Clock className="h-4 w-4" />}
            title="What MarketAI does"
            description="One sentence from you starts this whole workflow."
          />
          <CardBody>
            <ol className="space-y-2.5">
              {WORKFLOW.map((step, i) => (
                <li key={step} className="flex items-center gap-3 text-sm">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-muted">
                    {i === WORKFLOW.length - 1 ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
