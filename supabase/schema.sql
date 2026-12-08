-- =============================================================================
-- TeXResume Studio — Supabase PostgreSQL Schema & Row-Level Security Policies
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. User Profiles & Plan Tier
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  plan text not null default 'free' check (plan in ('free', 'pass_90d', 'pro')),
  plan_expires_at timestamptz,
  ai_credits int not null default 10,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own non-billing profile fields"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Prevent authenticated users from escalating their own plan or AI credits via client SDK
create or replace function public.protect_profile_billing_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    if new.plan is distinct from old.plan
       or new.plan_expires_at is distinct from old.plan_expires_at
       or new.ai_credits is distinct from old.ai_credits then
      raise exception 'Billing columns can only be modified by server webhooks.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_billing on public.profiles;
create trigger trg_protect_profile_billing
  before update on public.profiles
  for each row execute procedure public.protect_profile_billing_columns();

-- Automatically provision profile on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Resumes (Master Profiles + Role-Tailored Forks)
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_resume_id uuid references public.resumes(id) on delete set null,
  template_id text not null default 'classic-swe',
  title text not null default 'Untitled Resume',
  mode text not null default 'form' check (mode in ('form', 'code')),
  structured_data jsonb,
  layout_settings jsonb not null default '{}'::jsonb,
  tex_source text not null,
  engine text not null default 'pdflatex' check (engine in ('pdflatex', 'xelatex')),
  public_slug text unique,
  is_public boolean not null default false,
  page_count int not null default 1,
  last_compiled_hash text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_resumes_user_id on public.resumes(user_id);
create index if not exists idx_resumes_public_slug on public.resumes(public_slug) where is_public = true;

alter table public.resumes enable row level security;

create policy "Users manage own resumes"
  on public.resumes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Public read access for published resume links"
  on public.resumes for select
  using (is_public = true and public_slug is not null);

-- 3. Resume Version Snapshots (Overleaf-style History)
create table if not exists public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text,
  tex_source text not null,
  structured_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_resume_versions_resume on public.resume_versions(resume_id, created_at desc);

alter table public.resume_versions enable row level security;

create policy "Users manage own resume versions"
  on public.resume_versions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. ATS & Job Description Tailor History
create table if not exists public.ats_analyses (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_title text,
  job_description text not null,
  match_score int not null,
  missing_keywords jsonb not null default '[]'::jsonb,
  suggested_diffs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.ats_analyses enable row level security;

create policy "Users manage own ATS analyses"
  on public.ats_analyses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Idempotent Billing & AI Credit Ledger (Dodo Payments + Razorpay)
create table if not exists public.billing_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('dodo', 'razorpay', 'stripe')),
  provider_event_id text unique not null,
  user_id uuid references public.profiles(id) on delete set null,
  plan text,
  amount_minor int,
  currency text,
  status text not null,
  created_at timestamptz not null default now()
);

alter table public.billing_events enable row level security;

create policy "Users view own billing events"
  on public.billing_events for select
  using (auth.uid() = user_id);
