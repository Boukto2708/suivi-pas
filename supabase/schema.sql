-- Suivi Pas : un objectif de pas pour l'année, et des entrées qu'on ajoute au fur et à mesure.
-- Usage multi-profils sans mot de passe (sélecteur façon Netflix) : chaque table de données
-- porte un profile_id, qui scope tout (objectif, historique, défis, récompenses).

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists step_goals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  year integer not null,
  target_steps bigint not null check (target_steps > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, year)
);

create table if not exists step_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  year integer not null,
  date date not null,
  steps bigint not null check (steps > 0),
  note text,
  -- 'healthkit' pour les entrées synchronisées automatiquement depuis l'app Santé
  -- (via un raccourci iOS), nul pour une saisie manuelle.
  source text,
  created_at timestamptz not null default now()
);

create index if not exists step_entries_profile_year_idx on step_entries (profile_id, year);

-- Défis courir/marcher : une liste libre d'objectifs à cocher, pour motiver
-- en particulier la course (le pas n'y suffit pas).
create table if not exists activity_goals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  label text not null,
  type text not null check (type in ('course', 'marche', 'velo')),
  completed_at timestamptz,
  -- Programme progressif optionnel : liste ordonnée de séances
  -- [{"title": "...", "duration": "...", "detail": "..."}, ...]. Nul si l'objectif
  -- n'a pas de programme (coché directement, sans étapes intermédiaires).
  program jsonb,
  -- Nombre de séances du programme déjà marquées comme faites.
  program_progress integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists activity_goals_profile_idx on activity_goals (profile_id);

create table if not exists rewards (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  label text not null,
  -- Une récompense se débloque soit à un nombre d'objectifs complétés (threshold),
  -- soit à la complétion d'un défi précis (activity_goal_id) — jamais les deux.
  threshold integer check (threshold > 0),
  activity_goal_id uuid references activity_goals(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint rewards_exactly_one_trigger check (
    (threshold is not null and activity_goal_id is null) or
    (threshold is null and activity_goal_id is not null)
  )
);

create index if not exists rewards_profile_idx on rewards (profile_id);
create index if not exists rewards_activity_goal_idx on rewards (activity_goal_id);

-- Défi suggéré après détection d'une sortie Santé de distance proche d'un objectif en
-- attente (ajouté après activity_goals pour la référence). À confirmer ou ignorer côté UI.
alter table profiles add column if not exists pending_suggestion_goal_id uuid
  references activity_goals(id) on delete set null;

-- Pas d'authentification (app privée, usage familial) : accès ouvert via la clé anon,
-- la séparation des données entre profils est gérée côté application (profile_id).
alter table profiles enable row level security;
drop policy if exists "allow all on profiles" on profiles;
create policy "allow all on profiles" on profiles
  for all using (true) with check (true);

alter table step_goals enable row level security;
drop policy if exists "allow all on step_goals" on step_goals;
create policy "allow all on step_goals" on step_goals
  for all using (true) with check (true);

alter table step_entries enable row level security;
drop policy if exists "allow all on step_entries" on step_entries;
create policy "allow all on step_entries" on step_entries
  for all using (true) with check (true);

alter table activity_goals enable row level security;
drop policy if exists "allow all on activity_goals" on activity_goals;
create policy "allow all on activity_goals" on activity_goals
  for all using (true) with check (true);

alter table rewards enable row level security;
drop policy if exists "allow all on rewards" on rewards;
create policy "allow all on rewards" on rewards
  for all using (true) with check (true);
