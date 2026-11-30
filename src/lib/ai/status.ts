import type { BadgeTone } from "@/components/ui/badge";

/** One label and colour per request status, used on every screen. */
export const REQUEST_STATUS: Record<string, { label: string; tone: BadgeTone; active?: boolean }> = {
  awaiting_engine: { label: "Waiting for AI connection", tone: "warning" },
  queued: { label: "Starting…", tone: "info", active: true },
  running: { label: "Working…", tone: "brand", active: true },
  needs_review: { label: "Ready for review", tone: "accent" },
  needs_attention: { label: "Needs attention", tone: "danger" },
  approved: { label: "Approved", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const statusOf = (s: string) => REQUEST_STATUS[s] ?? { label: s, tone: "neutral" as BadgeTone };
