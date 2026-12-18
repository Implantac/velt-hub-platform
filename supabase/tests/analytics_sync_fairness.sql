-- Synthetic channels only; claims advance in a transaction that always rolls back.
begin;
set local statement_timeout = '30s';
create temporary table qa_cursor as
select gen_random_uuid() owner_id, gen_random_uuid() ws, gen_random_uuid() foreign_owner,
       gen_random_uuid() foreign_ws, '00000000-0000-4000-8000-000000000001'::uuid foreign_channel;
create temporary table qa_targets(n integer primary key, channel_id uuid unique not null);
insert into qa_targets select n, gen_random_uuid() from generate_series(1, 51) n;
create temporary table qa_seen(batch integer, channel_id uuid, workspace_id uuid);
create temporary table qa_results(name text, passed boolean, expected text, actual text, affected bigint);
grant select on qa_cursor, qa_targets to service_role;
grant insert, select on qa_seen to service_role;
grant select on qa_cursor to authenticated;
grant insert on qa_results to service_role, authenticated;
insert into auth.users(id, email, raw_user_meta_data)
select u, 'qa-analytics-cursor-' || u || '@example.invalid', '{}'::jsonb
from qa_cursor cross join lateral unnest(array[owner_id, foreign_owner]) u;
insert into public.workspaces(id, owner_id, name, slug)
select ws, owner_id, 'QA analytics cursor', 'qa-cursor-' || ws from qa_cursor
union all
select foreign_ws, foreign_owner, 'QA analytics cursor other workspace', 'qa-cursor-' || foreign_ws from qa_cursor;
insert into public.channels(id, workspace_id, platform, status, external_id)
select t.channel_id, q.ws, 'facebook'::public.social_platform, 'connected'::public.channel_status,
       'QA_CURSOR_' || t.n::text
from qa_targets t cross join qa_cursor q
union all
select q.foreign_channel, q.foreign_ws, 'youtube'::public.social_platform,
       'connected'::public.channel_status, 'QA_CURSOR_FOREIGN'
from qa_cursor q;
create function pg_temp.ok(_value boolean) returns boolean language plpgsql as $$
begin if _value is distinct from true then raise exception 'analytics cursor assertion failed'; end if; return true; end $$;
create function pg_temp.probe(_name text, _sql text, _expected text default '00000', _rows bigint default 1)
returns void language plpgsql as $$
declare state text := '00000'; n bigint := 0;
begin
  begin
    execute _sql;
    get diagnostics n = row_count;
    raise exception using errcode = 'ZQAC1', message = 'rollback probe';
  exception
    when sqlstate 'ZQAC1' then null;
    when others then state := sqlstate; n := 0;
  end;
  insert into qa_results values (_name, state = _expected and (state <> '00000' or n = _rows), _expected, state, n);
end $$;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into qa_seen(batch, channel_id, workspace_id)
select 1, id, workspace_id from public.claim_analytics_sync_channels((select ws from qa_cursor), 50);
insert into qa_seen(batch, channel_id, workspace_id)
select 2, id, workspace_id from public.claim_analytics_sync_channels((select ws from qa_cursor), 50);
select pg_temp.probe('first round-robin claim has fifty rows',
  'select pg_temp.ok((select count(*) = 50 from qa_seen where batch = 1))');
select pg_temp.probe('second round-robin claim has fifty rows',
  'select pg_temp.ok((select count(*) = 50 from qa_seen where batch = 2))');
select pg_temp.probe('two consecutive claims reach all fifty-one channels without starvation',
  'select pg_temp.ok((select count(distinct channel_id) = 51 and bool_and(workspace_id = (select ws from qa_cursor)) from qa_seen))');
insert into qa_seen(batch, channel_id, workspace_id)
select 3, id, workspace_id from public.claim_analytics_sync_channels(null, 50);
select pg_temp.probe('global scope has its own cursor and includes other workspaces',
  'select pg_temp.ok((select count(*) = 50 and bool_or(workspace_id = (select foreign_ws from qa_cursor)) from qa_seen where batch = 3))');
select pg_temp.probe('claim limit is bounded',
  'select * from public.claim_analytics_sync_channels((select ws from qa_cursor), 51)', '22023');
reset role;
select pg_temp.probe('cursor state is isolated by scope',
  'select pg_temp.ok((select count(*) = 2 from public.analytics_sync_cursor))');
set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('sub', (select owner_id from qa_cursor), 'role', 'authenticated')::text, true);
select pg_temp.probe('authenticated users cannot claim the service cursor',
  'select * from public.claim_analytics_sync_channels((select ws from qa_cursor), 10)', '42501');
reset role;
select jsonb_build_object(
  'all_passed', bool_and(passed),
  'passed', count(*) filter (where passed),
  'failed', count(*) filter (where not passed),
  'total', count(*),
  'results', jsonb_agg(to_jsonb(r) order by name)
) from qa_results r;
rollback;
