import {
  Home, Sparkles, PenLine, Clapperboard, Palette, Megaphone, CalendarDays,
  Images, BarChart3, Store, CreditCard, Settings, type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Short plain-English explanation shown on the page and in tooltips. */
  blurb: string;
  /** Build phase that makes this page fully functional. */
  phase: number;
  /** One-click prompts the universal assistant offers on this page. */
  suggestions: string[];
};

export const NAV: NavItem[] = [
  { href: "/", label: "Home", icon: Home, phase: 1,
    blurb: "Your marketing at a glance, and the fastest way to ask MarketAI for help.",
    suggestions: ["Create today's social media posts", "Plan my weekly marketing", "Give me ideas to attract more customers"] },
  { href: "/assistant", label: "AI Assistant", icon: Sparkles, phase: 4,
    blurb: "Tell MarketAI your goal in one sentence. It plans and creates everything, then asks for your approval.",
    suggestions: ["Promote my restaurant for the next seven days", "Create a complete monthly marketing strategy"] },
  { href: "/content", label: "Content Studio", icon: PenLine, phase: 5,
    blurb: "Posts, captions and hashtags for Instagram, Facebook and LinkedIn, written in your brand voice.",
    suggestions: ["Write a post about our new menu", "Create seven days of Instagram content"] },
  { href: "/video", label: "Video Studio", icon: Clapperboard, phase: 6,
    blurb: "Cinematic Reel concepts, storyboards and scripts, plus video generation once a provider is connected.",
    suggestions: ["Make a cinematic Reel for my resort", "Plan a 30-second Reel of our signature dish"] },
  { href: "/design", label: "Design Studio", icon: Palette, phase: 6,
    blurb: "Branded post designs, stories, banners and menus using your saved colours and logo.",
    suggestions: ["Design a weekend offer banner", "Create a festive Instagram story"] },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone, phase: 7,
    blurb: "Complete campaigns from one sentence: strategy, content, offers and schedule in one workspace.",
    suggestions: ["Create a Valentine's Day campaign for my hotel", "Create a weekend discount campaign"] },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, phase: 7,
    blurb: "Every draft, approved, scheduled and published post on one calendar. Drag to reschedule.",
    suggestions: ["Fill next week's calendar", "What should I post on Friday?"] },
  { href: "/media", label: "Media Library", icon: Images, phase: 8,
    blurb: "Your photos, logos, videos and generated designs in one place, ready to reuse.",
    suggestions: ["Which photos work best for Instagram?"] },
  { href: "/analytics", label: "Analytics", icon: BarChart3, phase: 8,
    blurb: "Real results from your connected social accounts, plus simple weekly AI reports.",
    suggestions: ["What worked this week?", "What should I improve next week?"] },
  { href: "/brand", label: "Brand Profile", icon: Store, phase: 3,
    blurb: "Everything MarketAI knows about your business. Fill it in once and it is used everywhere.",
    suggestions: ["Make my hotel look more luxurious on social media"] },
  { href: "/billing", label: "Billing", icon: CreditCard, phase: 10,
    blurb: "Your plan, AI usage this month and billing history.",
    suggestions: [] },
  { href: "/settings", label: "Settings", icon: Settings, phase: 9,
    blurb: "Automation mode, connected accounts, team members and notifications.",
    suggestions: [] },
];

/** Main sidebar groups, in order. */
export const NAV_GROUPS: { label: string; hrefs: string[] }[] = [
  { label: "", hrefs: ["/", "/assistant"] },
  { label: "Create", hrefs: ["/content", "/video", "/design"] },
  { label: "Plan & publish", hrefs: ["/campaigns", "/calendar", "/media", "/analytics"] },
  { label: "Account", hrefs: ["/brand", "/billing", "/settings"] },
];

export function navFor(pathname: string): NavItem {
  if (pathname === "/") return NAV[0];
  return NAV.slice(1).find((n) => pathname === n.href || pathname.startsWith(n.href + "/")) ?? NAV[0];
}

export const CURRENT_PHASE = 3;
