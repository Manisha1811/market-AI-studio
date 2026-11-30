"use client";

import { Check, Sparkles, Construction } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NAV } from "@/lib/nav";
import { useAssistant } from "./assistant-dock";

/** Honest page for a section that becomes functional in a later build phase. */
export function PhasePage({ href, features, note }: { href: string; features: string[]; note?: string }) {
  const item = NAV.find((n) => n.href === href)!;
  const assistant = useAssistant();
  const Icon = item.icon;

  return (
    <>
      <PageHeader
        title={item.label}
        description={item.blurb}
        crumbs={[{ label: "Home", href: "/" }, { label: item.label }]}
        actions={
          <Button onClick={() => assistant.open(item.suggestions[0])}>
            <Sparkles className="h-4 w-4" /> Ask MarketAI
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader icon={<Icon className="h-4 w-4" />} title="What you'll be able to do here" />
          <CardBody>
            <ul className="grid gap-3 sm:grid-cols-2">
              {features.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                    <Check className="h-3 w-3" />
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <Card className="h-fit">
          <CardBody className="space-y-3">
            <div className="flex items-center gap-2">
              <Construction className="h-4 w-4 text-warning" aria-hidden />
              <Badge tone="warning">Arrives in Phase {item.phase}</Badge>
            </div>
            <p className="text-sm text-muted">
              This section is being built step by step. Nothing here shows invented data in the meantime.
            </p>
            {note && <p className="text-sm text-muted">{note}</p>}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
