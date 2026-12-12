-- Manastu Space Secret Santa: initial schema
-- Apply with `npm run db:migrate` (uses DATABASE_URL) or paste into the Supabase SQL editor.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------
create table if not exists public.events (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  event_date      date,
  gift_budget     text check (gift_budget is null or char_length(gift_budget) <= 60),
  welcome_message text check (welcome_message is null or char_length(welcome_message) <= 2000),
  reveal_message  text check (reveal_message is null or char_length(reveal_message) <= 2000),
  revisit_message text check (revisit_message is null or char_length(revisit_message) <= 2000),
  links_expire_at timestamptz,
  status          text not null default 'draft' check (status in ('draft', 'drawn', 'locked')),
  drawn_at        timestamptz,
  locked_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Participants (one row per person per event)
-- Only a SHA-256 hash of the invitation token is stored, never the token.
-- ---------------------------------------------------------------------------
create table if not exists public.participants (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events(id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 1 and 100),
  email             text not null check (
                      char_length(email) <= 254
                      and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
                    ),
  token_hash        text unique check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  token_issued_at   timestamptz,
  invite_status     text not null default 'not_sent'
                      check (invite_status in ('not_sent', 'dry_run', 'test_sent', 'sent', 'failed')),
  invite_sent_at    timestamptz,
  invite_error      text,
  invite_message_id text,
  invite_attempts   integer not null default 0,
  first_viewed_at   timestamptz,
  last_viewed_at    timestamptz,
  view_count        integer not null default 0,
  created_at        timestamptz not null default now(),
  unique (id, event_id)
);

create unique index if not exists participants_event_email_uq
  on public.participants (event_id, lower(email));
create index if not exists participants_event_idx on public.participants (event_id);

-- ---------------------------------------------------------------------------
-- Assignments: the complete Secret Santa mapping for an event.
-- Composite foreign keys guarantee giver and receiver are in the same event pool.
-- Unique giver + unique receiver + no-self check = a valid derangement.
-- ---------------------------------------------------------------------------
create table if not exists public.assignments (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events(id) on delete cascade,
  giver_id    uuid not null,
  receiver_id uuid not null,
  created_at  timestamptz not null default now(),
  revealed_at timestamptz,
  constraint assignments_giver_fk foreign key (giver_id, event_id)
    references public.participants (id, event_id) on delete cascade,
  constraint assignments_receiver_fk foreign key (receiver_id, event_id)
    references public.participants (id, event_id) on delete cascade,
  constraint assignments_no_self check (giver_id <> receiver_id),
  constraint assignments_giver_uq unique (giver_id),
  constraint assignments_receiver_uq unique (receiver_id)
);
create index if not exists assignments_event_idx on public.assignments (event_id);

-- ---------------------------------------------------------------------------
-- Admin login attempts (simple brute-force throttle)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_login_attempts (
  id         bigserial primary key,
  ip_hash    text not null,
  success    boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists admin_login_attempts_ip_idx
  on public.admin_login_attempts (ip_hash, created_at desc);

-- ---------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------

-- Participants can only be added, edited or removed while the event is a draft.
-- (Token, invitation and view tracking columns may still change.)
create or replace function public.guard_participant_changes() returns trigger
language plpgsql as $$
declare
  ev_status text;
  ev_id uuid := coalesce(new.event_id, old.event_id);
begin
  select status into ev_status from public.events where id = ev_id for share;
  if not found then
    return coalesce(new, old); -- event is being deleted (cascade)
  end if;
  if tg_op = 'UPDATE' then
    if new.event_id <> old.event_id then
      raise exception 'participants cannot move between events' using errcode = 'P0001';
    end if;
    if (new.name is distinct from old.name or new.email is distinct from old.email)
       and ev_status <> 'draft' then
      raise exception 'participants are frozen once assignments exist' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if ev_status <> 'draft' then
    raise exception 'participants are frozen once assignments exist' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists participants_guard on public.participants;
create trigger participants_guard
  before insert or update or delete on public.participants
  for each row execute function public.guard_participant_changes();

-- Assignments: giver/receiver can never be changed; once locked, rows can't be
-- added or removed. Only revealed_at may be set (once).
create or replace function public.guard_assignment_changes() returns trigger
language plpgsql as $$
declare
  ev_status text;
begin
  select status into ev_status from public.events
    where id = coalesce(new.event_id, old.event_id) for share;
  if not found then
    return coalesce(new, old); -- event is being deleted (cascade)
  end if;
  if tg_op = 'UPDATE' then
    if new.giver_id <> old.giver_id or new.receiver_id <> old.receiver_id
       or new.event_id <> old.event_id or new.created_at <> old.created_at then
      raise exception 'assignments are immutable' using errcode = 'P0001';
    end if;
    if old.revealed_at is not null and new.revealed_at is distinct from old.revealed_at then
      raise exception 'reveal time is permanent' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if ev_status = 'locked' then
    raise exception 'assignments are locked for this event' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists assignments_guard on public.assignments;
create trigger assignments_guard
  before insert or update or delete on public.assignments
  for each row execute function public.guard_assignment_changes();

-- A locked event can never go back to draft/drawn.
create or replace function public.guard_event_status() returns trigger
language plpgsql as $$
begin
  if old.status = 'locked' and new.status <> 'locked' then
    raise exception 'a locked event cannot be unlocked' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists events_guard on public.events;
create trigger events_guard
  before update on public.events
  for each row execute function public.guard_event_status();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- All access goes through the Next.js server using the database owner role.
-- RLS is enabled with NO policies, so Supabase's public `anon` and
-- `authenticated` roles (used by the auto-generated REST API) can read nothing.
-- ---------------------------------------------------------------------------
alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.assignments enable row level security;
alter table public.admin_login_attempts enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.events, public.participants, public.assignments, public.admin_login_attempts from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on public.events, public.participants, public.assignments, public.admin_login_attempts from authenticated';
  end if;
end $$;
