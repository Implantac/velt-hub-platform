-- Durable round-robin claims prevent the first page of connected channels from
-- monopolizing every global analytics run. The cursor advances at claim time so
-- a failing/unsupported channel cannot pin the queue. No business payloads are stored.
create table public.analytics_sync_cursor (
  scope_key text primary key check (scope_key = 'global' or scope_key ~ '^[0-9a-f-]{36}$'),
  last_channel_id uuid,
  updated_at timestamptz not null default clock_timestamp(),
  batches_claimed bigint not null default 0 check (batches_claimed >= 0)
);

alter table public.analytics_sync_cursor enable row level security;
revoke all on public.analytics_sync_cursor from public, anon, authenticated, service_role;

create or replace function public.claim_analytics_sync_channels(
  _workspace_id uuid default null,
  _limit integer default 50
)
returns table (
  id uuid,
  workspace_id uuid,
  platform public.social_platform,
  external_id text,
  metadata jsonb,
  status text
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  scope text := coalesce(_workspace_id::text, 'global');
  last_id uuid;
  selected_ids uuid[];
  after_ids uuid[];
  wrap_ids uuid[];
begin
  if _limit is null or _limit < 1 or _limit > 50 then
    raise exception using errcode = '22023', message = 'Analytics channel claim limit must be between 1 and 50';
  end if;

  if _workspace_id is not null and not exists (
    select 1 from public.workspaces w where w.id = _workspace_id
  ) then
    raise exception using errcode = '22023', message = 'Unknown analytics workspace scope';
  end if;

  -- One cursor per scope; claiming and advancing it are a single transaction.
  perform pg_advisory_xact_lock(hashtextextended('analytics-cursor:' || scope, 0));
  select c.last_channel_id into last_id
    from public.analytics_sync_cursor c
    where c.scope_key = scope
    for update;

  select array_agg(q.id order by q.id) into after_ids
    from (
      select ch.id
      from public.channels ch
      where ch.status = 'connected'
        and (_workspace_id is null or ch.workspace_id = _workspace_id)
        and (last_id is null or ch.id > last_id)
      order by ch.id
      limit _limit
    ) q;
  selected_ids := coalesce(after_ids, array[]::uuid[]);

  if last_id is not null and cardinality(selected_ids) < _limit then
    select array_agg(q.id order by q.id) into wrap_ids
      from (
        select ch.id
        from public.channels ch
        where ch.status = 'connected'
          and (_workspace_id is null or ch.workspace_id = _workspace_id)
          and ch.id <= last_id
        order by ch.id
        limit (_limit - cardinality(selected_ids))
      ) q;
    selected_ids := selected_ids || coalesce(wrap_ids, array[]::uuid[]);
  end if;

  if cardinality(selected_ids) > 0 then
    insert into public.analytics_sync_cursor(scope_key, last_channel_id, updated_at, batches_claimed)
      values (scope, selected_ids[cardinality(selected_ids)], clock_timestamp(), 1)
    on conflict (scope_key) do update
      set last_channel_id = excluded.last_channel_id,
          updated_at = excluded.updated_at,
          batches_claimed = public.analytics_sync_cursor.batches_claimed + 1;

    return query
      select ch.id, ch.workspace_id, ch.platform, ch.external_id, ch.metadata, ch.status::text
      from public.channels ch
      where ch.id = any(selected_ids)
        and ch.status = 'connected'
        and (_workspace_id is null or ch.workspace_id = _workspace_id)
      order by array_position(selected_ids, ch.id);
  end if;
end;
$$;

revoke all on function public.claim_analytics_sync_channels(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_analytics_sync_channels(uuid, integer) to service_role;
