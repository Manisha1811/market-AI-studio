# MarketAI Studio

Your personal AI marketing manager for restaurants, cafés, hotels and resorts.

- Architecture and phase plan: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Status: **Phases 1–5 complete** (design system, dashboard, accounts, onboarding, Brand Profile, multiple businesses, AI marketing engine with review & approval, Content Studio)

## Run locally

Requires Node 20+ and Docker.

```bash
npm install
npx supabase start          # local database, login service, file storage, test inbox
npx supabase db reset       # applies supabase/migrations
cp .env.example .env.local  # paste the API URL + Publishable key that `supabase start` printed
npm run dev                 # http://localhost:3000
```

Emails sent locally (sign-up confirmation, password reset) are caught at http://127.0.0.1:54324.

## Go live with hosted Supabase

1. Create a project at supabase.com.
2. `npx supabase link --project-ref <your-ref>` then `npx supabase db push` (creates tables, security rules and the private `brand-assets` storage bucket).
3. Supabase dashboard → **Authentication → URL Configuration**: set *Site URL* to your domain and add `https://<your-domain>/auth/callback` to *Redirect URLs*.
4. Supabase dashboard → **Authentication → Emails → SMTP**: connect an email provider (Supabase's built-in sender is for testing only and heavily rate-limited).
5. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY` and `ANTHROPIC_API_KEY` in your hosting provider (e.g. Vercel). The last two are secret: server-side only.

If the Supabase variables are missing, the app shows a "Connect your database" screen instead of crashing.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (includes type checking) |
| `npm run typecheck` | TypeScript only |
