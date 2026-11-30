-- MarketAI Studio: core schema for accounts, businesses, brand profiles and media assets.
-- Every business-owned row is protected by Row Level Security (RLS):
-- a user can only see or change data of businesses they are a member of.

create extension if not exists pgcrypto;

-- ─────────────────────────── helpers ───────────────────────────
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ─────────────────────────── profiles ───────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 120));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────── businesses ───────────────────────────
create type public.business_role as enum ('viewer', 'editor', 'admin', 'owner');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  business_type text not null check (business_type in
    ('restaurant','cafe','hotel','resort','bar','bakery','cloud_kitchen','homestay','other')),
  location text not null check (char_length(trim(location)) between 2 and 160),
  language text not null default 'English' check (char_length(language) <= 40),
  website text check (website is null or website ~* '^https?://'),
  instagram_url text check (instagram_url is null or instagram_url ~* '^https://(www\.)?instagram\.com/'),
  facebook_url text check (facebook_url is null or facebook_url ~* '^https://(www\.|m\.)?facebook\.com/'),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

create table public.business_members (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.business_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index business_members_user_idx on public.business_members (user_id);

-- Is the current user a member of this business with at least this role?
-- SECURITY DEFINER avoids RLS recursion when policies call it.
create or replace function public.has_business_role(bid uuid, min_role public.business_role default 'viewer')
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.business_members m
    where m.business_id = bid and m.user_id = auth.uid() and m.role >= min_role
  );
$$;

-- ─────────────────────────── brand profiles ───────────────────────────
create table public.brand_profiles (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  description text check (char_length(description) <= 1000),
  target_customers text[] not null default '{}' check (cardinality(target_customers) <= 15),
  personality text[] not null default '{}' check (cardinality(personality) <= 10),
  goals text[] not null default '{}' check (cardinality(goals) <= 10),
  primary_color text not null default '#5C3DC9' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text not null default '#E07A29' check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_asset_id uuid,
  updated_at timestamptz not null default now()
);
create trigger brand_profiles_updated_at before update on public.brand_profiles
  for each row execute function public.set_updated_at();

-- ─────────────────────────── media assets ───────────────────────────
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('logo','photo','video','generated_image','design','other')),
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 255),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- files must live inside the owning business's folder
  constraint assets_path_in_business_folder check (storage_path like business_id::text || '/%')
);
create index assets_business_idx on public.assets (business_id, created_at desc);

alter table public.brand_profiles
  add constraint brand_profiles_logo_fk foreign key (logo_asset_id) references public.assets (id) on delete set null;

-- ─────────────────────────── RLS ───────────────────────────
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.brand_profiles enable row level security;
alter table public.assets enable row level security;

create policy "own profile: read"   on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile: update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Businesses are created only through create_business_with_profile() so membership is always set up atomically.
create policy "members read business" on public.businesses for select to authenticated using (public.has_business_role(id));
create policy "admins update business" on public.businesses for update to authenticated
  using (public.has_business_role(id, 'admin')) with check (public.has_business_role(id, 'admin'));
create policy "owners delete business" on public.businesses for delete to authenticated using (public.has_business_role(id, 'owner'));

create policy "members read team" on public.business_members for select to authenticated using (public.has_business_role(business_id));

create policy "members read brand" on public.brand_profiles for select to authenticated using (public.has_business_role(business_id));
create policy "editors update brand" on public.brand_profiles for update to authenticated
  using (public.has_business_role(business_id, 'editor')) with check (public.has_business_role(business_id, 'editor'));

create policy "members read assets" on public.assets for select to authenticated using (public.has_business_role(business_id));
create policy "editors add assets" on public.assets for insert to authenticated
  with check (public.has_business_role(business_id, 'editor') and created_by = auth.uid());
create policy "editors delete assets" on public.assets for delete to authenticated using (public.has_business_role(business_id, 'editor'));

-- ─────────────────────────── onboarding RPC ───────────────────────────
create or replace function public.create_business_with_profile(
  p_name text, p_business_type text, p_location text, p_language text,
  p_website text, p_instagram_url text, p_facebook_url text,
  p_description text, p_target_customers text[], p_personality text[], p_goals text[],
  p_primary_color text, p_secondary_color text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  bid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  -- abuse guard: plan limits arrive in Phase 10
  if (select count(*) from public.businesses where created_by = uid) >= 10 then
    raise exception 'business limit reached' using errcode = 'P0001';
  end if;

  insert into public.businesses (name, business_type, location, language, website, instagram_url, facebook_url, created_by)
  values (trim(p_name), p_business_type, trim(p_location), coalesce(nullif(p_language, ''), 'English'),
          nullif(p_website, ''), nullif(p_instagram_url, ''), nullif(p_facebook_url, ''), uid)
  returning id into bid;

  insert into public.business_members (business_id, user_id, role) values (bid, uid, 'owner');

  insert into public.brand_profiles (business_id, description, target_customers, personality, goals, primary_color, secondary_color)
  values (bid, nullif(trim(p_description), ''), coalesce(p_target_customers, '{}'), coalesce(p_personality, '{}'),
          coalesce(p_goals, '{}'), p_primary_color, p_secondary_color);

  return bid;
end $$;
revoke all on function public.create_business_with_profile from public, anon;
grant execute on function public.create_business_with_profile to authenticated;

-- ─────────────────────────── storage ───────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-assets', 'brand-assets', false, 8388608, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

-- First folder of every object path is the business id: "<business_id>/<file>"
create or replace function public.business_id_from_path(path text) returns uuid
language plpgsql immutable as $$
begin
  return (split_part(path, '/', 1))::uuid;
exception when others then
  return null;
end $$;

create policy "members read brand files" on storage.objects for select to authenticated
  using (bucket_id = 'brand-assets' and public.has_business_role(public.business_id_from_path(name)));
create policy "editors upload brand files" on storage.objects for insert to authenticated
  with check (bucket_id = 'brand-assets' and public.has_business_role(public.business_id_from_path(name), 'editor'));
create policy "editors delete brand files" on storage.objects for delete to authenticated
  using (bucket_id = 'brand-assets' and public.has_business_role(public.business_id_from_path(name), 'editor'));
