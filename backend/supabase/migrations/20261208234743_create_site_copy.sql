begin;

create table public.site_copy (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{0,63}$'),
  value text not null check (char_length(value) between 1 and 800 and btrim(value) <> '')
);

alter table public.site_copy enable row level security;
revoke all on table public.site_copy from public, anon, authenticated;
grant select on table public.site_copy to anon, authenticated;
grant insert, update on table public.site_copy to authenticated;

create policy "Visitors read published site copy"
on public.site_copy for select to anon, authenticated
using (true);

create policy "Releva admins add site copy"
on public.site_copy for insert to authenticated
with check ((select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true');

create policy "Releva admins edit site copy"
on public.site_copy for update to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true')
with check ((select auth.jwt() -> 'app_metadata' ->> 'releva_admin') = 'true');

notify pgrst, 'reload schema';
commit;
