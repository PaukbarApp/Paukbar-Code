-- Paukbar update 2026-12-02 (only if schema.sql was run BEFORE this date; schema.sql already contains all of this).
-- Börse: class of a note (cohort) and several pages in one note (more_paths). Safe to run more than once.

-- Class of a note: Bildungsgang + Jahrgang, e.g. fachabi-wirtschaft-12 (older notes have none).
alter table public.zettel add column if not exists cohort text;
do $$ begin
  alter table public.zettel add constraint zettel_cohort_check check (cohort is null or cohort ~ '^(fachabi|abi)-[a-z]{2,20}-1[0-3]$');
exception when duplicate_object then null; end $$;
-- Several pages = one note: the cover is image_path, the other pages (up to 5) are more_paths.
alter table public.zettel add column if not exists more_paths text[] not null default '{}';
do $$ begin
  alter table public.zettel add constraint zettel_more_paths_check check (cardinality(more_paths) <= 5);
exception when duplicate_object then null; end $$;

create or replace function public.zettel_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p.banned then raise exception 'banned' using errcode = '42501'; end if;
  -- The picture must be the caller's own upload: <own-user-id>/<random-uuid>.jpg
  if new.image_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' or split_part(new.image_path, '/', 1) <> auth.uid()::text
     or exists (select 1 from unnest(coalesce(new.more_paths, '{}')) mp where mp !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' or split_part(mp, '/', 1) <> auth.uid()::text) then
    raise exception 'bad_image_path' using errcode = '42501';
  end if;
  new.owner := auth.uid();
  new.reports := 0;
  new.created_at := now();
  new.status := case when p.approved_count >= 3 then 'visible' else 'pending' end;
  return new;
end $$;

drop function if exists public.admin_pending();
create or replace function public.admin_pending()
returns table (id uuid, title text, subject_id text, image_path text, more_paths text[], status text, owner uuid, reports int, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query select z.id, z.title, z.subject_id, z.image_path, z.more_paths, z.status, z.owner, z.reports, z.created_at
    from public.zettel z where z.status <> 'visible' order by z.created_at desc;
end $$;

-- Returns all picture paths of the deleted note (cover + further pages) so the app removes the files.
drop function if exists public.admin_delete(uuid);
create or replace function public.admin_delete(zettel_id uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare paths text[];
begin
  perform public.require_admin();
  delete from public.zettel z where z.id = admin_delete.zettel_id returning array_prepend(z.image_path, z.more_paths) into paths;
  return paths;
end $$;

grant insert (title, subject_id, image_path, cohort, more_paths) on public.zettel to authenticated;
revoke all on function public.admin_pending(), public.admin_delete(uuid) from public, anon;
grant execute on function public.admin_pending(), public.admin_delete(uuid) to authenticated;
