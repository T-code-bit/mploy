-- DB-backed access-code / login lockout (replaces per-isolate in-memory
-- limiting as the authoritative throttle; edge functions keep the in-memory
-- limiter only as a fallback if the DB call fails).
-- Keys are SHA-256 hashes of scope+IP(+email) computed in the edge function,
-- so no raw IPs or emails are stored here.

create table if not exists public.access_code_attempts (
  scope text not null,
  key_hash text not null,
  failures integer not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (scope, key_hash)
);

alter table public.access_code_attempts enable row level security;
-- No policies: only the service role (edge functions) may touch this table.
revoke all on public.access_code_attempts from public, anon, authenticated;
grant all on public.access_code_attempts to service_role;

create or replace function public.access_lockout_retry_seconds(
  p_scope text,
  p_key_hash text
) returns integer
language sql
security definer
set search_path = public
as $$
  select coalesce(
    (select greatest(0, ceil(extract(epoch from (locked_until - now())))::integer)
       from public.access_code_attempts
      where scope = p_scope and key_hash = p_key_hash
        and locked_until is not null and locked_until > now()),
    0);
$$;

create or replace function public.record_access_failure(
  p_scope text,
  p_key_hash text,
  p_max_failures integer default 5,
  p_window_seconds integer default 900,
  p_lockout_seconds integer default 900
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_locked_until timestamptz;
begin
  -- Opportunistic cleanup of stale rows.
  delete from public.access_code_attempts
   where updated_at < now() - interval '1 day'
     and (locked_until is null or locked_until <= now());

  insert into public.access_code_attempts as a
    (scope, key_hash, failures, window_start, locked_until, updated_at)
  values (p_scope, p_key_hash, 1, now(),
          case when 1 >= p_max_failures
               then now() + make_interval(secs => p_lockout_seconds) end,
          now())
  on conflict (scope, key_hash) do update set
    failures = case
      when a.locked_until is not null and a.locked_until > now() then a.failures
      when a.window_start < now() - make_interval(secs => p_window_seconds) then 1
      else a.failures + 1
    end,
    window_start = case
      when a.locked_until is not null and a.locked_until > now() then a.window_start
      when a.window_start < now() - make_interval(secs => p_window_seconds) then now()
      else a.window_start
    end,
    locked_until = case
      when a.locked_until is not null and a.locked_until > now() then a.locked_until
      when (case when a.window_start < now() - make_interval(secs => p_window_seconds)
                 then 1 else a.failures + 1 end) >= p_max_failures
        then now() + make_interval(secs => p_lockout_seconds)
      else null
    end,
    updated_at = now()
  returning locked_until into v_locked_until;

  if v_locked_until is not null and v_locked_until > now() then
    return ceil(extract(epoch from (v_locked_until - now())))::integer;
  end if;
  return 0;
end;
$$;

create or replace function public.record_access_success(
  p_scope text,
  p_key_hash text
) returns void
language sql
security definer
set search_path = public
as $$
  delete from public.access_code_attempts
   where scope = p_scope and key_hash = p_key_hash;
$$;

revoke all on function public.access_lockout_retry_seconds(text, text) from public, anon, authenticated;
revoke all on function public.record_access_failure(text, text, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.record_access_success(text, text) from public, anon, authenticated;
grant execute on function public.access_lockout_retry_seconds(text, text) to service_role;
grant execute on function public.record_access_failure(text, text, integer, integer, integer) to service_role;
grant execute on function public.record_access_success(text, text) to service_role;
