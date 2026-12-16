-- Equity / asset interests, economic participation and payments; CMS.

create table equity_interests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id),
  issue_id uuid references agreement_issues(id),
  instrument text not null,               -- e.g. common shares, membership units, option, warrant
  percentage numeric(9, 6) not null check (percentage > 0 and percentage <= 50),
  vesting_terms text,
  issuance_document_ref text,              -- separate corporate instrument required
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'issued', 'cancelled')),
  created_at timestamptz not null default now()
);

create table asset_interests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id),
  asset_type text not null,
  description text not null,
  interest_type text not null check (interest_type in ('license', 'assignment', 'income_participation', 'conveyance')),
  percentage numeric(9, 6),               -- NOT finalized by owner; nullable on purpose
  instrument_ref text,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'executed', 'ended')),
  created_at timestamptz not null default now()
);

create table economic_participations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id),
  issue_id uuid references agreement_issues(id),
  kind text not null check (kind in ('revenue_share', 'profit_share', 'royalty', 'license_fee', 'distribution', 'exit', 'asset_income', 'operational_bonus')),
  rate numeric(12, 6),
  basis text not null,
  perpetual boolean not null default false,
  created_at timestamptz not null default now()
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  participation_id uuid not null references economic_participations(id),
  period_start date not null,
  period_end date not null,
  base_amount numeric(24, 2) not null,
  rate numeric(12, 6) not null,
  amount_due numeric(24, 2) not null,
  currency char(3) not null default 'USD',
  status text not null default 'calculated' check (status in ('calculated', 'invoiced', 'paid', 'disputed', 'written_off')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);

-- CMS ------------------------------------------------------------------
create table service_categories (
  slug text primary key,
  name text not null,
  sort integer not null default 0
);

create type content_status as enum ('draft', 'in_review', 'approved', 'published', 'archived');
create table content_pages (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('service', 'hub', 'article', 'page')),
  slug text not null,
  category_slug text references service_categories(slug),
  status content_status not null default 'draft',
  current_revision_id uuid,
  founder_approved_by uuid references admin_users(id),
  founder_approved_at timestamptz,
  editorial_approved_by uuid references admin_users(id),
  editorial_approved_at timestamptz,
  compliance_approved_by uuid references admin_users(id),
  compliance_approved_at timestamptz,
  scheduled_publish_at timestamptz,
  published_at timestamptz,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug),
  check (status not in ('approved', 'published') or
         (founder_approved_at is not null and editorial_approved_at is not null and compliance_approved_at is not null))
);
create trigger content_pages_updated before update on content_pages for each row execute function vc_set_updated_at();
create index content_pages_status_idx on content_pages(status);

create table content_revisions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references content_pages(id) on delete cascade,
  revision integer not null,
  frontmatter jsonb not null,
  body_md text not null,
  word_count integer not null,
  created_by uuid references admin_users(id),
  created_at timestamptz not null default now(),
  unique (page_id, revision)
);
create trigger content_revisions_immutable before update on content_revisions for each row execute function vc_forbid_mutation();
alter table content_pages add constraint content_pages_current_rev_fk foreign key (current_revision_id) references content_revisions(id);

create table keywords (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references content_pages(id) on delete cascade,
  keyword text not null,
  kind text not null check (kind in ('primary', 'secondary', 'long_tail', 'informational', 'commercial')),
  monthly_volume integer,                 -- null = unverified; never invented
  difficulty integer,
  source text,
  verified boolean not null default false,
  measured_at timestamptz,
  unique (page_id, keyword)
);

create table content_links (
  from_page_id uuid not null references content_pages(id) on delete cascade,
  to_path text not null,
  primary key (from_page_id, to_path)
);

create table search_performance (
  page_id uuid not null references content_pages(id) on delete cascade,
  day date not null,
  clicks integer not null default 0,
  impressions integer not null default 0,
  avg_position numeric(6, 2),
  source text not null default 'search_console',
  primary key (page_id, day, source)
);

create table analytics_events (
  id bigserial primary key,
  occurred_at timestamptz not null default now(),
  event text not null check (event in ('service_view', 'cta_click', 'calculator_run', 'application_submitted', 'network_submitted', 'engagement_approved')),
  path text,
  country char(2),
  meta jsonb not null default '{}'::jsonb   -- never contains personal data
);
