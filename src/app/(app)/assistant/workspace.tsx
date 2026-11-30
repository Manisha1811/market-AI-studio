"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles, Clock, Trash2, Check } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PromptBox } from "@/components/layout/prompt-box";
import { clearRequests, loadRequests, saveRequest, validateRequest, type SavedRequest } from "@/lib/requests";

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

export function AssistantWorkspace() {
  const params = useSearchParams();
  const router = useRouter();
  const [requests, setRequests] = useState<SavedRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const handled = useRef<string | null>(null);

  useEffect(() => {
    setRequests(loadRequests());
    setLoaded(true);
  }, []);

  // A request arriving from Home or the assistant dock (?q=...) is saved once, then removed from the URL.
  useEffect(() => {
    const q = params.get("q");
    if (!q || handled.current === q) return;
    handled.current = q;
    if (!validateRequest(q)) add(q);
    router.replace("/assistant", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function add(text: string) {
    const req = saveRequest(text);
    setRequests((prev) => [req, ...prev.filter((r) => r.id !== req.id)].slice(0, 50));
  }

  function clearAll() {
    clearRequests();
    setRequests([]);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Card>
          <CardBody>
            <PromptBox onSubmit={add} placeholder="e.g. Promote my restaurant for the next seven days" />
          </CardBody>
        </Card>

        <section aria-labelledby="requests-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="requests-heading" className="text-sm font-semibold">Your requests</h2>
            {requests.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAll}>
                <Trash2 className="h-4 w-4" /> Clear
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

          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="animate-fade-up space-y-2">
                <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-brand-ink">
                  {r.text}
                </div>
                <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-border bg-surface px-4 py-3 text-sm">
                  <div className="mb-1 flex items-center gap-2">
                    <Badge tone="warning">Awaiting integration</Badge>
                    <span className="text-xs text-subtle">
                      {new Date(r.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </div>
                  <p className="text-muted">
                    I&apos;ve saved this request. The AI engine is switched on in Phase 4; until then I can&apos;t
                    generate content, and I won&apos;t pretend to. Your request will be here when it&apos;s ready.
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {requests.length > 0 && (
            <p className="text-xs text-subtle">Saved in this browser only for now. Your account will store them from Phase 3.</p>
          )}
        </section>
      </div>

      <aside>
        <Card className="lg:sticky lg:top-24">
          <CardHeader
            icon={<Clock className="h-4 w-4" />}
            title="What MarketAI will do"
            description="One sentence from you starts this whole workflow (from Phase 4)."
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
