-- Network members, prospects, introductions, proposals, appointments,
-- compliance assessments, AI recommendations and legal authorities.

create table network_members (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^VN-[0-9]{6}-[A-Z0-9]{6}$'),
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'accepted', 'declined', 'inactive')),
  full_name text not null,
  company text,
  country char(2) not null references countries(code),
  industry text not null,
  role_title text not null,
  email text not null,
  phone text,
  relationship_types text[] not null default '{}',
  resources text not null,
  geographic_reach text not null,
  experience text not null,
  consent_contact boolean not null check (consent_contact),
  consent_privacy boolean not null check (consent_privacy),
  source_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger network_members_updated before update on network_members for each row execute function vc_set_updated_at();

create table prospects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organization text,
  country char(2) references countries(code),
  contact_permission text not null default 'none' check (contact_permission in ('none', 'via_member', 'direct_granted', 'revoked')),
  permission_recorded_at timestamptz,
  network_member_id uuid references network_members(id),
  notes text,
  created_at timestamptz not null default now()
);

create table proposal_references (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  version integer not null check (version > 0),
  received_via text not null default 'email' check (received_via = 'email'),
  received_at timestamptz not null,
  subject text,
  sha256 text,                                -- hash of the file as received
  status text not null default 'received' check (status in ('received', 'client_approved', 'cleared_to_share', 'withdrawn')),
  client_approved_at timestamptz,
  cleared_by uuid references admin_users(id),
  cleared_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (application_id, version),
  check (status <> 'cleared_to_share' or (client_approved_at is not null and cleared_at is not null))
);

create table introductions (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  prospect_id uuid not null references prospects(id),
  proposal_reference_id uuid references proposal_references(id),
  status text not null default 'planned' check (status in ('planned', 'permission_requested', 'introduced', 'declined', 'in_discussion', 'closed')),
  introduced_at timestamptz,
  notes text,
  created_by uuid references admin_users(id),
  created_at timestamptz not null default now()
);
-- A proposal may only be shared after client approval + admin clearance, and the prospect must have granted permission.
create or replace function vc_introduction_guard() returns trigger language plpgsql as $$
declare p record; pr record;
begin
  if new.status in ('introduced', 'in_discussion', 'closed') then
    select contact_permission into pr from prospects where id = new.prospect_id;
    if pr.contact_permission not in ('via_member', 'direct_granted') then
      raise exception 'Prospect has not granted contact permission' using errcode = 'check_violation';
    end if;
    if new.proposal_reference_id is not null then
      select status into p from proposal_references where id = new.proposal_reference_id;
      if p.status <> 'cleared_to_share' then
        raise exception 'Proposal is not cleared to share' using errcode = 'check_violation';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger introductions_guard before insert or update on introductions for each row execute function vc_introduction_guard();

create table appointments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  role_title text not null,               -- genuine operating role
  duties text not null,
  status text not null default 'proposed' check (status in ('proposed', 'approved_by_board', 'active', 'ended')),
  board_resolution_ref text,
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now()
);

create table compliance_assessments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  flags text[] not null default '{}',
  regulated boolean not null,
  outcome text not null default 'pending' check (outcome in ('pending', 'cleared', 'cleared_with_conditions', 'blocked')),
  conditions text,
  assessor_id uuid references admin_users(id),
  assessed_at timestamptz,
  created_at timestamptz not null default now()
);
create index compliance_assessments_app_idx on compliance_assessments(application_id);

create table ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  model text not null,
  prompt_version text not null,
  output jsonb not null,                  -- schema-validated structured output
  legal_verification text not null default 'unverified' check (legal_verification in ('unverified', 'partially_verified', 'verified')),
  reviewed_by uuid references admin_users(id),
  reviewed_at timestamptz,
  review_notes text,
  created_by uuid references admin_users(id),
  created_at timestamptz not null default now()
);
create trigger ai_recommendations_output_immutable before update of output, model on ai_recommendations
  for each row execute function vc_forbid_mutation();

create table legal_authorities (
  id uuid primary key default gen_random_uuid(),
  ai_recommendation_id uuid references ai_recommendations(id) on delete cascade,
  kind text not null check (kind in ('statute', 'regulation', 'case', 'guidance', 'treaty', 'rule')),
  citation text not null,
  jurisdiction text not null,
  url text,
  decision_date date,
  retrieved_at timestamptz,
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'verified', 'rejected')),
  verified_by uuid references admin_users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check (verification_status <> 'verified' or (url is not null and verified_by is not null and verified_at is not null))
);
