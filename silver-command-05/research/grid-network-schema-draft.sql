-- REVIEW CANDIDATE ONLY. Not a migration. No automatic deployment.
-- Minimal schema; access via RPC contract in grid-network-api.mjs after authorization review.
create schema if not exists grid_private;
revoke all on schema grid_private from public,anon,authenticated;
create table grid_private.listings(
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null unique references public.cases(id),
 title text not null check(length(btrim(title)) between 1 and 160),
 description text not null default '' check(length(description)<=2000),
 region text not null default '' check(length(region)<=120),
 visible boolean not null default false,
 status text not null default 'draft' check(status in ('draft','open','late_registration','paused','in_progress','closed')),
 created_at timestamptz not null default now()
);
create table grid_private.roles(
 id uuid primary key default gen_random_uuid(), listing_id uuid not null references grid_private.listings(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 capacity integer not null check(capacity between 1 and 1000),
 unique(listing_id,id)
);
create table grid_private.views(
 user_id uuid not null references auth.users(id), listing_id uuid not null references grid_private.listings(id),
 viewed_at timestamptz not null default now(), primary key(user_id,listing_id)
);
create table grid_private.applications(
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null, role_id uuid not null,
 actor_id uuid not null references auth.users(id),
 kind text not null check(kind in ('individual','team','company')),
 representative uuid not null,
 status text not null default 'pending' check(status in ('pending','approved','declined')),
 created_at timestamptz not null default now(),
 foreign key(listing_id,role_id) references grid_private.roles(listing_id,id),
 check(kind<>'individual' or representative=actor_id)
);
create unique index one_live_application on grid_private.applications(listing_id,role_id,kind,representative) where status in ('pending','approved');
alter table grid_private.listings enable row level security;
alter table grid_private.roles enable row level security;
alter table grid_private.views enable row level security;
alter table grid_private.applications enable row level security;
revoke all on all tables in schema grid_private from public,anon,authenticated;
-- Deny by default. Do not grant direct table access. Next migration must implement
-- authenticated snapshot/action RPC, verify organizer and representative against current
-- membership, lock listing and role before capacity check, and redact hidden listing
-- descriptions. Approved does not grant source workspace membership.
