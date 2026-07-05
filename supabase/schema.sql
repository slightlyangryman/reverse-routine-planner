-- ============================================================
-- Reverse Routine Planner : Supabase schema + RLS
-- Supabase SQL Editor에 전체 붙여넣고 Run 하면 됩니다.
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  timezone text not null default 'Asia/Seoul',
  daily_capacity_minutes integer not null default 240,
  weekday_capacity_minutes integer not null default 240,
  weekend_capacity_minutes integer not null default 360,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- categories ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#2E6E4E',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- goals ----------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null,
  goal_type text not null check (goal_type in ('progress','time','frequency','check','hybrid')),
  current_value numeric not null default 0,
  target_value numeric,
  unit text,
  deadline date,
  minutes_per_unit integer,
  fixed_minutes_per_day integer,
  weekly_target_count integer,
  max_daily_amount numeric,
  priority text not null default 'medium' check (priority in ('high','medium','low')),
  repeat_days integer[],            -- 0=일 ... 6=토, null이면 매일
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active','paused','completed','archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- goal_subtasks (hybrid용) ----------
create table if not exists public.goal_subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  title text not null,
  subtask_type text not null check (subtask_type in ('progress','time','frequency','check')),
  current_value numeric not null default 0,
  target_value numeric,
  unit text,
  deadline date,
  minutes_per_unit integer,
  fixed_minutes_per_day integer,
  weekly_target_count integer,
  max_daily_amount numeric,
  repeat_days integer[],
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- daily_logs ----------
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  subtask_id uuid references public.goal_subtasks(id) on delete cascade,
  log_date date not null,
  planned_value numeric,
  actual_value numeric,
  planned_minutes integer,
  actual_minutes integer,
  status text not null check (status in ('completed','partial','missed','skipped')),
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists ux_daily_logs_goal_date
  on public.daily_logs (goal_id, log_date) where subtask_id is null;
create unique index if not exists ux_daily_logs_subtask_date
  on public.daily_logs (subtask_id, log_date) where subtask_id is not null;
create index if not exists ix_daily_logs_user_date on public.daily_logs (user_id, log_date);

-- ---------- daily_plan_cache (선택적 기록용) ----------
create table if not exists public.daily_plan_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  goal_id uuid not null references public.goals(id) on delete cascade,
  subtask_id uuid references public.goal_subtasks(id) on delete cascade,
  planned_value numeric,
  planned_minutes integer,
  warning_type text,
  warning_message text,
  created_at timestamptz not null default now()
);

-- ---------- updated_at 자동 갱신 ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','categories','goals','goal_subtasks','daily_logs'] loop
    execute format('drop trigger if exists trg_%s_updated on public.%s', t, t);
    execute format('create trigger trg_%s_updated before update on public.%s for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- 신규 가입 시 profile + 기본 카테고리 seed ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, color, sort_order) values
    (new.id, 'Business', '#2E6E4E', 1),
    (new.id, 'Data',     '#2B5F8A', 2),
    (new.id, 'Workout',  '#B4690E', 3),
    (new.id, 'Read',     '#6B4E9B', 4),
    (new.id, 'Write',    '#8A2B4A', 5),
    (new.id, 'Math',     '#3A6B6B', 6);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.goals enable row level security;
alter table public.goal_subtasks enable row level security;
alter table public.daily_logs enable row level security;
alter table public.daily_plan_cache enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

do $$
declare t text;
begin
  foreach t in array array['categories','goals','goal_subtasks','daily_logs','daily_plan_cache'] loop
    execute format('drop policy if exists "own rows" on public.%s', t);
    execute format('create policy "own rows" on public.%s for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;
