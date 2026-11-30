-- Phase 3: requests to MarketAI are stored per business; owners can delete a business.

create table public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  prompt text not null check (char_length(trim(prompt)) between 4 and 1000),
  -- 'awaiting_engine' until the AI engine (Phase 4) picks requests up.
  status text not null default 'awaiting_engine'
    check (status in ('awaiting_engine','queued','running','needs_review','completed','failed','cancelled')),
  created_at timestamptz not null default now()
);
create index ai_requests_business_idx on public.ai_requests (business_id, created_at desc);
create index ai_requests_user_recent_idx on public.ai_requests (created_by, created_at desc);

alter table public.ai_requests enable row level security;

create policy "members read requests" on public.ai_requests for select to authenticated
  using (public.has_business_role(business_id));
create policy "editors create requests" on public.ai_requests for insert to authenticated
  with check (public.has_business_role(business_id, 'editor') and created_by = auth.uid() and status = 'awaiting_engine');
create policy "authors delete own requests" on public.ai_requests for delete to authenticated
  using (created_by = auth.uid() and public.has_business_role(business_id, 'editor'));

-- Abuse guard: at most 20 requests per user per minute (database-enforced, cannot be bypassed from the browser).
create or replace function public.ai_requests_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.ai_requests
      where created_by = new.created_by and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate limit: too many requests' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger ai_requests_rate_limit before insert on public.ai_requests
  for each row execute function public.ai_requests_rate_limit();

-- Members must never change their own role or business link through a plain update.
-- (No update policy exists on business_members, so updates are denied; this documents the intent.)
comment on table public.business_members is 'Membership changes only through server-side functions (team invites arrive in Phase 10).';

-- The business id of an asset must never change after upload.
create or replace function public.assets_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'assets cannot be modified, upload a new file instead';
end $$;
create trigger assets_no_update before update on public.assets
  for each row execute function public.assets_immutable();

-- brand_profiles.logo_asset_id must point to a logo of the same business.
create or replace function public.brand_logo_same_business() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.logo_asset_id is not null and not exists (
    select 1 from public.assets a
    where a.id = new.logo_asset_id and a.business_id = new.business_id and a.kind = 'logo'
  ) then
    raise exception 'logo must be a logo asset of the same business';
  end if;
  return new;
end $$;
create trigger brand_profiles_logo_check before insert or update of logo_asset_id on public.brand_profiles
  for each row execute function public.brand_logo_same_business();
