-- Match direct-table Skill Map writes to the visibility scope already used by
-- SELECT, and make the user's (id, workspace, area) assessment identity immutable.
-- The supported native server function still performs its own membership checks/CAS.

drop policy if exists skill_update on public.skill_assessments;
create policy skill_update on public.skill_assessments
  for update to authenticated
  using (user_id = auth.uid() and public.is_workspace_member(workspace_id))
  with check (user_id = auth.uid() and public.is_workspace_member(workspace_id));

drop policy if exists skill_delete on public.skill_assessments;
create policy skill_delete on public.skill_assessments
  for delete to authenticated
  using (user_id = auth.uid() and public.is_workspace_member(workspace_id));

create or replace function public.guard_skill_assessment_identity()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.workspace_id is distinct from old.workspace_id
     or new.area is distinct from old.area then
    raise exception using errcode = '23514', message = 'Skill assessment identity is immutable';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_skill_assessment_identity() from public, anon, authenticated, service_role;
create trigger guard_skill_assessment_identity
  before update on public.skill_assessments
  for each row execute function public.guard_skill_assessment_identity();
