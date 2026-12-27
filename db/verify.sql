-- Run on a disposable/staging SIGNAL instance after db/bootstrap.sql.
-- Test fixtures and assertions are rolled back; do not run against unrelated databases.
\set ON_ERROR_STOP on
begin;
do $checks$
declare t text; rls boolean;
begin
  foreach t in array array['signal_businesses','signal_memberships','signal_integrations','signal_market_signals','signal_business_leads','signal_campaign_proposals','signal_job_runs','signal_audit_events'] loop
    select c.relrowsecurity into rls from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=t;
    if rls is distinct from true then raise exception 'RLS absent on %',t; end if;
    if has_table_privilege('anon','public.'||t,'select') or
       has_table_privilege('anon','public.'||t,'insert,update,delete') then raise exception 'Anonymous grant on %',t; end if;
    if not has_table_privilege('authenticated','public.'||t,'select') or
       has_table_privilege('authenticated','public.'||t,'insert,update,delete') then raise exception 'Unexpected authenticated grants on %',t; end if;
  end loop;
  if has_table_privilege('service_role','public.signal_audit_events','update,delete') then
    raise exception 'Service role can modify audit events';
  end if;
end $checks$;
-- Create two synthetic users and two tenant fixtures inside the transaction.
insert into auth.users(id,email,aud,role,created_at,updated_at) values
 ('40100000-0000-4000-8000-000000000001','signal-test-a@example.invalid','authenticated','authenticated',now(),now()),
 ('40100000-0000-4000-8000-000000000002','signal-test-b@example.invalid','authenticated','authenticated',now(),now());
insert into public.signal_businesses(id,slug,name) values
 ('40200000-0000-4000-8000-000000000001','signal-test-a','Synthetic A'),
 ('40200000-0000-4000-8000-000000000002','signal-test-b','Synthetic B');
insert into public.signal_memberships(business_id,user_id,access_role) values
 ('40200000-0000-4000-8000-000000000001','40100000-0000-4000-8000-000000000001','viewer'),
 ('40200000-0000-4000-8000-000000000002','40100000-0000-4000-8000-000000000002','viewer');
insert into public.signal_market_signals(business_id,category,title,source_name,observed_at) values
 ('40200000-0000-4000-8000-000000000001','market','Fixture A','test',now()),
 ('40200000-0000-4000-8000-000000000002','market','Fixture B','test',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','40100000-0000-4000-8000-000000000001',true);
do $tenant$
begin
  if (select count(*) from public.signal_businesses where slug like 'signal-test-%') <> 1 then
    raise exception 'Tenant A business isolation failed';
  end if;
  if (select count(*) from public.signal_market_signals where source_name='test') <> 1 then
    raise exception 'Tenant A signal isolation failed';
  end if;
  if exists(select 1 from public.signal_market_signals where title='Fixture B') then
    raise exception 'Tenant B data leaked';
  end if;
  if (select count(*) from public.signal_memberships where user_id='40100000-0000-4000-8000-000000000002') <> 0 then
    raise exception 'Other user membership leaked';
  end if;
end $tenant$;
reset role;
rollback;
select 'SIGNAL security checks passed' as result;
