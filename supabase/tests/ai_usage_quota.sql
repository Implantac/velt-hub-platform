-- Synthetic users/workspaces only. No provider is called; the entire fixture rolls back.
begin;
set local statement_timeout = '45s';
create temporary table qa_ai as
select gen_random_uuid() actor_id, gen_random_uuid() viewer_id, gen_random_uuid() ws_user,
       gen_random_uuid() ws_workspace;
create temporary table qa_pool(n integer primary key, user_id uuid unique not null);
insert into qa_pool select n, gen_random_uuid() from generate_series(1, 51) n;
create temporary table qa_decisions(label text, decision jsonb);
create temporary table qa_results(name text, passed boolean, expected text, actual text, affected bigint);
grant select on qa_ai to anon, authenticated;
grant select on qa_pool, qa_decisions to authenticated;
grant select, insert on qa_decisions, qa_results to authenticated;
grant insert on qa_results to anon, service_role;
insert into auth.users(id, email, raw_user_meta_data)
select u, 'qa-ai-' || u || '@example.invalid', '{}'::jsonb
from qa_ai cross join lateral unnest(array[actor_id, viewer_id]) u
union all
select user_id, 'qa-ai-' || user_id || '@example.invalid', '{}'::jsonb from qa_pool;
insert into public.workspaces(id, owner_id, name, slug)
select ws_user, actor_id, 'QA AI user quota', 'qa-ai-' || ws_user from qa_ai
union all
select ws_workspace, (select user_id from qa_pool where n = 1), 'QA AI workspace quota', 'qa-ai-' || ws_workspace from qa_ai;
insert into public.workspace_members(workspace_id, user_id, role)
select ws_user, actor_id, 'owner'::public.app_role from qa_ai
union all select ws_user, viewer_id, 'viewer'::public.app_role from qa_ai;
insert into public.workspace_members(workspace_id, user_id, role)
select ws_workspace, user_id, case when n = 1 then 'owner'::public.app_role else 'editor'::public.app_role end from qa_pool
union all select ws_workspace, actor_id, 'editor'::public.app_role from qa_ai
on conflict (workspace_id, user_id) do update set role = excluded.role;
create function pg_temp.ok(_value boolean) returns boolean language plpgsql as $$
begin if _value is distinct from true then raise exception 'AI quota assertion failed'; end if; return true; end $$;
create function pg_temp.probe(_name text, _sql text, _expected text default '00000', _rows bigint default 1)
returns void language plpgsql as $$
declare state text := '00000'; n bigint := 0;
begin
  begin
    execute _sql;
    get diagnostics n = row_count;
    raise exception using errcode = 'ZQAI1', message = 'rollback probe';
  exception
    when sqlstate 'ZQAI1' then null;
    when others then state := sqlstate; n := 0;
  end;
  insert into qa_results values (_name, state = _expected and (state <> '00000' or n = _rows), _expected, state, n);
end $$;
create function pg_temp.consume_first_fifty() returns boolean language plpgsql as $$
declare r record; d jsonb;
begin
  for r in select user_id from qa_pool where n <= 50 order by n loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
    d := public.consume_workspace_ai_quota((select ws_workspace from qa_ai));
    if d->>'allowed' is distinct from 'true' then return false; end if;
  end loop;
  return true;
end $$;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select pg_temp.probe('default quota policy uses five per user hour and fifty per workspace day',
  'select pg_temp.ok((select user_hour_limit = 5 and workspace_day_limit = 50 from public.ai_usage_quota_policy))');
select pg_temp.probe('trusted service role can adjust the private quota policy',
  'update public.ai_usage_quota_policy set user_hour_limit = 6 where singleton');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('sub', (select actor_id from qa_ai), 'role', 'authenticated')::text, true);
insert into qa_decisions select 'user_' || n, public.consume_workspace_ai_quota((select ws_user from qa_ai)) from generate_series(1, 5) n;
insert into qa_decisions values ('user_sixth', public.consume_workspace_ai_quota((select ws_user from qa_ai)));
select pg_temp.probe('five user calls are allowed and sixth is denied',
  'select pg_temp.ok((select count(*) = 5 and bool_and(decision->>''allowed'' = ''true'') from qa_decisions where label like ''user_%'' and label <> ''user_sixth'') and (select decision->>''allowed'' = ''false'' and decision->>''scope'' = ''user_hour'' from qa_decisions where label = ''user_sixth'')');
insert into qa_decisions values ('user_cross_workspace', public.consume_workspace_ai_quota((select ws_workspace from qa_ai)));
select pg_temp.probe('user hourly cap is shared across workspaces',
  'select pg_temp.ok((select decision->>''allowed'' = ''false'' and decision->>''scope'' = ''user_hour'' from qa_decisions where label = ''user_cross_workspace''))');
select set_config('request.jwt.claims', jsonb_build_object('sub', (select viewer_id from qa_ai), 'role', 'authenticated')::text, true);
select pg_temp.probe('viewer cannot consume quota',
  'select public.consume_workspace_ai_quota(ws_user) from qa_ai', '42501');
select set_config('request.jwt.claims', jsonb_build_object('sub', (select actor_id from qa_ai), 'role', 'authenticated')::text, true);
select pg_temp.probe('authenticated cannot read user counters',
  'select user_id from public.ai_user_hourly_usage', '42501');
select pg_temp.probe('authenticated cannot read workspace counters',
  'select workspace_id from public.ai_workspace_daily_usage', '42501');
select pg_temp.probe('authenticated cannot forge user counters',
  'insert into public.ai_user_hourly_usage(user_id, window_start, request_count) select actor_id, now(), 0 from qa_ai', '42501');
select pg_temp.probe('authenticated cannot read private quota policy',
  'select user_hour_limit from public.ai_usage_quota_policy', '42501');
select pg_temp.probe('authenticated cannot adjust private quota policy',
  'update public.ai_usage_quota_policy set user_hour_limit = 7 where singleton', '42501');

select pg_temp.probe('fifty different workspace members fit the daily cap',
  'select pg_temp.ok(pg_temp.consume_first_fifty())');
select set_config('request.jwt.claims', jsonb_build_object('sub', (select user_id from qa_pool where n = 51), 'role', 'authenticated')::text, true);
insert into qa_decisions values ('workspace_fifty_first', public.consume_workspace_ai_quota((select ws_workspace from qa_ai)));
select pg_temp.probe('fifty-first workspace call is denied for the shared day',
  'select pg_temp.ok((select decision->>''allowed'' = ''false'' and decision->>''scope'' = ''workspace_day'' from qa_decisions where label = ''workspace_fifty_first''))');
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.probe('anonymous cannot consume shared quota',
  'select public.consume_workspace_ai_quota((select ws_user from qa_ai))', '42501');
reset role;
select jsonb_build_object(
  'all_passed', bool_and(passed),
  'passed', count(*) filter (where passed),
  'failed', count(*) filter (where not passed),
  'total', count(*),
  'results', jsonb_agg(to_jsonb(r) order by name)
) from qa_results r;
rollback;
