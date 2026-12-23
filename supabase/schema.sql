-- Suivi Pas : un objectif de pas pour l'année, et des entrées qu'on ajoute au fur et à mesure.
-- Usage multi-profils sans mot de passe (sélecteur façon Netflix) : chaque table de données
-- porte un profile_id, qui scope tout (objectif, historique, défis, récompenses).

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  -- Objectif de régularité : nombre de jours actifs (pas loggés) visés par semaine.
  -- Nul tant que le profil n'a pas défini d'objectif de régularité.
  weekly_session_target integer check (weekly_session_target > 0),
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
  -- Cachée de la liste de récompenses tant qu'elle n'est pas débloquée (effet de
  -- surprise) : utile quand on crée une récompense pour un autre membre de la famille.
  secret boolean not null default false,
  created_at timestamptz not null default now(),
  constraint rewards_exactly_one_trigger check (
    (threshold is not null and activity_goal_id is null) or
    (threshold is null and activity_goal_id is not null)
  )
);

create index if not exists rewards_profile_idx on rewards (profile_id);
create index if not exists rewards_activity_goal_idx on rewards (activity_goal_id);

-- Défi commun à tous les profils (ex: "50 000 pas cumulés cette semaine"), évalué
-- en sommant les step_entries de tous les profils sur la période choisie.
create table if not exists family_challenges (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  target_steps bigint not null check (target_steps > 0),
  start_date date not null default current_date,
  end_date date not null default (current_date + 6),
  -- Étapes intermédiaires avant l'objectif final, ex: [{"steps": 10000000, "reward": "Restau famille"}, ...].
  milestones jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint family_challenges_date_range check (end_date >= start_date)
);

-- Abonnements aux notifications push (Web Push) : un appareil peut s'abonner pour un
-- profil donné et recevoir des rappels/encouragements envoyés par un autre membre.
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_profile_idx on push_subscriptions (profile_id);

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

alter table family_challenges enable row level security;
drop policy if exists "allow all on family_challenges" on family_challenges;
create policy "allow all on family_challenges" on family_challenges
  for all using (true) with check (true);
-- Les tables créées depuis le Table Editor héritent des privilèges anon/authenticated
-- automatiquement ; une table créée par SQL brut (comme ici) ne les a pas : il faut
-- les accorder explicitement, sans quoi les policies RLS ci-dessus restent inopérantes.
grant select, insert, update, delete on table family_challenges to anon, authenticated;

alter table push_subscriptions enable row level security;
drop policy if exists "allow all on push_subscriptions" on push_subscriptions;
create policy "allow all on push_subscriptions" on push_subscriptions
  for all using (true) with check (true);
grant select, insert, update, delete on table push_subscriptions to anon, authenticated;
