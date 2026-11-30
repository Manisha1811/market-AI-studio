import type { CalendarEntry, CalendarOutput, Post, Reel } from "./schemas";

/**
 * General best-practice posting times for hospitality (local time). These are labelled as
 * recommendations everywhere; real timing comes from the business's own analytics in Phase 8.
 */
const TIMES: Record<string, { post: string[]; reel: string }> = {
  restaurant: { post: ["11:30", "18:00"], reel: "19:30" },
  cafe: { post: ["08:00", "15:00"], reel: "12:30" },
  bakery: { post: ["07:30", "15:00"], reel: "12:30" },
  bar: { post: ["17:00", "20:00"], reel: "21:00" },
  cloud_kitchen: { post: ["12:00", "19:00"], reel: "20:00" },
  hotel: { post: ["10:00", "19:00"], reel: "20:00" },
  resort: { post: ["10:00", "19:00"], reel: "20:00" },
  homestay: { post: ["10:00", "19:00"], reel: "20:00" },
  other: { post: ["11:00", "18:00"], reel: "19:30" },
};

export const TIMING_NOTE =
  "Times are general best-practice suggestions for your type of business, not based on your own audience data. They'll improve once your social accounts are connected.";

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function buildCalendar(opts: {
  businessType: string;
  startDate: string; // YYYY-MM-DD, first day of the plan
  timeframeDays: number;
  posts: { stepId: string; items: Post[] }[];
  reels: { stepId: string; items: Reel[] }[];
}): CalendarOutput {
  const t = TIMES[opts.businessType] ?? TIMES.other;
  const perDay = new Map<string, number>();
  const entries: CalendarEntry[] = [];
  const dayOf = (d: number) => Math.min(Math.max(1, Math.round(d || 1)), opts.timeframeDays) - 1;

  for (const group of opts.posts) {
    group.items.forEach((p, index) => {
      const date = addDays(opts.startDate, dayOf(p.day));
      const n = perDay.get(date) ?? 0;
      perDay.set(date, n + 1);
      entries.push({ date, time: t.post[n % t.post.length], platform: p.platform, kind: "post", title: p.headline, stepId: group.stepId, index });
    });
  }
  for (const group of opts.reels) {
    group.items.forEach((r, index) => {
      entries.push({ date: addDays(opts.startDate, dayOf(r.day)), time: t.reel, platform: "instagram", kind: "reel", title: r.title, stepId: group.stepId, index });
    });
  }
  entries.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return { entries, timing_note: TIMING_NOTE, start_date: opts.startDate };
}
