begin;

create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  series_title text not null check (char_length(series_title) between 1 and 120 and series_title = btrim(series_title)),
  series_key text generated always as (lower(series_title)) stored,
  episode_number integer not null check (episode_number between 1 and 9999),
  episode_title text not null check (char_length(episode_title) between 1 and 160 and episode_title = btrim(episode_title)),
  published_at timestamptz,
  unique (series_key, episode_number)
);

create index if not exists episodes_latest_idx
on public.episodes (published_at desc, id desc) where published_at is not null;

alter table public.episodes enable row level security;
revoke all on public.episodes from public, anon, authenticated;
grant select on public.episodes to anon, authenticated;
grant insert (series_title, episode_number, episode_title) on public.episodes to authenticated;
grant update (published_at) on public.episodes to authenticated;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('releva-episodes', 'releva-episodes', true, array['video/mp4'])
on conflict (id) do nothing;

drop policy if exists "Releva visitors read published episodes" on public.episodes;
create policy "Releva visitors read published episodes"
on public.episodes for select to anon, authenticated
using (published_at is not null);

drop policy if exists "Releva admins read episode drafts" on public.episodes;
create policy "Releva admins read episode drafts"
on public.episodes for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true');

drop policy if exists "Releva admins reserve episodes" on public.episodes;
create policy "Releva admins reserve episodes"
on public.episodes for insert to authenticated
with check (
  published_at is null and (select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true'
);

drop policy if exists "Releva admins inspect episode uploads" on storage.objects;
create policy "Releva admins inspect episode uploads"
on storage.objects for select to authenticated
using (
  bucket_id = 'releva-episodes' and (select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true'
);

drop policy if exists "Releva admins upload to an episode draft" on storage.objects;
create policy "Releva admins upload to an episode draft"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'releva-episodes'
  and (select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true'
  and exists (
    select 1 from public.episodes as episode
    where episode.id::text || '.mp4' = objects.name and episode.published_at is null
  )
);

drop policy if exists "Releva admins publish uploaded episodes" on public.episodes;
create policy "Releva admins publish uploaded episodes"
on public.episodes for update to authenticated
using (
  published_at is null and (select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true'
)
with check (
  published_at is not null
  and (select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true'
  and exists (
    select 1 from storage.objects
    where bucket_id = 'releva-episodes' and name = episodes.id::text || '.mp4'
  )
);

create or replace function public.publish_releva_episode(episode_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with published as (
    update public.episodes as episode
    set published_at = now()
    where episode.id = episode_id
      and episode.published_at is null
      and exists (
        select 1 from storage.objects
        where bucket_id = 'releva-episodes' and name = episode.id::text || '.mp4'
      )
    returning id
  )
  select exists (select 1 from published)
    or exists (
      select 1 from public.episodes
      where id = episode_id and published_at is not null
        and (select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true'
    );
$$;

revoke all on function public.publish_releva_episode(uuid) from public, anon;
grant execute on function public.publish_releva_episode(uuid) to authenticated;

commit;
