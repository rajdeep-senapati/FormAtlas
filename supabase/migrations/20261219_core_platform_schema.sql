-- FormAtlas Core Platform Schema (Versioned Migration)
-- Covers profiles, RBAC roles, onboarding, plans, curated datasets, progress,
-- private progress photos, subscriptions/entitlements, AI usage, feature flags,
-- engine traces, and audit logs.
-- Reuses auth.users and coexists cleanly with 20261218_companion_conversations.sql.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. User Profiles & Separate Admin Roles (RBAC)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  age integer check (age is null or (age >= 13 and age <= 120)),
  height_cm numeric(5,1) check (height_cm is null or (height_cm >= 100 and height_cm <= 250)),
  country_code text not null default 'IN',
  region text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Admin role table kept strictly separate from subscriptions/entitlements.
-- Having Pro NEVER grants admin privileges.
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin', 'owner')),
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Subscriptions & Entitlements (Trusted Server-Side Permissions)
-- ---------------------------------------------------------------------------
create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tier text not null check (tier in ('free', 'pro')),
  source text not null check (source in ('paid', 'admin_granted', 'owner', 'promotional')),
  expires_at timestamptz,
  revoked_at timestamptz,
  granted_by uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_entitlements_user_active
  on public.entitlements (user_id, revoked_at, expires_at);

-- ---------------------------------------------------------------------------
-- 3. Onboarding Responses
-- ---------------------------------------------------------------------------
create table if not exists public.onboarding_responses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  age integer not null check (age >= 13 and age <= 120),
  height_cm numeric(5,1) not null check (height_cm >= 100 and height_cm <= 250),
  weight_kg numeric(5,1) not null check (weight_kg >= 25 and weight_kg <= 350),
  country_code text not null default 'IN',
  region text,
  fitness_goal text not null check (
    fitness_goal in ('hypertrophy', 'fat-loss', 'strength', 'general-fitness', 'stamina', 'recomposition')
  ),
  experience_level text not null check (experience_level in ('beginner', 'intermediate', 'advanced')),
  training_days_per_week integer not null check (training_days_per_week between 2 and 6),
  session_duration_min integer not null check (session_duration_min between 20 and 120),
  training_location text not null check (training_location in ('home', 'gym', 'mixed')),
  available_equipment text[] not null default array['bodyweight'],
  equipment_details jsonb not null default '{}'::jsonb,
  physical_limitations text[] not null default array[]::text[],
  dietary_preference text not null check (
    dietary_preference in ('omnivore', 'vegetarian', 'vegan', 'eggetarian', 'pescatarian')
  ),
  dietary_restrictions text[] not null default array[]::text[],
  food_likes text[] not null default array[]::text[],
  food_dislikes text[] not null default array[]::text[],
  daily_budget_inr numeric(8,2) not null check (daily_budget_inr >= 50 and daily_budget_inr <= 10000),
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. Curated Exercise & Food Datasets + Price History
-- ---------------------------------------------------------------------------
create table if not exists public.exercises (
  id text primary key,
  name text not null,
  movement_pattern text not null,
  primary_muscles text[] not null,
  secondary_muscles text[] not null default array[]::text[],
  equipment text[] not null,
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  instructions text[] not null,
  form_cues text[] not null,
  video_url text,
  youtube_search_query text,
  evidence_level text not null default 'general-guidance'
    check (evidence_level in ('strong', 'limited', 'general-guidance')),
  scientific_reference text,
  updated_at timestamptz not null default now()
);

create table if not exists public.foods (
  id text primary key,
  name text not null,
  category text not null check (category in ('protein', 'carbohydrate', 'fat', 'produce', 'dairy-alt')),
  calories_per_100g numeric(6,1) not null,
  protein_per_100g numeric(5,1) not null,
  carbs_per_100g numeric(5,1) not null,
  fat_per_100g numeric(5,1) not null,
  price_per_100g_inr numeric(8,2) not null,
  price_status text not null default 'estimated' check (price_status in ('estimated', 'verified')),
  region text not null default 'IN-National-Avg',
  source text not null,
  last_verified_at date not null default current_date,
  suitable_for text[] not null,
  restriction_flags text[] not null default array[]::text[],
  updated_at timestamptz not null default now()
);

create table if not exists public.food_price_history (
  id uuid primary key default gen_random_uuid(),
  food_id text not null references public.foods(id) on delete cascade,
  price_per_100g_inr numeric(8,2) not null,
  price_status text not null check (price_status in ('estimated', 'verified')),
  region text not null,
  source text not null,
  recorded_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. Generated Workout & Nutrition Plans (Deterministic)
-- ---------------------------------------------------------------------------
create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  goal text not null,
  split text not null,
  weekly_frequency integer not null,
  session_duration_min integer not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  schedule jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_workout_plans_user_status
  on public.workout_plans (user_id, status, created_at desc);

create table if not exists public.workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_label text not null,
  workout_name text not null,
  exercise_id text not null,
  exercise_order integer not null,
  sets integer not null,
  rep_range text not null,
  rest_seconds integer not null,
  selection_reason text not null
);

create index if not exists idx_workout_plan_exercises_plan
  on public.workout_plan_exercises (plan_id, day_label, exercise_order);

create table if not exists public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_name text not null,
  daily_calorie_target integer not null,
  daily_protein_target numeric(6,1) not null,
  daily_budget_inr numeric(8,2) not null,
  daily_estimated_cost_inr numeric(8,2) not null,
  weekly_estimated_cost_inr numeric(9,2) not null,
  is_within_budget boolean not null,
  solver_used text not null,
  dietary_preference text not null,
  restrictions text[] not null default array[]::text[],
  status text not null default 'active' check (status in ('active', 'archived')),
  meals jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_nutrition_plans_user_status
  on public.nutrition_plans (user_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- 6. Progress Tracking (Historical, Privacy-First)
-- ---------------------------------------------------------------------------
create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date_iso date not null,
  weight_kg numeric(5,1) not null check (weight_kg > 20 and weight_kg <= 350),
  waist_cm numeric(5,1),
  chest_cm numeric(5,1),
  arms_cm numeric(5,1),
  thighs_cm numeric(5,1),
  source text not null default 'user-entered',
  created_at timestamptz not null default now()
);

create index if not exists idx_body_measurements_user_date
  on public.body_measurements (user_id, date_iso desc);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date_iso date not null,
  workout_name text not null,
  duration_min integer not null check (duration_min > 0),
  top_lift_note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_workout_sessions_user_date
  on public.workout_sessions (user_id, date_iso desc);

create table if not exists public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date_iso date not null,
  calories_kcal integer not null check (calories_kcal > 0),
  protein_g numeric(6,1) not null check (protein_g >= 0),
  within_budget boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_nutrition_logs_user_date
  on public.nutrition_logs (user_id, date_iso desc);

create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date_iso date not null,
  storage_path text not null, -- Private Supabase Storage bucket path, NEVER public URL
  note text,
  consent_accepted_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_progress_photos_user_date
  on public.progress_photos (user_id, date_iso desc);

-- ---------------------------------------------------------------------------
-- 7. Observability, Engine Traces, AI Usage, Feature Flags & Audit Logs
-- ---------------------------------------------------------------------------
create table if not exists public.engine_traces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  engine text not null check (engine in ('workout', 'nutrition')),
  summary jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  model text not null,
  handled_without_llm boolean not null default false,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  latency_ms integer not null default 0,
  estimated_cost_usd numeric(10,6) not null default 0,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_logs_user_created
  on public.ai_usage_logs (user_id, created_at desc);

create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created
  on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.entitlements enable row level security;
alter table public.onboarding_responses enable row level security;
alter table public.exercises enable row level security;
alter table public.foods enable row level security;
alter table public.food_price_history enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_plan_exercises enable row level security;
alter table public.nutrition_plans enable row level security;
alter table public.body_measurements enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.nutrition_logs enable row level security;
alter table public.progress_photos enable row level security;
alter table public.engine_traces enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.feature_flags enable row level security;
alter table public.audit_logs enable row level security;

-- Public read-only access for curated non-PII catalogs
create policy "Anyone can read curated exercises" on public.exercises for select using (true);
create policy "Anyone can read curated foods" on public.foods for select using (true);
create policy "Anyone can read food price history" on public.food_price_history for select using (true);
create policy "Anyone can read feature flags" on public.feature_flags for select using (true);

-- User-owned records (auth.uid() = user_id)
create policy "Own profile select" on public.profiles for select using (auth.uid() = user_id);
create policy "Own profile insert" on public.profiles for insert with check (auth.uid() = user_id);
create policy "Own profile update" on public.profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Own role read" on public.user_roles for select using (auth.uid() = user_id);
create policy "Own entitlements read" on public.entitlements for select using (auth.uid() = user_id);

create policy "Own onboarding select" on public.onboarding_responses for select using (auth.uid() = user_id);
create policy "Own onboarding insert" on public.onboarding_responses for insert with check (auth.uid() = user_id);
create policy "Own onboarding update" on public.onboarding_responses for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Own workout plans select" on public.workout_plans for select using (auth.uid() = user_id);
create policy "Own workout plan exercises select" on public.workout_plan_exercises for select using (auth.uid() = user_id);
create policy "Own nutrition plans select" on public.nutrition_plans for select using (auth.uid() = user_id);

create policy "Own body measurements all" on public.body_measurements for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own workout sessions all" on public.workout_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own nutrition logs all" on public.nutrition_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own progress photos all" on public.progress_photos for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private Supabase Storage bucket note:
-- Create a PRIVATE bucket named `progress-photos` in Supabase Storage with RLS policies:
--   storage.objects.bucket_id = 'progress-photos' AND (storage.foldername(name))[1] = auth.uid()::text
