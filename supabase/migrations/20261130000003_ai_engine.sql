-- Phase 4: AI orchestration engine.
-- A request is broken into steps (plan → strategy → posts → reels → offers → calendar).
-- Steps are a durable job queue: completed work is never lost, failed steps can be retried alone.
-- Only the server (service role) writes steps; users read them and record approvals through checked functions.

alter table public.ai_requests drop constraint ai_requests_status_check;
alter table public.ai_requests add constraint ai_requests_status_check check (status in
  ('awaiting_engine','queued','running','needs_review','needs_attention','approved','cancelled'));
alter table public.ai_requests
  add column title text check (char_length(title) <= 160),
  add column plan jsonb,
  add column input_tokens integer not null default 0,
  add column output_tokens integer not null default 0,
  add column started_at timestamptz,
  add column finished_at timestamptz,
  add column updated_at timestamptz not null default now();
create trigger ai_requests_updated_at before update on public.ai_requests
  for each row execute function public.set_updated_at();

create table public.ai_steps (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.ai_requests (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  position integer not null,
  kind text not null check (kind in ('plan','strategy','advice','posts','reels','offers','calendar')),
  label text not null,
  input jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending','running','completed','failed','skipped')),
  output jsonb,
  error text,                    -- plain-English message shown to the owner
  attempts integer not null default 0,
  locked_until timestamptz,      -- lease: a crashed worker's step becomes claimable again
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  review_status text not null default 'pending' check (review_status in ('pending','approved','changes_requested')),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, position)
);
create index ai_steps_request_idx on public.ai_steps (request_id, position);
create index ai_steps_business_idx on public.ai_steps (business_id);

alter table public.ai_steps enable row level security;
create policy "members read steps" on public.ai_steps for select to authenticated
  using (public.has_business_role(business_id));
-- no insert/update/delete policies: only the server's service role writes steps

-- Claim the next runnable step of a request (in order). Returns nothing when the request is
-- finished, blocked by a failed step, or another worker holds a live lease.
create or replace function public.claim_next_step(p_request_id uuid, p_lease_seconds integer default 240)
returns setof public.ai_steps language plpgsql security definer set search_path = '' as $$
declare s public.ai_steps;
begin
  select * into s from public.ai_steps
   where request_id = p_request_id and status not in ('completed','skipped')
   order by position limit 1
   for update skip locked;
  if not found then return; end if;
  if s.status = 'failed' then return; end if;
  if s.status = 'running' and s.locked_until > now() then return; end if;
  update public.ai_steps
     set status = 'running', attempts = attempts + 1, locked_until = now() + make_interval(secs => p_lease_seconds),
         started_at = coalesce(started_at, now()), error = null
   where id = s.id
  returning * into s;
  return next s;
end $$;
revoke all on function public.claim_next_step from public, anon, authenticated;

-- Owners/admins/editors approve or request changes on a finished step.
create or replace function public.review_step(p_step_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.ai_steps;
begin
  if p_decision not in ('approved','changes_requested','pending') then raise exception 'invalid decision'; end if;
  select * into s from public.ai_steps where id = p_step_id;
  if not found or not public.has_business_role(s.business_id, 'editor') then raise exception 'not allowed' using errcode = '42501'; end if;
  if s.status <> 'completed' or s.kind = 'plan' then raise exception 'only finished results can be reviewed'; end if;
  update public.ai_steps set review_status = p_decision, reviewed_by = auth.uid(), reviewed_at = now() where id = p_step_id;
  -- when every reviewable result is approved, the whole request is approved
  update public.ai_requests r set status = case
      when not exists (select 1 from public.ai_steps x where x.request_id = r.id and x.kind <> 'plan' and x.status = 'completed' and x.review_status <> 'approved')
       and not exists (select 1 from public.ai_steps x where x.request_id = r.id and x.status in ('pending','running','failed'))
      then 'approved' else 'needs_review' end
   where r.id = s.request_id and r.status in ('needs_review','approved');
end $$;
revoke all on function public.review_step from public, anon;
grant execute on function public.review_step to authenticated;
