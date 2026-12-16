-- Agreement templates, versions, schedules, issuance, OTP, signatures and
-- executed snapshots. Executed records are immutable.

create table agreement_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,               -- 'master-terms', 'schedule-economic', ...
  title text not null,
  created_at timestamptz not null default now()
);

create table agreement_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references agreement_templates(id),
  version text not null,
  body_md text not null,
  sha256 text not null,
  status text not null default 'draft' check (status in ('draft', 'legal_review', 'approved', 'retired')),
  legal_reviewed_by uuid references admin_users(id),
  legal_reviewed_at timestamptz,
  approved_by uuid references admin_users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (template_id, version),
  check (status <> 'approved' or (approved_at is not null and legal_reviewed_at is not null))
);
create or replace function vc_agreement_version_immutable() returns trigger language plpgsql as $$
begin
  if old.status in ('approved', 'retired') and (new.body_md is distinct from old.body_md or new.sha256 is distinct from old.sha256) then
    raise exception 'Approved agreement text is immutable; create a new version' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger agreement_versions_immutable before update on agreement_versions for each row execute function vc_agreement_version_immutable();

-- A personalized package issued to one applicant: master terms + schedules, frozen.
create table agreement_issues (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  master_version_id uuid not null references agreement_versions(id),
  compensation_result_id uuid not null references compensation_results(id),
  schedules jsonb not null,               -- economic / role & jurisdiction / covered assets / payment
  document_md text not null,              -- the exact complete document shown to the client
  document_sha256 text not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'issued', 'client_signed', 'countersigned', 'active', 'revoked', 'superseded')),
  approved_by uuid references admin_users(id),
  approved_at timestamptz,
  access_token_hash text unique,          -- sha256 of the signing link token
  token_expires_at timestamptz,
  corporate_approvals_confirmed boolean not null default false,
  corporate_approvals_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status in ('draft') or (approved_at is not null))
);
create trigger agreement_issues_updated before update on agreement_issues for each row execute function vc_set_updated_at();
create or replace function vc_issue_guard() returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' and (new.document_md is distinct from old.document_md or new.document_sha256 is distinct from old.document_sha256 or new.schedules is distinct from old.schedules) then
    raise exception 'Issued documents are frozen; issue a new version' using errcode = 'insufficient_privilege';
  end if;
  if new.status = 'active' and (not new.corporate_approvals_confirmed or
     not exists (select 1 from signatures s where s.issue_id = new.id and s.party = 'client') or
     not exists (select 1 from signatures s where s.issue_id = new.id and s.party = 'venturecape')) then
    raise exception 'Activation requires both signatures and confirmed corporate approvals' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create table signing_otps (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references agreement_issues(id) on delete cascade,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table signatures (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references agreement_issues(id),
  party text not null check (party in ('client', 'venturecape')),
  typed_name text not null,
  signer_email text,
  admin_id uuid references admin_users(id),
  authentication_method text not null,     -- 'email_otp' / 'admin_mfa_session'
  document_sha256 text not null,
  acknowledgments jsonb not null,          -- each affirmative checkbox with timestamp
  scroll_completed_at timestamptz,         -- evidence of scroll-to-end (not proof of reading)
  signing_intent text not null,
  ip_hash text,
  user_agent text,
  signed_at timestamptz not null default now(),
  record_sha256 text not null,             -- hash over the canonical signature record
  unique (issue_id, party)
);
create trigger signatures_immutable before update or delete on signatures for each row execute function vc_forbid_mutation();

create trigger agreement_issues_guard before update on agreement_issues for each row execute function vc_issue_guard();

create table executed_snapshots (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null unique references agreement_issues(id),
  document_sha256 text not null,
  signatures jsonb not null,
  pdf bytea not null,
  pdf_sha256 text not null,
  created_at timestamptz not null default now()
);
create trigger executed_snapshots_immutable before update or delete on executed_snapshots for each row execute function vc_forbid_mutation();
