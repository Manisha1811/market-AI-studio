/**
 * Calendar occasions hospitality businesses commonly market around.
 * Only fixed-date or rule-based dates are listed here, so they are always correct.
 * Lunar-calendar festivals (Diwali, Eid, Holi, Chinese New Year...) move every year;
 * Phase 4 adds them from a maintained holiday data source rather than guessing dates.
 */
export type Occasion = { name: string; date: Date; idea: string; prompt: string };

type Rule = { name: string; idea: string; prompt: string; on: (year: number) => Date };

const fixed = (month: number, day: number) => (y: number) => new Date(y, month - 1, day);
/** nth weekday of a month, weekday 0 = Sunday. */
const nthWeekday = (month: number, weekday: number, n: number) => (y: number) => {
  const first = new Date(y, month - 1, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(y, month - 1, 1 + offset + (n - 1) * 7);
};

const RULES: Rule[] = [
  { name: "New Year's Day", on: fixed(1, 1), idea: "Brunch or recovery-menu offers", prompt: "Create a New Year's Day brunch campaign" },
  { name: "Valentine's Day", on: fixed(2, 14), idea: "Couples' dinners and romantic stays", prompt: "Create a Valentine's Day campaign" },
  { name: "International Women's Day", on: fixed(3, 8), idea: "Celebrate your team or a special menu", prompt: "Create an International Women's Day post series" },
  { name: "Mother's Day (US/IN)", on: nthWeekday(5, 0, 2), idea: "Family lunches and spa packages", prompt: "Create a Mother's Day campaign" },
  { name: "Father's Day (US/IN)", on: nthWeekday(6, 0, 3), idea: "Family dinners and gift vouchers", prompt: "Create a Father's Day campaign" },
  { name: "World Tourism Day", on: fixed(9, 27), idea: "Show off your location and local experiences", prompt: "Create a World Tourism Day post" },
  { name: "World Food Day", on: fixed(10, 16), idea: "Tell the story behind your signature dish", prompt: "Create a World Food Day post about our signature dish" },
  { name: "Halloween", on: fixed(10, 31), idea: "Themed cocktails, desserts or a party night", prompt: "Create a Halloween promotion" },
  { name: "Christmas", on: fixed(12, 25), idea: "Festive menus, Christmas Eve dinner, holiday stays", prompt: "Create a Christmas marketing campaign" },
  { name: "New Year's Eve", on: fixed(12, 31), idea: "Countdown party, set menu or staycation package", prompt: "Create a New Year's Eve party campaign" },
];

const DAY = 24 * 60 * 60 * 1000;

export function upcomingOccasions(from: Date, withinDays = 60, limit = 3): (Occasion & { daysAway: number })[] {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const out: (Occasion & { daysAway: number })[] = [];
  for (const year of [start.getFullYear(), start.getFullYear() + 1]) {
    for (const r of RULES) {
      const date = r.on(year);
      const daysAway = Math.round((date.getTime() - start.getTime()) / DAY);
      if (daysAway >= 0 && daysAway <= withinDays) out.push({ name: r.name, idea: r.idea, prompt: r.prompt, date, daysAway });
    }
  }
  return out.sort((a, b) => a.daysAway - b.daysAway).slice(0, limit);
}
