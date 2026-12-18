-- Synthetic fixtures only; all writes roll back. Exercises direct-table RLS and identity guards.
begin;
set local statement_timeout = '30s';
create temporary table qa_skill as
select gen_random_uuid() owner_id, gen_random_uuid() actor_id, gen_random_uuid() other_id,
       gen_random_uuid() ws, gen_random_uuid() foreign_ws, gen_random_uuid() assessment_id;
create temporary table qa_results(name text, passed boolean, expected text, actual text, affected bigint);
grant select on qa_skill to authenticated;
grant select, insert on qa_results to authenticated;
insert into auth.users(id, email, raw_user_meta_data)
select u, 'qa-skill-' || u || '@example.invalid', '{}'::jsonb
from qa_skill cross join lateral unnest(array[owner_id, actor_id, other_id]) u;
insert into public.workspaces(id, owner_id, name, slug)
select ws, owner_id, 'QA Skill scope', 'qa-skill-' || ws from qa_skill
union all
select foreign_ws, other_id, 'QA Skill foreign scope', 'qa-skill-' || foreign_ws from qa_skill;
insert into public.workspace_members(workspace_id, user_id, role)
select ws, actor_id, 'viewer'::public.app_role from qa_skill;
insert into public.skill_assessments(id, user_id, workspace_id, area, score, notes)
select assessment_id, actor_id, ws, 'copy'::public.skill_area, 40, 'fixture' from qa_skill;
create function pg_temp.probe(_name text, _sql text, _expected text default '00000', _rows bigint default 1)
returns void language plpgsql as $$
declare state text := '00000'; n bigint := 0;
begin
  begin
    execute _sql;
    get diagnostics n = row_count;
    raise exception using errcode = 'ZQSM1', message = 'rollback probe';
  exception
    when sqlstate 'ZQSM1' then null;
    when others then state := sqlstate; n := 0;
  end;
  insert into qa_results values (_name, state = _expected and (state <> '00000' or n = _rows), _expected, state, n);
end $$;

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('sub', (select actor_id from qa_skill), 'role', 'authenticated')::text, true);
select pg_temp.probe('viewer_can_update_own_assessment_while_member',
  'update public.skill_assessments set score = 75 where id = (select assessment_id from qa_skill)');
select pg_temp.probe('cannot_update_another_users_assessment',
  'update public.skill_assessments set score = 99 where user_id = (select other_id from qa_skill)', '00000', 0);
select pg_temp.probe('workspace_identity_cannot_be_reassigned',
  'update public.skill_assessments set workspace_id = (select foreign_ws from qa_skill) where id = (select assessment_id from qa_skill)', '23514');
select pg_temp.probe('user_identity_cannot_be_reassigned',
  'update public.skill_assessments set user_id = (select other_id from qa_skill) where id = (select assessment_id from qa_skill)', '23514');
select pg_temp.probe('assessment_id_cannot_be_reassigned',
  'update public.skill_assessments set id = gen_random_uuid() where id = (select assessment_id from qa_skill)', '23514');
select pg_temp.probe('assessment_area_cannot_be_reassigned',
  'update public.skill_assessments set area = ''sales'' where id = (select assessment_id from qa_skill)', '23514');
reset role;
delete from public.workspace_members
where workspace_id = (select ws from qa_skill) and user_id = (select actor_id from qa_skill);
set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('sub', (select actor_id from qa_skill), 'role', 'authenticated')::text, true);
select pg_temp.probe('revoked_member_cannot_read_own_assessment',
  'select id from public.skill_assessments where id = (select assessment_id from qa_skill)', '00000', 0);
select pg_temp.probe('revoked_member_cannot_update_assessment',
  'update public.skill_assessments set score = 90 where id = (select assessment_id from qa_skill)', '00000', 0);
select pg_temp.probe('revoked_member_cannot_delete_assessment',
  'delete from public.skill_assessments where id = (select assessment_id from qa_skill)', '00000', 0);
reset role;
select jsonb_build_object(
  'all_passed', bool_and(passed),
  'passed', count(*) filter (where passed),
  'failed', count(*) filter (where not passed),
  'total', count(*),
  'results', jsonb_agg(to_jsonb(r) order by name)
) from qa_results r;
rollback;
