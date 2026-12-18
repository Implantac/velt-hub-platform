-- Distributed AI usage guard. Requests are counted before the provider call;
-- failed/ambiguous provider outcomes remain charged conservatively.
-- Defaults: 5 requests per authenticated user per UTC hour; 50 per workspace UTC day.
-- Trusted operators can tune the private policy row without changing the RPC.
-- No prompt, response, provider key, or business data is persisted here.

create table public.ai_usage_quota_policy (
  singleton boolean primary key default true check (singleton),
  user_hour_limit integer not null default 5 check (user_hour_limit between 1 and 1000),
  workspace_day_limit integer not null default 50 check (workspace_day_limit between 1 and 10000),
  updated_at timestamptz not null default clock_timestamp()
);
insert into public.ai_usage_quota_policy(singleton, user_hour_limit, workspace_day_limit)
values (true, 5, 50);
alter table public.ai_usage_quota_policy enable row level security;
revoke all on public.ai_usage_quota_policy from public, anon, authenticated, service_role;
grant select, update on public.ai_usage_quota_policy to service_role;

create table public.ai_user_hourly_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  request_count integer not null check (request_count between 0 and 1000),
  updated_at timestamptz not null default clock_timestamp()
);

create table public.ai_workspace_daily_usage (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  usage_day date not null,
  request_count integer not null check (request_count between 0 and 10000),
  updated_at timestamptz not null default clock_timestamp()
);

alter table public.ai_user_hourly_usage enable row level security;
alter table public.ai_workspace_daily_usage enable row level security;
revoke all on public.ai_user_hourly_usage from public, anon, authenticated, service_role;
revoke all on public.ai_workspace_daily_usage from public, anon, authenticated, service_role;

create or replace function public.consume_workspace_ai_quota(_workspace_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor uuid := auth.uid();
  now_utc timestamptz := clock_timestamp();
  hour_utc timestamptz;
  day_utc date;
  user_count integer := 0;
  workspace_count integer := 0;
  user_limit integer;
  workspace_limit integer;
  current_user_window timestamptz;
  current_workspace_day date;
begin
  if actor is null or _workspace_id is null then
    raise exception using errcode = '42501', message = 'AI quota requires an authenticated workspace member';
  end if;

  if not exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = _workspace_id
      and wm.user_id = actor
      and wm.role = any(array['owner','admin','editor']::public.app_role[])
  ) then
    raise exception using errcode = '42501', message = 'AI quota requires editor access to the workspace';
  end if;

  select p.user_hour_limit, p.workspace_day_limit
    into user_limit, workspace_limit
    from public.ai_usage_quota_policy p
    where p.singleton
    for share;
  if not found or user_limit is null or workspace_limit is null then
    raise exception using errcode = '55000', message = 'AI quota policy is unavailable';
  end if;

  hour_utc := date_trunc('hour', now_utc at time zone 'UTC') at time zone 'UTC';
  day_utc := (now_utc at time zone 'UTC')::date;

  -- Fixed lock ordering prevents deadlocks and serializes absent-row upserts.
  perform pg_advisory_xact_lock(hashtextextended('ai-user:' || actor::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('ai-workspace:' || _workspace_id::text, 0));

  select u.window_start, u.request_count
    into current_user_window, user_count
    from public.ai_user_hourly_usage u
    where u.user_id = actor
    for update;
  if not found or current_user_window is distinct from hour_utc then
    user_count := 0;
  end if;

  select w.usage_day, w.request_count
    into current_workspace_day, workspace_count
    from public.ai_workspace_daily_usage w
    where w.workspace_id = _workspace_id
    for update;
  if not found or current_workspace_day is distinct from day_utc then
    workspace_count := 0;
  end if;

  if user_count >= user_limit then
    return jsonb_build_object(
      'allowed', false,
      'scope', 'user_hour',
      'retry_at', hour_utc + interval '1 hour'
    );
  end if;
  if workspace_count >= workspace_limit then
    return jsonb_build_object(
      'allowed', false,
      'scope', 'workspace_day',
      'retry_at', (day_utc + 1)::timestamp at time zone 'UTC'
    );
  end if;

  insert into public.ai_user_hourly_usage(user_id, window_start, request_count, updated_at)
  values (actor, hour_utc, user_count + 1, now_utc)
  on conflict (user_id) do update
    set window_start = excluded.window_start,
        request_count = excluded.request_count,
        updated_at = excluded.updated_at;

  insert into public.ai_workspace_daily_usage(workspace_id, usage_day, request_count, updated_at)
  values (_workspace_id, day_utc, workspace_count + 1, now_utc)
  on conflict (workspace_id) do update
    set usage_day = excluded.usage_day,
        request_count = excluded.request_count,
        updated_at = excluded.updated_at;

  return jsonb_build_object(
    'allowed', true,
    'user_remaining', user_limit - user_count - 1,
    'workspace_remaining', workspace_limit - workspace_count - 1
  );
end;
$$;

revoke all on function public.consume_workspace_ai_quota(uuid) from public, anon, service_role;
grant execute on function public.consume_workspace_ai_quota(uuid) to authenticated;
