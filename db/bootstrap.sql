-- SIGNAL v1 data foundation. Apply only to the dedicated SIGNAL database.
-- No business data or credentials are seeded here. Run once via psql with ON_ERROR_STOP.
begin;
create table public.signal_businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);
create table public.signal_memberships (
  business_id uuid not null references public.signal_businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_role text not null check (access_role in ('owner','operator','viewer')),
  created_at timestamptz not null default now(),
  primary key (business_id,user_id)
);
create index signal_memberships_user_idx on public.signal_memberships(user_id,business_id);
create table public.signal_integrations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.signal_businesses(id),
  provider text not null,
  state text not null default 'not_connected' check (state in ('not_connected','configured','healthy','degraded','error','disabled')),
  last_checked_at timestamptz,
  status_message text,
  created_at timestamptz not null default now(),
  unique(business_id,provider)
);
create table public.signal_market_signals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.signal_businesses(id),
  category text not null check (category in ('market','permit','property','competitor','seo','advertising')),
  title text not null,
  summary text,
  source_name text not null,
  source_url text,
  source_record_id text,
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique(business_id,source_name,source_record_id)
);
create table public.signal_business_leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.signal_businesses(id),
  company_name text not null,
  website text,
  business_email text,
  business_phone text,
  source_name text not null,
  source_url text,
  source_record_id text,
  qualification_score integer check (qualification_score between 0 and 100),
  state text not null default 'new' check (state in ('new','qualified','review','disqualified','converted')),
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(business_id,source_name,source_record_id)
);
create table public.signal_campaign_proposals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.signal_businesses(id),
  platform text not null check (platform in ('google','meta')),
  title text not null,
  budget_cents bigint not null check (budget_cents > 0),
  currency char(3) not null default 'USD',
  state text not null default 'draft' check (state in ('draft','pending_review','rejected','approved')),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  check (state <> 'approved' or (approved_by is not null and approved_at is not null))
);
create table public.signal_job_runs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.signal_businesses(id),
  workflow_name text not null,
  execution_id text not null,
  state text not null check (state in ('queued','running','succeeded','failed','partial')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  records_processed integer not null default 0 check (records_processed >= 0),
  unique(business_id,workflow_name,execution_id),
  check (finished_at is null or finished_at >= started_at)
);
create table public.signal_audit_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.signal_businesses(id),
  actor_type text not null check (actor_type in ('user','agent','workflow','system')),
  event_type text not null,
  resource_id uuid,
  created_at timestamptz not null default now()
);
-- No client-side write access in v1; only backend jobs may write.
-- Memberships are provisioned by an authorized administrator, not by the client.
alter table public.signal_businesses enable row level security;
alter table public.signal_memberships enable row level security;
revoke all on table public.signal_businesses,public.signal_memberships from public,anon,authenticated;
grant select on table public.signal_businesses,public.signal_memberships to authenticated;
grant select,insert,update,delete on table public.signal_businesses,public.signal_memberships to service_role;
create policy signal_membership_self_read on public.signal_memberships for select to authenticated
  using (user_id=(select auth.uid()));
create policy signal_business_member_read on public.signal_businesses for select to authenticated
  using (exists(select 1 from public.signal_memberships m where m.business_id=id and m.user_id=(select auth.uid())));
do $foundation$
declare t text;
begin
  foreach t in array array['signal_integrations','signal_market_signals','signal_business_leads','signal_campaign_proposals','signal_job_runs','signal_audit_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public,anon,authenticated',t);
    execute format('grant select on table public.%I to authenticated',t);
    execute format('grant select,insert,update,delete on table public.%I to service_role',t);
    execute format('create index on public.%I (business_id)',t);
    execute format('create policy signal_tenant_read on public.%I for select to authenticated using (exists (select 1 from public.signal_memberships m where m.business_id=%I.business_id and m.user_id=(select auth.uid())))',t,t);
  end loop;
end $foundation$;
-- Audit events are append-only for the API service role.
revoke update,delete on public.signal_audit_events from service_role;
notify pgrst, 'reload schema';
commit;
