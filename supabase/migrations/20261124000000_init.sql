-- =============================================================================
-- PROJECT 15 — schema inicial
-- Supabase PostgreSQL (>= 15). Todas as tabelas são privadas por usuário (RLS).
-- Convenções:
--   * Valores armazenados SEMPRE em unidades métricas canônicas (kg, cm, %, ml,
--     km, minutos). A conversão para lb/in é feita apenas na interface.
--   * Toda tabela de dados possui user_id, created_at e updated_at.
--   * Tabelas filhas usam FKs compostas (id, user_id) para garantir que um
--     registro só possa referenciar registros do mesmo usuário.
--   * Toda alteração (insert/update/delete) é gravada em public.audit_log.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Funções utilitárias
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- PERFIL
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  project_name text not null default 'PROJECT 15',
  birth_date date,
  sex text check (sex in ('male', 'female', 'other')),
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  reference_weight_kg numeric(5,2) check (reference_weight_kg between 30 and 250),
  reference_weight_is_estimate boolean not null default true,
  estimated_body_fat_pct numeric(4,1) check (estimated_body_fat_pct between 3 and 60),
  target_body_fat_pct numeric(4,1) check (target_body_fat_pct between 3 and 60),
  target_weight_kg numeric(5,2) check (target_weight_kg between 30 and 250),
  sports text[] not null default '{}',
  fight_sessions_per_week smallint check (fight_sessions_per_week between 0 and 21),
  strength_days smallint[] not null default '{}',          -- 0 = domingo ... 6 = sábado
  protein_target_min_g smallint check (protein_target_min_g between 0 and 500),
  protein_target_max_g smallint check (protein_target_max_g between 0 and 500),
  calorie_target_kcal smallint check (calorie_target_kcal between 800 and 6000), -- nulo até haver dados
  maintenance_kcal_known smallint check (maintenance_kcal_known between 800 and 6000),
  water_target_ml integer check (water_target_ml between 0 and 10000),
  sleep_target_hours numeric(3,1) check (sleep_target_hours between 3 and 14),
  waist_cm_baseline numeric(5,1),
  nutrition_phase text not null default 'observation' check (nutrition_phase in ('observation', 'maintenance', 'deficit', 'surplus', 'recomp')),
  plan_start_date date not null default current_date,
  plan_months smallint not null default 9 check (plan_months between 1 and 60),
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  length_unit text not null default 'cm' check (length_unit in ('cm', 'in')),
  notification_prefs jsonb not null default '{"daily_checkin": true, "daily_checkin_time": "21:00", "weekly_checkin": true, "water": false, "supplements": false}'::jsonb,
  onboarding_reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- EVOLUÇÃO CORPORAL
-- -----------------------------------------------------------------------------
create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null default current_date,
  metric text not null check (metric in ('weight', 'body_fat', 'waist', 'arm', 'chest', 'hip', 'thigh', 'calf', 'height', 'neck', 'custom')),
  custom_name text,
  value numeric(7,2) not null check (value > 0),
  unit text not null,                 -- unidade canônica: kg | % | cm
  method text,                        -- ex.: balança digital, fita métrica, bioimpedância, dobras, estimativa visual
  is_estimate boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint custom_name_required check (metric <> 'custom' or coalesce(custom_name, '') <> '')
);
create index on public.body_measurements (user_id, metric, measured_on desc);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  taken_on date not null default current_date,
  pose text not null check (pose in ('front', 'back', 'left', 'right', 'free')),
  storage_path text not null,
  width integer,
  height integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.progress_photos (user_id, taken_on desc);

-- -----------------------------------------------------------------------------
-- MUSCULAÇÃO
-- -----------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  muscle_group text,
  equipment text,
  notes text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.exercises (user_id, name);

create table public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  weekday smallint check (weekday between 0 and 6),
  position smallint not null default 0,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.template_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id uuid not null,
  exercise_id uuid not null,
  position smallint not null default 0,
  sets smallint not null default 3 check (sets between 1 and 20),
  rep_min smallint check (rep_min between 1 and 100),
  rep_max smallint check (rep_max between 1 and 100),
  rest_seconds smallint check (rest_seconds between 0 and 900),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (template_id, user_id) references public.workout_templates (id, user_id) on delete cascade,
  foreign key (exercise_id, user_id) references public.exercises (id, user_id) on delete cascade
);
create index on public.template_exercises (template_id, position);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  performed_on date not null default current_date,
  template_id uuid,
  name text not null,
  duration_min smallint check (duration_min between 1 and 600),
  session_rpe numeric(3,1) check (session_rpe between 1 and 10),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (template_id, user_id) references public.workout_templates (id, user_id) on delete set null (template_id)
);
create index on public.workout_sessions (user_id, performed_on desc);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  exercise_id uuid not null,
  set_number smallint not null default 1,
  reps smallint check (reps between 0 and 200),
  weight_kg numeric(6,2) check (weight_kg between 0 and 1000),
  rpe numeric(3,1) check (rpe between 1 and 10),
  rir smallint check (rir between 0 and 10),
  rest_seconds smallint check (rest_seconds between 0 and 900),
  is_warmup boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade,
  foreign key (exercise_id, user_id) references public.exercises (id, user_id) on delete restrict
);
create index on public.workout_sets (user_id, exercise_id);
create index on public.workout_sets (session_id);

-- -----------------------------------------------------------------------------
-- LUTAS
-- -----------------------------------------------------------------------------
create table public.fight_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  performed_on date not null default current_date,
  modality text not null check (modality in ('bjj', 'muay_thai')),
  duration_min smallint not null check (duration_min between 1 and 600),
  session_type text,                 -- técnica, drills, rola livre, competição, aula...
  techniques text,
  rolls smallint check (rolls between 0 and 100),              -- jiu-jitsu: quantidade de rolas
  pad_rounds smallint check (pad_rounds between 0 and 100),    -- muay thai: manopla
  bag_rounds smallint check (bag_rounds between 0 and 100),    -- muay thai: saco
  sparring_rounds smallint check (sparring_rounds between 0 and 100),
  conditioning_min smallint check (conditioning_min between 0 and 300),
  intensity smallint check (intensity between 1 and 10),
  difficulty smallint check (difficulty between 1 and 10),
  performance smallint check (performance between 1 and 10),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.fight_sessions (user_id, performed_on desc);

create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_date date not null,
  name text not null,
  modality text check (modality in ('bjj', 'muay_thai', 'other')),
  category text,
  weight_class text,
  location text,
  objectives text,
  result text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- NUTRIÇÃO
-- -----------------------------------------------------------------------------
create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  serving_size numeric(7,2) not null default 100 check (serving_size > 0),
  serving_unit text not null default 'g',
  kcal numeric(7,2) check (kcal >= 0),
  protein_g numeric(6,2) check (protein_g >= 0),
  carbs_g numeric(6,2) check (carbs_g >= 0),
  fat_g numeric(6,2) check (fat_g >= 0),
  source text not null default 'manual' check (source in ('manual', 'open_food_facts', 'label')),
  external_id text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.food_items (user_id, name);

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null default current_date,
  meal text not null,                -- breakfast | lunch | snack | dinner | supper | <nome personalizado>
  food_item_id uuid,
  name text not null,
  quantity numeric(7,2) not null check (quantity > 0),
  unit text not null default 'g',
  kcal numeric(7,2) check (kcal >= 0),       -- nulo = não informado (nunca inventado)
  protein_g numeric(6,2) check (protein_g >= 0),
  carbs_g numeric(6,2) check (carbs_g >= 0),
  fat_g numeric(6,2) check (fat_g >= 0),
  is_estimate boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (food_item_id, user_id) references public.food_items (id, user_id) on delete set null (food_item_id)
);
create index on public.food_logs (user_id, eaten_on desc);

create table public.meal_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  meal text,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- HIDRATAÇÃO E SUPLEMENTAÇÃO
-- -----------------------------------------------------------------------------
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  logged_on date not null default current_date,
  amount_ml integer not null check (amount_ml between 1 and 5000),
  logged_at timestamptz not null default now(),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.water_logs (user_id, logged_on desc);

create table public.supplements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  dose text,                       -- texto livre definido pelo usuário (o app não recomenda doses)
  time_of_day text,
  frequency text,
  start_date date,
  end_date date,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.supplement_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  supplement_id uuid not null,
  taken_on date not null default current_date,
  taken boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplement_id, taken_on),
  foreign key (supplement_id, user_id) references public.supplements (id, user_id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- RECUPERAÇÃO, CARDIO, CHECK-INS
-- -----------------------------------------------------------------------------
create table public.recovery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  logged_on date not null default current_date,
  sleep_hours numeric(3,1) check (sleep_hours between 0 and 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  wake_energy smallint check (wake_energy between 1 and 5),
  muscle_fatigue smallint check (muscle_fatigue between 1 and 5),   -- 1 = nenhuma, 5 = extrema
  soreness smallint check (soreness between 1 and 5),               -- 1 = nenhuma, 5 = extrema
  stress smallint check (stress between 1 and 5),                   -- 1 = baixo, 5 = muito alto
  motivation smallint check (motivation between 1 and 5),
  resting_hr smallint check (resting_hr between 25 and 150),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, logged_on)
);

create table public.cardio_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  performed_on date not null default current_date,
  activity text not null check (activity in ('run', 'walk', 'bike', 'stairs', 'elliptical', 'rope', 'swim', 'other')),
  duration_min smallint not null check (duration_min between 1 and 600),
  distance_km numeric(6,2) check (distance_km >= 0),
  avg_hr smallint check (avg_hr between 30 and 230),
  max_hr smallint check (max_hr between 30 and 240),
  intensity smallint check (intensity between 1 and 10),
  calories_est smallint check (calories_est >= 0),     -- sempre uma ESTIMATIVA
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.cardio_sessions (user_id, performed_on desc);

create table public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  checkin_on date not null default current_date,
  energy smallint check (energy between 1 and 5),
  mood smallint check (mood between 1 and 5),
  nutrition_quality smallint check (nutrition_quality between 1 and 5),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, checkin_on)
);

-- -----------------------------------------------------------------------------
-- METAS
-- -----------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'secondary' check (category in ('primary', 'secondary')),
  horizon text not null check (horizon in ('7d', '15d', '30d', '60d', '90d', '6m', '9m', 'custom')),
  metric text not null default 'custom',  -- weight | body_fat | waist | protein_avg | training_count | sleep_avg | custom ...
  unit text,
  direction text not null default 'decrease' check (direction in ('increase', 'decrease', 'maintain')),
  start_value numeric(9,2),
  target_value numeric(9,2),
  current_value numeric(9,2),
  start_date date not null default current_date,
  due_date date not null,
  status text not null default 'active' check (status in ('active', 'achieved', 'paused', 'missed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.goal_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  recorded_on date not null default current_date,
  value numeric(9,2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- RELATÓRIOS, CALENDÁRIO, IA
-- -----------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('weekly', '15d', '30d', '90d', 'custom', 'ai')),
  period_start date not null,
  period_end date not null,
  title text not null,
  metrics jsonb not null default '{}'::jsonb,
  summary text,
  source text not null default 'auto' check (source in ('auto', 'ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.reports (user_id, period_end desc);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_date date not null,
  start_time time,
  end_time time,
  kind text not null check (kind in ('strength', 'bjj', 'muay_thai', 'cardio', 'checkin', 'competition', 'assessment', 'rest', 'other')),
  title text not null,
  notes text,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.calendar_events (user_id, event_date);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.ai_messages (user_id, created_at);

-- -----------------------------------------------------------------------------
-- AUDITORIA
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_log (user_id, created_at desc);
create index on public.audit_log (user_id, table_name, record_id);

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_id uuid;
begin
  if tg_op = 'DELETE' then
    v_user := coalesce(old.user_id, auth.uid());
    v_id := old.id;
  else
    v_user := coalesce(new.user_id, auth.uid());
    v_id := new.id;
  end if;

  -- Quando a conta inteira é apagada (cascade a partir de auth.users) o usuário
  -- já não existe; não há o que auditar.
  if not exists (select 1 from auth.users u where u.id = v_user) then
    return null;
  end if;

  if tg_op = 'UPDATE' and to_jsonb(old) - 'updated_at' = to_jsonb(new) - 'updated_at' then
    return null; -- nada mudou de fato
  end if;

  insert into public.audit_log (user_id, table_name, record_id, action, old_data, new_data)
  values (
    v_user,
    tg_table_name,
    v_id,
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

-- profiles usa "id" como user_id; auditoria própria
create or replace function public.audit_profile_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(old) - 'updated_at' = to_jsonb(new) - 'updated_at' then
    return null;
  end if;
  if not exists (select 1 from auth.users u where u.id = coalesce(new.id, old.id)) then
    return null;
  end if;
  insert into public.audit_log (user_id, table_name, record_id, action, old_data, new_data)
  values (
    coalesce(new.id, old.id), 'profiles', coalesce(new.id, old.id), lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Triggers + RLS para todas as tabelas de dados
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
  audited text[] := array[
    'body_measurements', 'progress_photos', 'exercises', 'workout_templates',
    'template_exercises', 'workout_sessions', 'workout_sets', 'fight_sessions',
    'competitions', 'food_items', 'food_logs', 'meal_templates', 'water_logs',
    'supplements', 'supplement_logs', 'recovery_logs', 'cardio_sessions',
    'daily_checkins', 'goals', 'goal_updates', 'reports', 'calendar_events'
  ];
  owned text[] := audited || array['ai_messages'];
begin
  foreach t in array owned loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format($p$create policy "own_select" on public.%I for select to authenticated using (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "own_insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "own_update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "own_delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))$p$, t);
  end loop;

  foreach t in array audited loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_row_change()', t);
  end loop;
end;
$$;

create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.profiles for each row execute function public.audit_profile_change();
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
create policy "own_select" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own_update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- insert do perfil é feito pelo trigger de cadastro; delete ocorre por cascade da conta.

-- Auditoria: somente leitura para o dono; escrita apenas via triggers (security definer).
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
create policy "own_select" on public.audit_log for select to authenticated using (user_id = (select auth.uid()));

-- Nada é acessível para anon.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_log from authenticated;
revoke insert, delete on public.profiles from authenticated;
grant usage on all sequences in schema public to authenticated;

-- -----------------------------------------------------------------------------
-- Dados iniciais do PROJECT 15 (executado no cadastro de cada usuário)
-- Valores vindos do briefing do usuário. Peso e % de gordura iniciais são
-- registrados como ESTIMATIVAS (is_estimate = true), nunca como medições.
-- -----------------------------------------------------------------------------
create or replace function public.seed_project15(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tpl uuid;
  v_ex record;
  v_pos int;
  v_ex_id uuid;
  v_plan jsonb := '[
    {"name": "Upper A", "weekday": 2, "items": [
      ["Supino máquina", "Peito", "Máquina", 3, 8, 12],
      ["Puxada alta", "Costas", "Polia", 3, 8, 12],
      ["Remada sentada", "Costas", "Polia", 3, 10, 12],
      ["Elevação lateral", "Ombros", "Halteres", 3, 12, 15],
      ["Tríceps na polia", "Tríceps", "Polia", 2, 10, 15],
      ["Rosca bíceps", "Bíceps", "Barra/Halteres", 2, 10, 12]]},
    {"name": "Lower A", "weekday": 4, "items": [
      ["Leg press", "Quadríceps", "Máquina", 3, 10, 12],
      ["Mesa flexora", "Posteriores", "Máquina", 3, 10, 12],
      ["Cadeira extensora", "Quadríceps", "Máquina", 2, 12, 15],
      ["Panturrilha", "Panturrilhas", "Máquina", 3, 12, 15],
      ["Abdominal máquina", "Abdômen", "Máquina", 3, 12, 15]]},
    {"name": "Upper B", "weekday": 5, "items": [
      ["Supino inclinado máquina", "Peito", "Máquina", 3, 8, 12],
      ["Remada articulada", "Costas", "Máquina", 3, 8, 12],
      ["Puxada neutra", "Costas", "Polia", 2, 10, 12],
      ["Crucifixo inverso", "Ombros (posterior)", "Máquina", 3, 12, 15],
      ["Rosca Scott", "Bíceps", "Banco Scott", 2, 10, 12],
      ["Tríceps corda", "Tríceps", "Polia", 2, 10, 12]]},
    {"name": "Lower B", "weekday": 6, "items": [
      ["Hack squat", "Quadríceps", "Máquina", 3, 8, 12],
      ["Mesa flexora", "Posteriores", "Máquina", 3, 10, 12],
      ["Levantamento terra romeno", "Posteriores", "Barra", 2, 8, 12],
      ["Cadeira extensora", "Quadríceps", "Máquina", 2, 12, 15],
      ["Panturrilha", "Panturrilhas", "Máquina", 3, 12, 15],
      ["Abdominal", "Abdômen", "Peso corporal", 3, 12, 15]]}
  ]'::jsonb;
  v_t jsonb;
  v_item jsonb;
begin
  insert into public.profiles (
    id, project_name, height_cm, reference_weight_kg, reference_weight_is_estimate,
    estimated_body_fat_pct, target_body_fat_pct, sports, fight_sessions_per_week,
    strength_days, protein_target_min_g, protein_target_max_g, plan_months, nutrition_phase
  ) values (
    p_user, 'PROJECT 15', 165, 65, true, 20, 15, array['bjj', 'muay_thai'], 5,
    array[2, 4, 5, 6]::smallint[], 120, 140, 9, 'observation'
  ) on conflict (id) do nothing;

  -- Evita duplicar se já houver dados
  if exists (select 1 from public.exercises where user_id = p_user) then
    return;
  end if;

  foreach v_t in array (select array_agg(e) from jsonb_array_elements(v_plan) e) loop
    insert into public.workout_templates (user_id, name, weekday, position)
    values (p_user, v_t->>'name', (v_t->>'weekday')::smallint, (v_t->>'weekday')::smallint)
    returning id into v_tpl;

    v_pos := 0;
    for v_item in select * from jsonb_array_elements(v_t->'items') loop
      select id into v_ex_id from public.exercises where user_id = p_user and name = v_item->>0;
      if v_ex_id is null then
        insert into public.exercises (user_id, name, muscle_group, equipment)
        values (p_user, v_item->>0, v_item->>1, v_item->>2)
        returning id into v_ex_id;
      end if;
      insert into public.template_exercises (user_id, template_id, exercise_id, position, sets, rep_min, rep_max)
      values (p_user, v_tpl, v_ex_id, v_pos, (v_item->>3)::smallint, (v_item->>4)::smallint, (v_item->>5)::smallint);
      v_pos := v_pos + 1;
    end loop;
  end loop;

  insert into public.body_measurements (user_id, measured_on, metric, value, unit, method, is_estimate, notes) values
    (p_user, current_date, 'height', 165, 'cm', 'Autodeclarado', false, 'Dado inicial do perfil.'),
    (p_user, current_date, 'weight', 65, 'kg', 'Autodeclarado (aproximado)', true, 'Referência inicial aproximada — não é uma pesagem.'),
    (p_user, current_date, 'body_fat', 20, '%', 'Estimativa autodeclarada', true, 'Estimativa inicial — não é uma medição.');

  insert into public.goals (user_id, title, description, category, horizon, metric, unit, direction, start_value, target_value, start_date, due_date) values
    (p_user, 'Aproximar-se de ~15% de gordura corporal',
     'Meta principal, priorizando saúde, desempenho nas lutas e sustentabilidade. Valor inicial (20%) é uma estimativa, não uma medição.',
     'primary', '9m', 'body_fat', '%', 'decrease', 20, 15, current_date, current_date + interval '9 months'),
    (p_user, 'Fase de observação alimentar',
     'Registrar a alimentação em pelo menos 5 dias por semana durante 30 dias, sem déficit calórico, para conhecer a ingestão habitual.',
     'secondary', '30d', 'food_logged_days', 'dias', 'increase', 0, 21, current_date, current_date + interval '30 days'),
    (p_user, 'Medir a circunferência abdominal',
     'A cintura ainda não foi medida. Registrar a primeira medição com fita métrica, na altura do umbigo, em jejum.',
     'secondary', '7d', 'waist_measured', 'medições', 'increase', 0, 1, current_date, current_date + interval '7 days');
end;
$$;

revoke all on function public.seed_project15(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_project15(new.id);
  update public.profiles
     set display_name = coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
   where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- STORAGE — fotos de evolução (bucket privado; pasta = auth.uid())
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false;

create policy "progress_photos_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progress_photos_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progress_photos_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progress_photos_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
