import { NextResponse, type NextRequest } from "next/server";
import { getAppContext } from "@/lib/session";
import { queryContent } from "@/lib/content/query";
import { captionWithHashtags, type PostData, type ReelData } from "@/lib/content/schema";

/** Download the (filtered) content library as a spreadsheet-friendly CSV file. */
export async function GET(req: NextRequest) {
  const ctx = await getAppContext();
  if (!ctx?.business) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const { items } = await queryContent(ctx.business.id, sp, 1000);

  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = ["Type", "Platform", "Status", "Day", "Headline / title", "Body / hook", "Caption with hashtags", "Call to action", "Visual / voiceover", "Last edited"];
  const rows = items.map((i) => {
    if (i.kind === "post") {
      const p = i.data as PostData;
      return ["Post", p.platform, i.status, p.day, p.headline, p.body, captionWithHashtags(p.caption, p.hashtags), p.call_to_action, p.visual_suggestion, i.updated_at];
    }
    const r = i.data as ReelData;
    return ["Reel script", "instagram", i.status, r.day, r.title, r.hook, captionWithHashtags(r.caption, r.hashtags), "", r.voiceover, i.updated_at];
  });
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const name = `${ctx.business.name.replace(/[^\w-]+/g, "-").toLowerCase()}-content-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"` } });
}
