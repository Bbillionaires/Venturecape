-- Applications, identities, financial inputs, FX, formula versions and results.
create type application_status as enum (
  'submitted', 'under_review', 'compliance_hold', 'declined', 'withdrawn',
  'approved_for_terms', 'terms_issued', 'client_signed', 'active'
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^VC-[0-9]{6}-[A-Z0-9]{6}$'),
  status application_status not null default 'submitted',
  selected_country char(2) not null references countries(code),   -- from the entrance; informational only
  legal_name text not null,
  company_name text not null,
  registration_number text,
  registration_jurisdiction text not null,
  operating_country char(2) not null references countries(code),
  transaction_jurisdictions text[] not null default '{}',
  address_line1 text not null,
  address_line2 text,
  city text not null,
  region text,
  postal_code text,
  email text not null,
  phone text not null,
  capacity_authority text not null,       -- signer's capacity/authority statement
  industry text not null,
  sector text,
  service_slug text,
  opportunity_description text not null,
  desired_relationships text not null,
  priority_requested boolean not null default false,
  consent_privacy boolean not null check (consent_privacy),
  consent_contact boolean not null,
  source_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index applications_status_idx on applications(status, created_at desc);
create index applications_country_idx on applications(operating_country);
create trigger applications_updated before update on applications for each row execute function vc_set_updated_at();

-- Enforce allowed status transitions in the database as well as in the app.
create or replace function vc_application_transition() returns trigger language plpgsql as $$
declare ok boolean;
begin
  if new.status = old.status then return new; end if;
  ok := case old.status
    when 'submitted' then new.status in ('under_review', 'declined', 'withdrawn', 'compliance_hold')
    when 'under_review' then new.status in ('compliance_hold', 'approved_for_terms', 'declined', 'withdrawn')
    when 'compliance_hold' then new.status in ('under_review', 'declined', 'withdrawn')
    when 'approved_for_terms' then new.status in ('terms_issued', 'under_review', 'declined', 'withdrawn')
    when 'terms_issued' then new.status in ('client_signed', 'approved_for_terms', 'withdrawn')
    when 'client_signed' then new.status in ('active', 'approved_for_terms')
    else false end;
  if not ok then
    raise exception 'Illegal application status transition % -> %', old.status, new.status using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger applications_transition before update of status on applications
  for each row execute function vc_application_transition();

-- Identity verification: only verification status and an encrypted last-4,
-- never full ID numbers. Encrypted at the application layer (AES-256-GCM).
create table identities (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  method text not null check (method in ('email_otp', 'document_review', 'third_party', 'video_call')),
  status text not null default 'pending' check (status in ('pending', 'verified', 'failed')),
  id_last4_enc text,
  authority_verified boolean not null default false,
  verified_by uuid references admin_users(id),
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);
create index identities_app_idx on identities(application_id);

create table fx_rates (
  id uuid primary key default gen_random_uuid(),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  usd_per_unit numeric(30, 12) not null check (usd_per_unit > 0),
  source text not null,
  as_of timestamptz not null,
  fetched_at timestamptz not null default now()
);
create index fx_rates_lookup on fx_rates(currency, as_of desc);

create table financial_inputs (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  currency char(3) not null,
  gross_annual_revenue numeric(24, 2) not null check (gross_annual_revenue >= 0),
  annual_net_profit numeric(24, 2) not null,               -- may be negative
  amount_sought numeric(24, 2) not null check (amount_sought > 0),
  fx_rate_id uuid references fx_rates(id),
  revenue_usd numeric(24, 2) not null,
  net_profit_usd numeric(24, 2) not null,
  amount_usd numeric(24, 2) not null check (amount_usd >= 250000),
  profit_verified boolean not null default false,          -- admin-controlled only
  profit_verified_by uuid references admin_users(id),
  profit_verified_at timestamptz,
  created_at timestamptz not null default now(),
  check (currency = 'USD' or fx_rate_id is not null)
);
create index financial_inputs_app_idx on financial_inputs(application_id);

create type formula_status as enum ('draft', 'approved', 'retired');
create table formula_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  status formula_status not null default 'draft',
  config jsonb not null,
  reduced_floor_approved boolean not null default false,  -- owner decision
  notes text,
  created_by uuid references admin_users(id),
  approved_by uuid references admin_users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'approved' or approved_at is not null)
);
-- Config is immutable once approved: changes require a new version.
create or replace function vc_formula_immutable() returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' and (new.config is distinct from old.config or new.reduced_floor_approved is distinct from old.reduced_floor_approved) then
    raise exception 'Approved formula versions are immutable; create a new version' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger formula_versions_immutable before update on formula_versions for each row execute function vc_formula_immutable();

create table compensation_results (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references applications(id) on delete cascade,
  financial_input_id uuid references financial_inputs(id),
  formula_version text not null,
  formula_provisional boolean not null,   -- true when computed with the unapproved built-in working assumption
  context text not null check (context in ('public_illustration', 'admin_quote')),
  input jsonb not null,
  output jsonb not null,
  gated boolean not null default false,
  gate_reason text,
  approved_by uuid references admin_users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index compensation_results_app_idx on compensation_results(application_id);
-- Inputs/outputs are a permanent record; only approval fields may change.
create trigger compensation_results_immutable before update of input, output, formula_version on compensation_results
  for each row execute function vc_forbid_mutation();
