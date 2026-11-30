import { NextResponse, after, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { advanceRequest } from "@/lib/ai/engine";
import { isAiConfigured } from "@/lib/ai/client";

export const maxDuration = 300;

/**
 * Nudge the engine to keep working on a request. Called by the progress screen while a
 * request is active, so work continues even if an earlier background run was cut short.
 * Idempotent: step leases make concurrent nudges harmless.
 */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "not found" }, { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // RLS: only members of the business can see the request
  const { data: req } = await supabase.from("ai_requests").select("id, status").eq("id", id).maybeSingle();
  if (!req) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (isAiConfigured() && (req.status === "queued" || req.status === "running")) {
    const { data: live } = await supabase.from("ai_steps").select("id").eq("request_id", id).eq("status", "running").gt("locked_until", new Date().toISOString()).limit(1);
    if (!live?.length) after(() => advanceRequest(id));
  }
  return NextResponse.json({ status: req.status });
}
