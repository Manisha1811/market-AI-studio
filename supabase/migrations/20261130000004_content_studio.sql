-- Phase 5: Content Studio. Every generated post / Reel becomes an editable content item
-- with version history. Usage of standalone AI actions is recorded for plan limits (Phase 10).

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  request_id uuid references public.ai_requests (id) on delete set null,
  step_id uuid references public.ai_steps (id) on delete set null,
  item_index integer,
  kind text not null check (kind in ('post','reel')),
  platform text not null check (platform in ('instagram','facebook','linkedin')),
  content_type text,
  day integer,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 32000),
  status text not null default 'draft' check (status in ('draft','approved')),
  source text not null default 'campaign' check (source in ('campaign','studio','duplicate')),
  version integer not null default 1,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (step_id, item_index)
);
create index content_items_business_idx on public.content_items (business_id, created_at desc);
create index content_items_request_idx on public.content_items (request_id);

create table public.content_item_versions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.content_items (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  version integer not null,
  data jsonb not null,
  platform text not null,
  reason text not null default 'edit' check (reason in ('edit','regenerate','restore')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (item_id, version)
);
create index content_item_versions_item_idx on public.content_item_versions (item_id, version desc);

create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('regenerate','studio_generate')),
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index usage_events_business_idx on public.usage_events (business_id, created_at desc);

-- Before every content change: keep the previous version, bump the version number,
-- and stop anyone moving an item to another business or changing what kind it is.
create or replace function public.content_items_before_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.business_id <> old.business_id or new.kind <> old.kind
     or new.request_id is distinct from old.request_id or new.step_id is distinct from old.step_id
     or new.item_index is distinct from old.item_index or new.source <> old.source or new.created_by is distinct from old.created_by then
    raise exception 'these fields cannot be changed';
  end if;
  if new.data is distinct from old.data or new.platform <> old.platform then
    insert into public.content_item_versions (item_id, business_id, version, data, platform, reason, created_by)
    values (old.id, old.business_id, old.version, old.data, old.platform,
            coalesce(nullif(current_setting('marketai.change_reason', true), ''), 'edit'), auth.uid());
    new.version := old.version + 1;
    -- an edited item needs approving again
    if new.status = old.status and old.status = 'approved' then new.status := 'draft'; end if;
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), old.updated_by);
  return new;
end $$;
create trigger content_items_before_update before update on public.content_items
  for each row execute function public.content_items_before_update();

alter table public.content_items enable row level security;
alter table public.content_item_versions enable row level security;
alter table public.usage_events enable row level security;

create policy "members read content" on public.content_items for select to authenticated using (public.has_business_role(business_id));
create policy "editors add content" on public.content_items for insert to authenticated
  with check (public.has_business_role(business_id, 'editor') and created_by = auth.uid() and source in ('studio','duplicate') and status = 'draft');
create policy "editors edit content" on public.content_items for update to authenticated
  using (public.has_business_role(business_id, 'editor')) with check (public.has_business_role(business_id, 'editor'));
create policy "editors delete content" on public.content_items for delete to authenticated using (public.has_business_role(business_id, 'editor'));

create policy "members read versions" on public.content_item_versions for select to authenticated using (public.has_business_role(business_id));
create policy "members read usage" on public.usage_events for select to authenticated using (public.has_business_role(business_id));
-- versions and usage are written only by the trigger / server

-- Turn finished post and Reel steps into content items (idempotent). Used by the engine and the backfill below.
create or replace function public.materialize_step_content(p_step_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare s public.ai_steps; n integer := 0;
begin
  select * into s from public.ai_steps where id = p_step_id;
  if not found or s.status <> 'completed' or s.kind not in ('posts','reels') then return 0; end if;
  if s.kind = 'posts' then
    insert into public.content_items (business_id, request_id, step_id, item_index, kind, platform, content_type, day, data, status, created_by)
    select s.business_id, s.request_id, s.id, (e.ord - 1)::int, 'post', coalesce(e.value->>'platform', 'instagram'), e.value->>'content_type',
           nullif(e.value->>'day', '')::int, e.value, case when s.review_status = 'approved' then 'approved' else 'draft' end,
           (select created_by from public.ai_requests where id = s.request_id)
      from jsonb_array_elements(s.output->'posts') with ordinality as e(value, ord)
    on conflict (step_id, item_index) do nothing;
  else
    insert into public.content_items (business_id, request_id, step_id, item_index, kind, platform, content_type, day, data, status, created_by)
    select s.business_id, s.request_id, s.id, (e.ord - 1)::int, 'reel', 'instagram', 'reel',
           nullif(e.value->>'day', '')::int, e.value, case when s.review_status = 'approved' then 'approved' else 'draft' end,
           (select created_by from public.ai_requests where id = s.request_id)
      from jsonb_array_elements(s.output->'reels') with ordinality as e(value, ord)
    on conflict (step_id, item_index) do nothing;
  end if;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.materialize_step_content from public, anon, authenticated;

do $$ declare r record; begin
  for r in select id from public.ai_steps where status = 'completed' and kind in ('posts','reels') loop
    perform public.materialize_step_content(r.id);
  end loop;
end $$;

-- Reviewing a section on the review screen also approves (or un-approves) its items.
create or replace function public.review_step(p_step_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.ai_steps;
begin
  if p_decision not in ('approved','changes_requested','pending') then raise exception 'invalid decision'; end if;
  select * into s from public.ai_steps where id = p_step_id;
  if not found or not public.has_business_role(s.business_id, 'editor') then raise exception 'not allowed' using errcode = '42501'; end if;
  if s.status <> 'completed' or s.kind = 'plan' then raise exception 'only finished results can be reviewed'; end if;
  update public.ai_steps set review_status = p_decision, reviewed_by = auth.uid(), reviewed_at = now() where id = p_step_id;
  update public.content_items set status = case when p_decision = 'approved' then 'approved' else 'draft' end where step_id = p_step_id;
  update public.ai_requests r set status = case
      when not exists (select 1 from public.ai_steps x where x.request_id = r.id and x.kind <> 'plan' and x.status = 'completed' and x.review_status <> 'approved')
       and not exists (select 1 from public.ai_steps x where x.request_id = r.id and x.status in ('pending','running','failed'))
      then 'approved' else 'needs_review' end
   where r.id = s.request_id and r.status in ('needs_review','approved');
end $$;
