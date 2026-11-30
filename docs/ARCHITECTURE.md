# MarketAI Studio — Architecture Plan

> The AI marketing manager for restaurants, cafés, hotels and resorts.
> Owners say what they want; the AI plans, creates, organises and asks for approval.

This document is the blueprint for all 10 build phases. It is written so a
non-technical founder can follow it; technical detail is in the boxed sections.

---

## 1. The big picture (simple version)

```
 ┌──────────────┐   one sentence    ┌──────────────────────┐
 │  Business    │ ────────────────▶ │  MarketAI Assistant   │
 │  owner       │                   │  (orchestrator)       │
 └──────────────┘ ◀──── review ──── └──────────┬───────────┘
        ▲            & approve                 │ breaks the goal into tasks
        │                                      ▼
        │            ┌────────────┬────────────┬────────────┬────────────┐
        │            │ Strategy   │ Content    │ Video      │ Design     │
        │            │ planner    │ writer     │ director   │ studio     │
        │            └────────────┴────────────┴────────────┴────────────┘
        │                                      │ saves every result
        │                                      ▼
        │            ┌──────────────────────────────────────────────────┐
        └─────────── │ Campaigns · Calendar · Media Library · Analytics │
                     └──────────────────────────────────────────────────┘
```

1. The owner fills in their **Brand Profile once** (onboarding).
2. They type a goal: *"I want more customers this weekend."*
3. The **orchestrator** reads the Brand Profile, decides which tasks are
   needed, and runs them as **background jobs** (strategy → posts → captions →
   Reel scripts → design briefs → calendar).
4. Every result is saved as a **draft** and appears on one **review screen**.
5. Nothing is published, sent or paid for until the owner approves — the
   **automation mode** (Manual / Assisted / Auto) decides what needs approval.

---

## 2. Technology choices

| Layer | Choice | Why |
|---|---|---|
| Web app | Next.js 15 (App Router) + TypeScript | Server components, API routes, Vercel-native |
| Styling | Tailwind CSS + CSS-variable design tokens | Brand colours can be injected per business |
| Auth | Supabase Auth (email, Google, magic link) | Works with Row Level Security |
| Database | Supabase PostgreSQL + RLS | Every row belongs to a business; users only see their own |
| Files | Supabase Storage (private buckets, signed URLs) | Logos, photos, generated media |
| Text AI | Anthropic API (Claude) with tool use | Orchestrator + content generation |
| Images | Provider adapter (e.g. any image API) | Swappable; "awaiting integration" until a key is set |
| Video | Provider adapter (e.g. any text/image-to-video API) | Scripts are never presented as finished videos |
| Payments | Stripe Checkout + Billing Portal + webhooks | Free / Pro / Business plans |
| Jobs | Postgres job table + worker (Vercel Cron / Supabase Edge Function) | Long AI runs survive page reloads; per-step retry |
| Hosting | Vercel | Preview deploys per branch |
| Monitoring | Structured logs + Sentry (optional) | Errors visible to us, friendly messages to users |

---

## 3. Folder structure

```
src/
  app/
    (marketing)/            public landing, pricing        (Phase 10)
    (auth)/                 login, signup, reset           (Phase 2)
    onboarding/             brand-profile wizard           (Phase 2)
    (app)/                  everything behind login
      page.tsx              Home dashboard                 (Phase 1)
      assistant/            AI chat + run review           (Phase 1 shell, Phase 4 engine)
      content/ video/ design/ campaigns/ calendar/
      media/ analytics/ brand/ billing/ settings/
    api/
      ai/run/               start an orchestrated run      (Phase 4)
      ai/steps/[id]/retry   retry one failed step          (Phase 4)
      webhooks/stripe/      billing events                 (Phase 10)
      integrations/meta/    OAuth + publish callbacks      (Phase 9)
  components/
    ui/                     design system primitives       (Phase 1)
    layout/                 shell, sidebar, assistant dock (Phase 1)
    dashboard/              home widgets                   (Phase 1)
  lib/
    ai/
      orchestrator.ts       plan → steps → results
      tools/                strategy, posts, captions, reels, designs, calendar
      prompts/              versioned prompt templates
      providers/            anthropic.ts, image/*.ts, video/*.ts (adapter interface)
    db/                     typed Supabase queries
    billing/                plans, usage metering
    integrations/           meta.ts, linkedin.ts (official APIs only)
    validation/             zod schemas shared by forms and API
supabase/
  migrations/               SQL schema + RLS policies
  functions/worker/         background job runner
```

---

## 4. Data model (Phase 3)

All tables carry `business_id`; RLS allows access only to members of that business.

| Table | Purpose |
|---|---|
| `profiles` | one row per user (name, avatar) |
| `businesses` | business name, type, location, language, website, socials |
| `business_members` | user ↔ business with role: `owner`, `admin`, `editor`, `viewer` |
| `brand_profiles` | description, audience, colours, personality, goals, logo asset |
| `assets` | media library: storage path, kind (photo/logo/video/generated), tags |
| `ai_requests` | what the owner asked for (Phase 3); status `awaiting_engine` until Phase 4 |
| `ai_runs` | one user request → status, goal, plan JSON, token usage |
| `ai_steps` | each step of a run: tool, input, output, status, error, attempts |
| `content_items` | post/reel/design/story: platform, headline, body, caption, CTA, hashtags, visual brief, status |
| `campaigns` | name, objective, audience, dates, status (draft/active/paused/cancelled/completed) |
| `schedule_entries` | content item ↔ date/time/platform; status draft → approved → scheduled → published |
| `publish_attempts` | platform response; **"published" is set only from a platform-confirmed ID** |
| `social_connections` | OAuth tokens (encrypted), scopes, expiry |
| `analytics_snapshots` | metrics pulled from platforms, with `source` = platform |
| `activity_log` | every AI/automation action, human-readable |
| `automation_settings` | mode, daily limits, allowed actions, paused flag |
| `subscriptions`, `usage_counters` | Stripe state and monthly AI credits |
| `notifications` | in-app notifications |

Content status machine (shown everywhere with the same badge colours):

```
draft ──approve──▶ approved ──schedule──▶ scheduled ──platform confirms──▶ published
  ▲                    │                       │
  └──── edit ──────────┘                       └── platform error ──▶ failed (retry)
```

---

## 5. The AI orchestration engine (Phase 4)

```
User message
   │
   ▼
1. Intent  ─ Claude classifies goal (e.g. "weekly_content", "festival_campaign")
2. Context ─ load Brand Profile, recent content, upcoming festivals, plan limits
3. Plan    ─ Claude returns a typed plan: [strategy, 7×post, captions, 3×reel, calendar]
4. Execute ─ each step = one row in ai_steps, run by the background worker
5. Assemble─ results grouped into a campaign + calendar drafts
6. Review  ─ approval screen; nothing external happens without approval
```

Rules built into the engine:

- **Typed outputs.** Every tool returns JSON validated by a zod schema; invalid
  output is retried once with the validation error, then marked failed.
- **Step isolation.** One failed step never deletes completed ones. The UI
  shows *what failed, why (in plain words), and a Retry button* for that step.
- **Brand-aware.** Brand Profile is injected into every prompt; users never
  write technical prompts.
- **Honest labelling.** Posting times are labelled "recommended" unless based
  on the business's own analytics. Video steps produce *scripts and prompts*;
  a video exists only after a provider returns a file.
- **Budget guard.** Usage is checked before a run starts, and tokens are
  metered per step.

---

## 6. Automation modes (Phase 9)

| Mode | AI may do on its own | Needs approval |
|---|---|---|
| Manual | generate drafts | everything else |
| **Assisted (default)** | generate, organise, put drafts on calendar | publishing, any external action |
| Auto | publish pre-approved content types within limits | spending, messaging, anything outside limits |

Hard rules in every mode: no publishing without a connected account and
permission, platform rules respected, no spending without explicit authorisation,
no promotional messages without consent, full activity log, one-click **Pause all
automation**.

---

## 7. Security

Roles (enforced in the database, mirrored in the UI):

| Role | Can |
|---|---|
| viewer | read everything in the business |
| editor | + edit brand profile, upload/remove media, send requests |
| admin | + edit business details (name, type, location, links) |
| owner | + delete the business |


- Supabase RLS on every table; service-role key used only in server code.
- Inputs validated with zod on client and server.
- Rate limiting per user and per IP on AI and auth routes.
- OAuth tokens encrypted at rest; secrets only in environment variables.
- Storage buckets private; signed, expiring URLs.
- Stripe webhooks verified by signature; plan state comes only from Stripe.

---

## 8. Phase plan

> Phase 2 pulled the core tables (`profiles`, `businesses`, `business_members`,
> `brand_profiles`, `assets`) forward from Phase 3, because onboarding has to save
> somewhere real. See `supabase/migrations/`.

| Phase | Delivers | Status |
|---|---|---|
| 1 | Design system, app shell, sidebar, universal assistant dock, Home dashboard | **Done** |
| 2 | Supabase Auth (signup/login/reset), onboarding wizard, core schema + RLS + private storage | **Done** |
| 3 | Brand Profile editing, logo/photo management, multiple businesses + switcher, requests stored in DB, role rules, delete business | **Done** |
| 4 | Orchestrator, durable step queue with leases, per-step retry, progress + review/approval screen, token tracking | **Done** |
| 5 | Content Studio: library, editor with platform limits, regenerate one item, version history, direct post generation, copy/download/CSV | **Done** |
| 6 | Video Studio (storyboards, prompts, provider adapter) + Design Studio | Next |
| 7 | Campaign workspace + calendar (day/week/month, drag-and-drop) | |
| 8 | Media Library (Storage) + Analytics centre (honest data sources) | |
| 9 | Meta/LinkedIn official APIs, publishing, automation modes | |
| 10 | Stripe plans, usage limits, teams/roles, notifications, deploy | |

Every phase ends with: run the app, test the new features, fix errors, check
mobile, verify database permissions, and a plain-English summary of what's done
and what external setup is needed.

---

## 9. How the AI engine runs (Phase 4, as built)

- `ai_requests` = what the owner asked; `ai_steps` = ordered steps (plan → strategy/advice → posts (≤7 per step) → reels (≤3 per step) → calendar → offers).
- Model: `claude-opus-5-5` with structured outputs (Zod schemas in `src/lib/ai/schemas.ts`) and server-side refusal fallbacks.
- Triggers: the server action that creates a request starts work with `after()`; the progress screen nudges `POST /api/requests/:id/advance` every 20 s while active. Workers claim steps with a 4-minute lease (`claim_next_step`), so duplicate triggers are harmless and crashed work resumes.
- Errors: the SDK retries network/429/5xx twice; the engine retries a step once more for transient or malformed answers; otherwise the step fails with a plain-English message and the owner can retry just that step. Finished steps are never redone.
- The calendar step is deterministic (no AI): times are labelled as general recommendations.
- Writes use the server-only secret key; users can only read results and record approvals through `review_step()`.
- Without `ANTHROPIC_API_KEY`, requests are saved as "Waiting for AI connection" and nothing is generated.

## 10. Content Studio (Phase 5, as built)

- `content_items`: one row per post / Reel (from campaigns, created in the studio, or duplicated). Status `draft` → `approved`.
- `content_item_versions`: written by a trigger before every change, with the reason (edit / regenerate / restore). Users can read but never write or delete history.
- Saves go through `save_content_item()` (runs with the caller's own permissions) so the reason is recorded; a trigger blocks moving items between businesses or changing their origin.
- Editing an approved item returns it to draft. Approving a section on the review screen approves its items.
- Regenerate and "Create posts" call Claude with the Brand Profile; usage is recorded in `usage_events` (limit: 10 AI actions per user per minute).
- CSV export is filtered by the same RLS-protected query and escapes spreadsheet formulas.
