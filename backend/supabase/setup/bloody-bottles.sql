begin;

create schema if not exists releva_bottles;
revoke all on schema releva_bottles from public, anon, authenticated;
grant usage on schema releva_bottles to anon, authenticated;

create table if not exists releva_bottles.rounds (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default clock_timestamp(),
  elapsed_ms integer check (elapsed_ms between 300 and 900000),
  player_name text check (char_length(player_name) between 1 and 32),
  saved_at timestamptz,
  check ((player_name is null) = (saved_at is null)),
  check (player_name is null or elapsed_ms is not null)
);
alter table releva_bottles.rounds enable row level security;
revoke all on releva_bottles.rounds from public, anon, authenticated;

create index if not exists bottles_best_by_player_idx
  on releva_bottles.rounds (lower(player_name), elapsed_ms, saved_at, id)
  where player_name is not null;
create index if not exists bottles_pending_since_idx
  on releva_bottles.rounds (started_at)
  where player_name is null;

-- The public wrappers only expose these specific operations. A round UUID is
-- an anonymous player's capability to finish and name that round.
create or replace function releva_bottles.start_round()
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare round_id uuid;
begin
  delete from releva_bottles.rounds as round
  where round.id in (
    select pending.id from releva_bottles.rounds as pending
    where pending.player_name is null and pending.started_at < now() - interval '30 minutes'
    order by pending.started_at limit 16
    for update skip locked
  );

  insert into releva_bottles.rounds default values returning id into round_id;
  return round_id;
end;
$$;

create or replace function releva_bottles.finish_round(round_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  finished_at timestamptz := clock_timestamp();
  recorded_ms integer;
begin
  update releva_bottles.rounds as round
  set elapsed_ms = round(extract(epoch from finished_at - started_at) * 1000)::integer
  where round.id = round_id and round.elapsed_ms is null
    and finished_at >= round.started_at + interval '300 milliseconds'
    and finished_at <= round.started_at + interval '15 minutes'
  returning elapsed_ms into recorded_ms;

  if recorded_ms is not null then return recorded_ms; end if;

  select elapsed_ms into recorded_ms from releva_bottles.rounds as round
  where round.id = round_id and round.started_at >= now() - interval '30 minutes';
  return recorded_ms;
end;
$$;

create or replace function releva_bottles.save_round(round_id uuid, alias_input text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  alias_name text := btrim(regexp_replace(alias_input, '[[:space:]]+', ' ', 'g'));
  recorded_ms integer;
begin
  if alias_name is null or char_length(alias_name) not between 1 and 32
    or alias_name ~ '[[:cntrl:]]' then
    raise exception 'Nombre inválido' using errcode = '22023';
  end if;

  update releva_bottles.rounds as round
  set player_name = alias_name, saved_at = clock_timestamp()
  where round.id = round_id and round.elapsed_ms is not null and round.player_name is null
    and round.started_at >= now() - interval '30 minutes'
  returning elapsed_ms into recorded_ms;

  if recorded_ms is not null then return recorded_ms; end if;

  select elapsed_ms into recorded_ms from releva_bottles.rounds as round
  where round.id = round_id and round.player_name = alias_name;
  return recorded_ms;
end;
$$;

create or replace function releva_bottles.leaderboard()
returns table (player_name text, elapsed_ms integer)
language sql stable security definer set search_path = ''
as $$
  select best.player_name, best.elapsed_ms
  from (
    select distinct on (lower(round.player_name))
      round.player_name, round.elapsed_ms, round.saved_at, round.id
    from releva_bottles.rounds as round
    where round.player_name is not null
    order by lower(round.player_name), round.elapsed_ms, round.saved_at, round.id
  ) as best
  order by best.elapsed_ms, best.saved_at, best.id
  limit 10;
$$;

create or replace function public.start_bloody_bottles_round()
returns uuid language sql security invoker set search_path = ''
as $$ select releva_bottles.start_round(); $$;

create or replace function public.finish_bloody_bottles_round(round_id uuid)
returns integer language sql security invoker set search_path = ''
as $$ select releva_bottles.finish_round(round_id); $$;

create or replace function public.save_bloody_bottles_round(round_id uuid, alias_input text)
returns integer language sql security invoker set search_path = ''
as $$ select releva_bottles.save_round(round_id, alias_input); $$;

create or replace function public.bloody_bottles_leaderboard()
returns table (player_name text, elapsed_ms integer)
language sql stable security invoker set search_path = ''
as $$ select * from releva_bottles.leaderboard(); $$;

revoke all on function
  releva_bottles.start_round(),
  releva_bottles.finish_round(uuid),
  releva_bottles.save_round(uuid, text),
  releva_bottles.leaderboard(),
  public.start_bloody_bottles_round(),
  public.finish_bloody_bottles_round(uuid),
  public.save_bloody_bottles_round(uuid, text),
  public.bloody_bottles_leaderboard()
from public, anon, authenticated;

grant execute on function
  releva_bottles.start_round(),
  releva_bottles.finish_round(uuid),
  releva_bottles.save_round(uuid, text),
  releva_bottles.leaderboard(),
  public.start_bloody_bottles_round(),
  public.finish_bloody_bottles_round(uuid),
  public.save_bloody_bottles_round(uuid, text),
  public.bloody_bottles_leaderboard()
to anon, authenticated;

notify pgrst, 'reload schema';
commit;
