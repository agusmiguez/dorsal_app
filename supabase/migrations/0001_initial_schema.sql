-- DORSAL — Schema inicial
create extension if not exists vector;

create type kit_type as enum
  ('home','away','third','goalkeeper','special','training','unknown');

create type provenance as enum
  ('verified','user_confirmed','model_estimated');

create table jersey (
  id            uuid primary key default gen_random_uuid(),
  club          text,
  national_team text,
  season        text not null,
  kit_type      kit_type not null default 'unknown',
  manufacturer  text,
  sponsor       text,
  league_or_country text,
  crest_variant text,
  primary_colors text[] default '{}',
  design_notes  text,
  titles         text[] not null default '{}',
  iconic_players text[] not null default '{}',
  rarity        text,
  source        provenance not null default 'verified',
  embedding     vector(768),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint club_or_country check (club is not null or national_team is not null)
);
create index on jersey using ivfflat (embedding vector_cosine_ops);

create table jersey_image (
  id         uuid primary key default gen_random_uuid(),
  jersey_id  uuid not null references jersey(id) on delete cascade,
  storage_path text not null,
  view       text default 'front',
  is_primary boolean default false,
  created_at timestamptz not null default now()
);

create table scan (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete set null,
  image_path     text not null,
  matched_jersey uuid references jersey(id) on delete set null,
  confidence     int check (confidence between 0 and 100),
  season_estimate text,
  alternatives   jsonb default '[]',
  raw_result     jsonb,
  user_hint      text,
  created_at     timestamptz not null default now()
);

create table collection_item (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  jersey_id  uuid references jersey(id) on delete set null,
  scan_id    uuid references scan(id) on delete set null,
  notes      text,
  saved_at   timestamptz not null default now(),
  constraint has_source check (jersey_id is not null or scan_id is not null)
);
