-- Paukbar database schema for Supabase. Run it in the SQL editor (it can run again safely).
-- Rules: each user only sees their own state; notes ("Zettel") are public once visible;
-- a new user's first 3 notes wait for approval; 3 reports hide a note; banned users cannot post;
-- admins only get aggregate numbers, never single users' progress.


-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  newsletter boolean not null default false,
  newsletter_at timestamptz,
  is_admin boolean not null default false,
  banned boolean not null default false,
  approved_count int not null default 0
);

create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_thumbs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) <= 40),
  data_url text not null check (char_length(data_url) <= 400000),
  primary key (user_id, id)
);

create table if not exists public.zettel (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  subject_id text not null check (char_length(subject_id) between 1 and 40),
  image_path text not null check (char_length(image_path) between 1 and 200),
  status text not null default 'pending' check (status in ('pending', 'visible', 'hidden')),
  reports int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists zettel_status_created on public.zettel (status, created_at desc);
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

create table if not exists public.zettel_reports (
  zettel_id uuid not null references public.zettel(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (zettel_id, reporter)
);

-- ---------- helpers & triggers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.profiles_before_update() returns trigger
language plpgsql as $$
begin
  if new.newsletter and not old.newsletter then new.newsletter_at := now(); end if;
  if not new.newsletter then new.newsletter_at := null; end if;
  return new;
end $$;
drop trigger if exists profiles_before_update on public.profiles;
create trigger profiles_before_update before update on public.profiles
  for each row execute function public.profiles_before_update();

create or replace function public.user_state_touch() returns trigger
language plpgsql as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists user_state_touch on public.user_state;
create trigger user_state_touch before insert or update on public.user_state
  for each row execute function public.user_state_touch();

-- New notes: owner is always the caller; status depends on earlier approvals; banned users are stopped.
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
drop trigger if exists zettel_before_insert on public.zettel;
create trigger zettel_before_insert before insert on public.zettel
  for each row execute function public.zettel_before_insert();

-- Reports: count them; 3 different reporters hide a visible note.
create or replace function public.zettel_report_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from public.zettel_reports where zettel_id = new.zettel_id;
  update public.zettel
     set reports = n,
         status = case when status = 'visible' and n >= 3 then 'hidden' else status end
   where id = new.zettel_id;
  return new;
end $$;
drop trigger if exists zettel_report_after_insert on public.zettel_reports;
create trigger zettel_report_after_insert after insert on public.zettel_reports
  for each row execute function public.zettel_report_after_insert();

create or replace function public.zettel_reports_before_insert() returns trigger
language plpgsql as $$
begin new.reporter := auth.uid(); return new; end $$;
drop trigger if exists zettel_reports_before_insert on public.zettel_reports;
create trigger zettel_reports_before_insert before insert on public.zettel_reports
  for each row execute function public.zettel_reports_before_insert();

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.user_state enable row level security;
alter table public.user_thumbs enable row level security;
alter table public.zettel enable row level security;
alter table public.zettel_reports enable row level security;

drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists user_state_own on public.user_state;
create policy user_state_own on public.user_state for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists user_thumbs_own on public.user_thumbs;
create policy user_thumbs_own on public.user_thumbs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists zettel_read on public.zettel;
create policy zettel_read on public.zettel for select to anon, authenticated
  using (status = 'visible' or owner = auth.uid() or public.is_admin());
drop policy if exists zettel_insert on public.zettel;
create policy zettel_insert on public.zettel for insert to authenticated with check (owner = auth.uid());
drop policy if exists zettel_delete_own on public.zettel;
create policy zettel_delete_own on public.zettel for delete to authenticated using (owner = auth.uid());

drop policy if exists zettel_reports_insert on public.zettel_reports;
create policy zettel_reports_insert on public.zettel_reports for insert to authenticated
  with check (reporter = auth.uid() and exists (select 1 from public.zettel z where z.id = zettel_id and z.status = 'visible'));
drop policy if exists zettel_reports_own on public.zettel_reports;
create policy zettel_reports_own on public.zettel_reports for select to authenticated using (reporter = auth.uid());

-- Column-level grants: users may only switch their newsletter consent, never their admin/ban flags.
revoke all on public.profiles, public.user_state, public.user_thumbs, public.zettel, public.zettel_reports from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (newsletter) on public.profiles to authenticated;
grant select, insert, update on public.user_state to authenticated;
grant select, insert, update, delete on public.user_thumbs to authenticated;
grant select on public.zettel to anon, authenticated;
grant insert (title, subject_id, image_path, cohort, more_paths) on public.zettel to authenticated;
grant delete on public.zettel to authenticated;
grant select, insert (zettel_id) on public.zettel_reports to authenticated;

-- ---------- admin & account functions ----------
create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

-- Aggregates only: no e-mails, no single users. top_topics are mapped to subjects in the app.
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  perform public.require_admin();
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'active7', (select count(*) from public.user_state where updated_at > now() - interval '7 days'),
    'xp_total', (select coalesce(sum(case when jsonb_typeof(state->'xp') = 'number' then (state->>'xp')::numeric else 0 end), 0) from public.user_state),
    'quiz_total', (select count(*) from public.user_state s, jsonb_object_keys(case when jsonb_typeof(s.state->'progress') = 'object' then s.state->'progress' else '{}'::jsonb end) k),
    'top_topics', coalesce((select jsonb_agg(jsonb_build_object('topic_id', k, 'n', n)) from (
        select k, count(*) as n from public.user_state s, jsonb_object_keys(case when jsonb_typeof(s.state->'progress') = 'object' then s.state->'progress' else '{}'::jsonb end) k
        group by k order by n desc limit 30) t), '[]'::jsonb)
  ) into result;
  return result;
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

create or replace function public.admin_set_status(zettel_id uuid, new_status text) returns void
language plpgsql security definer set search_path = public as $$
declare old_status text; note_owner uuid;
begin
  perform public.require_admin();
  if new_status not in ('visible', 'hidden') then raise exception 'bad_status'; end if;
  select z.status, z.owner into old_status, note_owner from public.zettel z where z.id = zettel_id;
  if old_status = 'pending' and new_status = 'visible' then
    update public.profiles set approved_count = approved_count + 1 where id = note_owner;
  end if;
  if new_status = 'visible' then
    delete from public.zettel_reports r where r.zettel_id = admin_set_status.zettel_id;
    update public.zettel set status = new_status, reports = 0 where id = admin_set_status.zettel_id;
  else
    update public.zettel set status = new_status where id = admin_set_status.zettel_id;
  end if;
end $$;

-- Returns the image path so the app can remove the file from storage as well.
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

create or replace function public.admin_ban(target uuid, is_banned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.profiles set banned = is_banned where id = target;
end $$;

create or replace function public.admin_newsletter() returns table (email text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query select u.email::text from auth.users u join public.profiles p on p.id = u.id
    where p.newsletter order by u.email;
end $$;

-- Saves the caller's state only if nobody saved a newer one in between (another device):
-- base = the updated_at this device started from. force = the user chose this device's state.
create or replace function public.put_state(new_state jsonb, base timestamptz, force boolean default false) returns jsonb
language plpgsql set search_path = public as $$
declare cur timestamptz;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select updated_at into cur from public.user_state where user_id = auth.uid() for update;
  if cur is not null and not force and (base is null or cur <> base) then
    return jsonb_build_object('conflict', true, 'updated_at', cur);
  end if;
  insert into public.user_state (user_id, state) values (auth.uid(), new_state)
    on conflict (user_id) do update set state = excluded.state
    returning updated_at into cur;
  return jsonb_build_object('conflict', false, 'updated_at', cur);
end $$;
revoke all on function public.put_state(jsonb, timestamptz, boolean) from public, anon;
grant execute on function public.put_state(jsonb, timestamptz, boolean) to authenticated;

-- Deletes the caller's login and, through "on delete cascade", all their rows.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.admin_stats(), public.admin_pending(), public.admin_set_status(uuid, text),
  public.admin_delete(uuid), public.admin_ban(uuid, boolean), public.admin_newsletter(), public.delete_my_account(),
  public.require_admin() from public, anon;
grant execute on function public.admin_stats(), public.admin_pending(), public.admin_set_status(uuid, text),
  public.admin_delete(uuid), public.admin_ban(uuid, boolean), public.admin_newsletter(), public.delete_my_account(),
  public.require_admin(), public.is_admin() to authenticated;
grant execute on function public.is_admin() to anon;
