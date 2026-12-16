-- VentureCape core: extensions, helpers, reference data, admin, audit, settings.
-- All timestamps are timestamptz (stored UTC). All ids are UUIDs.
create extension if not exists pgcrypto;

create or replace function vc_set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function vc_forbid_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'Table % is append-only / immutable (% blocked)', tg_table_name, tg_op
    using errcode = 'insufficient_privilege';
end $$;

-- Reference data ----------------------------------------------------------
create table countries (
  code char(2) primary key check (code ~ '^[A-Z]{2}$'),
  alpha3 char(3),
  numeric_code char(3),
  name text not null,
  territory boolean not null default false,
  currency char(3) not null default 'USD'
);

create table jurisdictions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  subdivision text,                       -- e.g. 'US-FL', 'Delaware'
  name text not null,
  notes text,
  created_at timestamptz not null default now(),
  unique (country_code, subdivision)
);

-- Settings (admin-only, versioned) ---------------------------------------
create table settings (
  key text not null,
  version integer not null,
  value jsonb not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (key, version)
);

-- Admin identities, roles, sessions -------------------------------------
create type admin_role as enum ('owner', 'admin', 'legal', 'compliance', 'editor', 'viewer');

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  display_name text not null,
  password_hash text not null,            -- scrypt$N$r$p$salt$hash
  totp_secret_enc text,                   -- AES-256-GCM, app-level key
  mfa_enabled boolean not null default false,
  disabled boolean not null default false,
  failed_logins integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger admin_users_updated before update on admin_users for each row execute function vc_set_updated_at();

create table admin_role_grants (
  admin_id uuid not null references admin_users(id) on delete cascade,
  role admin_role not null,
  granted_by uuid references admin_users(id),
  granted_at timestamptz not null default now(),
  primary key (admin_id, role)
);

create table admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admin_users(id) on delete cascade,
  token_hash text not null unique,        -- sha256 of the cookie token; raw token never stored
  mfa_passed boolean not null default false,
  csrf_token text not null,
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index admin_sessions_admin_idx on admin_sessions(admin_id);

-- Audit (append-only, hash-chained for tamper evidence) -----------------
create table audit_events (
  id bigserial primary key,
  occurred_at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('admin', 'client', 'public', 'system')),
  actor_id text,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,   -- must already be redacted by the app
  prev_hash text,
  hash text not null
);
create index audit_events_entity_idx on audit_events(entity_type, entity_id);
create trigger audit_events_immutable before update or delete on audit_events
  for each row execute function vc_forbid_mutation();
create trigger audit_events_no_truncate before truncate on audit_events
  for each statement execute function vc_forbid_mutation();

-- Rate limiting (fixed window, shared across instances) -----------------
create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);
