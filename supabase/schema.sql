-- Paukbar database schema for Supabase. Run it in the SQL editor (it can run again safely).
-- Rules: each user only sees their own state; admins only get aggregate numbers, never single users' progress.
-- Börse ("Zettel"): ONE central exchange. Approved entries are readable by every signed-in user; old entries
-- from before the update (bucket 'zettel') stay exactly as public as they were. Classes on an entry only sort,
-- filter and (later) notify – they never limit who may read it. New uploads go through svc_begin_upload /
-- svc_finish_upload (Edge Function "materials"); a new user's first 2 approvals are checked by the admin
-- (setting moderation_settings); 3 reports hide an entry for a re-check; banned users cannot upload.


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

-- ---------- Börse phase 1: categories, PDFs, classes (sorting only), stars, saving, trash, moderation ----------
-- bucket: where the files live. 'zettel' = old public bucket (every entry from before), 'materials' = private (all new).
alter table public.zettel add column if not exists category text not null default 'lernzettel';
alter table public.zettel add column if not exists description text;
alter table public.zettel add column if not exists kind text not null default 'images';
alter table public.zettel add column if not exists bucket text not null default 'zettel';
alter table public.zettel add column if not exists cohorts text[] not null default '{}'; -- 0–3 classes, only for sorting/filter/notifications
alter table public.zettel add column if not exists file_path text;   -- '<owner>/<id>.pdf' (bucket materials)
alter table public.zettel add column if not exists thumb_path text;  -- '<owner>/<id>.thumb.jpg'
alter table public.zettel add column if not exists file_name text;
alter table public.zettel add column if not exists file_size int;
alter table public.zettel add column if not exists page_count int;
alter table public.zettel add column if not exists helpful_count int not null default 0;
alter table public.zettel add column if not exists reject_reason text;
alter table public.zettel add column if not exists prev_status text; -- status before the trash (for restoring)
alter table public.zettel add column if not exists deleted_at timestamptz;
alter table public.zettel add column if not exists deleted_by uuid;
alter table public.zettel add column if not exists deleted_by_admin boolean not null default false;
alter table public.zettel add column if not exists updated_at timestamptz not null default now();
alter table public.zettel alter column image_path drop not null; -- a PDF has no picture
alter table public.zettel alter column status set default 'uploading';
alter table public.zettel drop constraint if exists zettel_status_check;
alter table public.zettel add constraint zettel_status_check check (status in ('uploading', 'pending', 'visible', 'rejected', 'hidden', 'deleted'));
alter table public.zettel drop constraint if exists zettel_category_check;
alter table public.zettel add constraint zettel_category_check check (category in ('mitschrift', 'lernzettel'));
alter table public.zettel drop constraint if exists zettel_kind_check;
alter table public.zettel add constraint zettel_kind_check check (kind in ('images', 'pdf'));
alter table public.zettel drop constraint if exists zettel_bucket_check;
alter table public.zettel add constraint zettel_bucket_check check (bucket in ('zettel', 'materials'));
alter table public.zettel drop constraint if exists zettel_cohorts_check;
alter table public.zettel add constraint zettel_cohorts_check check (cardinality(cohorts) <= 3);
alter table public.zettel drop constraint if exists zettel_text_check;
alter table public.zettel add constraint zettel_text_check check (char_length(description) <= 300 and char_length(file_name) <= 120 and char_length(reject_reason) <= 300);
alter table public.zettel drop constraint if exists zettel_numbers_check;
alter table public.zettel add constraint zettel_numbers_check check (file_size between 1 and 10485760 and page_count between 1 and 40 and helpful_count >= 0);
alter table public.zettel drop constraint if exists zettel_files_check;
alter table public.zettel add constraint zettel_files_check check (status = 'uploading' or (kind = 'images' and image_path is not null) or (kind = 'pdf' and file_path is not null));
create unique index if not exists zettel_file_path on public.zettel (file_path);
create index if not exists zettel_cohorts on public.zettel using gin (cohorts);
create index if not exists zettel_browse on public.zettel (subject_id, category, status, created_at desc);
-- Old entries keep their one class as the first of the new list (sorting only, visibility unchanged).
update public.zettel set cohorts = array[cohort] where cohort is not null and cohorts = '{}';

alter table public.zettel_reports add column if not exists reason text;
alter table public.zettel_reports drop constraint if exists zettel_reports_reason_check;
alter table public.zettel_reports add constraint zettel_reports_reason_check check (char_length(reason) <= 200);

create table if not exists public.zettel_votes ( -- "hilfreich" star: one per person
  zettel_id uuid not null references public.zettel(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (zettel_id, user_id)
);
create table if not exists public.zettel_saves ( -- bookmark: one per person, independent of the star
  zettel_id uuid not null references public.zettel(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (zettel_id, user_id)
);
create index if not exists zettel_saves_user on public.zettel_saves (user_id, created_at desc);
create table if not exists public.moderation_settings (
  content_type text primary key check (content_type = 'boerse'),
  mode text not null check (mode in ('aus', 'erste', 'alle')),
  first_n int not null default 2 check (first_n between 1 and 20)
);
insert into public.moderation_settings (content_type, mode, first_n) values ('boerse', 'erste', 2) on conflict (content_type) do nothing;
create table if not exists public.audit_log ( -- insert only; actor null = SQL editor / job
  id bigserial primary key,
  actor uuid,
  action text not null,
  target_type text not null,
  target_id text,
  reason text check (char_length(reason) <= 300),
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table if not exists public.storage_purge_queue ( -- files to delete (no orphans after deleting rows)
  bucket text not null,
  path text not null,
  reason text,
  enqueued_at timestamptz not null default now(),
  attempts int not null default 0,
  last_error text,
  primary key (bucket, path)
);
create table if not exists public.upload_attempts ( -- rate limit for upload starts
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists upload_attempts_user on public.upload_attempts (user_id, at desc);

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

-- New entries are only made by svc_begin_upload (the client insert is gone): they start invisible in the
-- private bucket; the counters start at zero.
create or replace function public.zettel_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := 'uploading';
  new.bucket := 'materials';
  new.reports := 0;
  new.helpful_count := 0;
  new.created_at := now();
  new.updated_at := now();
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
-- Classes of an entry: 0–3 different values of the fixed list; the old single column follows the first one.
create or replace function public.valid_cohorts(c text[]) returns boolean
language sql immutable as $$
  select coalesce(cardinality(c), 0) <= 3
     and not exists (select 1 from unnest(coalesce(c, '{}')) x where x is null or x !~ '^(fachabi|abi)-[a-z]{2,20}-1[0-3]$')
     and coalesce(cardinality(c), 0) = (select count(distinct x) from unnest(coalesce(c, '{}')) x)
$$;
create or replace function public.zettel_before_write() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.cohorts is distinct from old.cohorts then
    if not public.valid_cohorts(new.cohorts) then raise exception 'bad_meta' using errcode = '22023'; end if;
    new.cohort := new.cohorts[1];
  end if;
  return new;
end $$;
drop trigger if exists zettel_before_write on public.zettel;
create trigger zettel_before_write before insert or update on public.zettel
  for each row execute function public.zettel_before_write();

-- Deleting an entry (also through account deletion) queues all its files, so nothing is left behind.
create or replace function public.zettel_after_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.storage_purge_queue (bucket, path, reason)
    select old.bucket, p, 'entry deleted'
      from unnest(array[old.file_path, old.thumb_path, old.image_path] || coalesce(old.more_paths, '{}')) p
     where p is not null
  on conflict (bucket, path) do nothing;
  return old;
end $$;
drop trigger if exists zettel_after_delete on public.zettel;
create trigger zettel_after_delete after delete on public.zettel
  for each row execute function public.zettel_after_delete();

-- The "hilfreich" count follows the votes (also when an account with votes is deleted).
create or replace function public.zettel_votes_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare zid uuid := coalesce(new.zettel_id, old.zettel_id);
begin
  update public.zettel set helpful_count = (select count(*) from public.zettel_votes v where v.zettel_id = zid) where id = zid;
  return null;
end $$;
drop trigger if exists zettel_votes_count on public.zettel_votes;
create trigger zettel_votes_count after insert or delete on public.zettel_votes
  for each row execute function public.zettel_votes_count();

-- Admin and ban flags change only through admin functions (they set paukbar.admin_action) or without a
-- signed-in user (SQL editor, server). Every change of is_admin is logged.
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if (new.is_admin or new.banned) and auth.uid() is not null then raise exception 'forbidden' using errcode = '42501'; end if;
    return new;
  end if;
  if (new.is_admin is distinct from old.is_admin or new.banned is distinct from old.banned)
     and auth.uid() is not null
     and not (coalesce(current_setting('paukbar.admin_action', true), '') = '1' and public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if new.is_admin is distinct from old.is_admin then
    insert into public.audit_log (actor, action, target_type, target_id, meta)
      values (auth.uid(), 'set_admin', 'profile', new.id::text, jsonb_build_object('is_admin', new.is_admin));
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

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
alter table public.zettel_votes enable row level security;
alter table public.zettel_saves enable row level security;
alter table public.moderation_settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.storage_purge_queue enable row level security;
alter table public.upload_attempts enable row level security;

drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists user_state_own on public.user_state;
create policy user_state_own on public.user_state for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists user_thumbs_own on public.user_thumbs;
create policy user_thumbs_own on public.user_thumbs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Who may read an entry: one rule for the table, the file policy and every list. No class condition, ever.
-- Old entries (bucket 'zettel') stay readable without login exactly like before the update.
create or replace function public.can_read_zettel(z_owner uuid, z_status text, z_bucket text) returns boolean
language sql stable set search_path = public as $$
  select public.is_admin()
      or (z_owner = auth.uid() and z_status <> 'uploading')
      or (z_status = 'visible' and (auth.uid() is not null or z_bucket = 'zettel'))
$$;
drop policy if exists zettel_read on public.zettel;
create policy zettel_read on public.zettel for select to anon, authenticated
  using (public.can_read_zettel(owner, status, bucket));
-- Writing only through the functions below (older app versions get "permission denied" until they reload).
drop policy if exists zettel_insert on public.zettel;
drop policy if exists zettel_delete_own on public.zettel;

drop policy if exists zettel_reports_insert on public.zettel_reports;
create policy zettel_reports_insert on public.zettel_reports for insert to authenticated
  with check (reporter = auth.uid() and exists (select 1 from public.zettel z where z.id = zettel_id and z.status = 'visible'));
drop policy if exists zettel_reports_own on public.zettel_reports;
create policy zettel_reports_own on public.zettel_reports for select to authenticated using (reporter = auth.uid());

-- Column-level grants: users may only switch their newsletter consent, never their admin/ban flags.
revoke all on public.profiles, public.user_state, public.user_thumbs, public.zettel, public.zettel_reports from anon, authenticated;
revoke all on public.zettel_votes, public.zettel_saves, public.moderation_settings, public.audit_log, public.storage_purge_queue, public.upload_attempts from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (newsletter) on public.profiles to authenticated;
grant select, insert, update on public.user_state to authenticated;
grant select, insert, update, delete on public.user_thumbs to authenticated;
grant select on public.zettel to anon, authenticated;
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
    from public.zettel z where z.status in ('pending', 'hidden') order by z.created_at desc;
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
  perform set_config('paukbar.admin_action', '1', true);
  update public.profiles set banned = is_banned where id = target;
  perform set_config('paukbar.admin_action', '', true);
  insert into public.audit_log (actor, action, target_type, target_id) values (auth.uid(), case when is_banned then 'ban' else 'unban' end, 'profile', target::text);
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

-- ---------- Börse functions (phase 1) ----------
-- One entry as the app sees it. Paths are not secret: the file policies decide who may open them.
create or replace function public.zettel_json(z public.zettel) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', z.id, 'title', z.title, 'description', z.description, 'subject_id', z.subject_id, 'category', z.category, 'kind', z.kind,
    'cohorts', to_jsonb(z.cohorts), 'status', z.status, 'mine', coalesce(z.owner = auth.uid(), false), 'created_at', z.created_at,
    'helpful', z.helpful_count,
    'i_voted', exists (select 1 from public.zettel_votes v where v.zettel_id = z.id and v.user_id = auth.uid()),
    'i_saved', exists (select 1 from public.zettel_saves s where s.zettel_id = z.id and s.user_id = auth.uid()),
    'page_count', coalesce(z.page_count, case when z.kind = 'images' then 1 + coalesce(cardinality(z.more_paths), 0) end),
    'file_name', z.file_name, 'file_size', z.file_size, 'bucket', z.bucket,
    'image_path', z.image_path, 'more_paths', to_jsonb(coalesce(z.more_paths, '{}')), 'thumb_path', z.thumb_path, 'file_path', z.file_path,
    'reject_reason', case when z.owner = auth.uid() or public.is_admin() then z.reject_reason end,
    'deleted_by_admin', z.deleted_by_admin)
$$;

create or replace function public.zettel_meta_ok(p_title text, p_description text, p_subject text, p_category text, p_cohorts text[]) returns boolean
language sql immutable as $$
  select char_length(trim(coalesce(p_title, ''))) between 1 and 80
     and char_length(coalesce(p_description, '')) <= 300
     and char_length(coalesce(p_subject, '')) between 1 and 40
     and coalesce(p_category, '') in ('mitschrift', 'lernzettel')
     and public.valid_cohorts(coalesce(p_cohorts, '{}'))
$$;

-- Status of a finished upload, from the moderation setting ("erste" = until first_n approvals).
create or replace function public.zettel_start_status(p_owner uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select case s.mode when 'aus' then 'visible' when 'alle' then 'pending'
      else case when coalesce((select approved_count from public.profiles where id = p_owner), 0) >= s.first_n then 'visible' else 'pending' end end
    from public.moderation_settings s where s.content_type = 'boerse'), 'pending')
$$;

create or replace function public.audit(p_action text, p_type text, p_id text, p_reason text default null, p_meta jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into public.audit_log (actor, action, target_type, target_id, reason, meta) values (auth.uid(), p_action, p_type, p_id, p_reason, coalesce(p_meta, '{}'))
$$;

create or replace function public.need_user() returns uuid
language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- The Börse list: approved entries only, filter by subject, category and class (entries without a class
-- fit every class filter). 31 rows = one page of 30 plus "there is more".
create or replace function public.list_boerse(p_subject text default null, p_category text default null, p_cohort text default null, p_sort text default 'new', p_offset int default 0)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select public.zettel_json(z) from public.zettel z
   where z.status = 'visible' and public.can_read_zettel(z.owner, z.status, z.bucket)
     and (p_subject is null or z.subject_id = p_subject)
     and (p_category is null or z.category = p_category)
     and (p_cohort is null or cardinality(z.cohorts) = 0 or p_cohort = any(z.cohorts))
   order by case when p_sort = 'helpful' then z.helpful_count end desc nulls last, z.created_at desc, z.id
   limit 31 offset greatest(coalesce(p_offset, 0), 0)
$$;

create or replace function public.my_zettel() returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.zettel_json(z) from public.zettel z
   where z.owner = public.need_user() and z.status <> 'uploading' order by z.created_at desc
$$;

-- Saved entries; one that is gone (trash, rejected, re-check) shows as "nicht mehr verfügbar" without files.
create or replace function public.my_saved_zettel() returns setof jsonb
language sql stable security definer set search_path = public as $$
  select case when z.status = 'visible' and public.can_read_zettel(z.owner, z.status, z.bucket)
      then public.zettel_json(z) || jsonb_build_object('available', true)
      else jsonb_build_object('id', z.id, 'title', z.title, 'subject_id', z.subject_id, 'category', z.category, 'kind', z.kind,
        'cohorts', to_jsonb(z.cohorts), 'available', false, 'i_saved', true, 'mine', z.owner = auth.uid(), 'bucket', z.bucket,
        'thumb_path', null, 'image_path', null, 'file_path', null, 'more_paths', '[]'::jsonb) end
    from public.zettel_saves s join public.zettel z on z.id = s.zettel_id
   where s.user_id = public.need_user() order by s.created_at desc
$$;

create or replace function public.toggle_helpful(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.need_user(); z public.zettel; turned_on boolean;
begin
  select * into z from public.zettel where id = p_id;
  if z.owner = me then raise exception 'forbidden' using errcode = '42501'; end if; -- never the own entry
  if z.id is null or z.status <> 'visible' or not public.can_read_zettel(z.owner, z.status, z.bucket) then raise exception 'not_found'; end if;
  delete from public.zettel_votes where zettel_id = p_id and user_id = me;
  turned_on := not found;
  if turned_on then insert into public.zettel_votes (zettel_id, user_id) values (p_id, me); end if;
  return jsonb_build_object('on', turned_on, 'count', (select helpful_count from public.zettel where id = p_id));
end $$;

create or replace function public.toggle_saved(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.need_user(); z public.zettel;
begin
  delete from public.zettel_saves where zettel_id = p_id and user_id = me;
  if found then return jsonb_build_object('on', false); end if;
  select * into z from public.zettel where id = p_id;
  if z.id is null or z.status <> 'visible' or not public.can_read_zettel(z.owner, z.status, z.bucket) then raise exception 'not_found'; end if;
  insert into public.zettel_saves (zettel_id, user_id) values (p_id, me);
  return jsonb_build_object('on', true);
end $$;

create or replace function public.report_zettel(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.need_user(); z public.zettel;
begin
  select * into z from public.zettel where id = p_id;
  if z.owner = me then raise exception 'forbidden' using errcode = '42501'; end if; -- never the own entry
  if z.id is null or z.status <> 'visible' or not public.can_read_zettel(z.owner, z.status, z.bucket) then raise exception 'not_found'; end if;
  insert into public.zettel_reports (zettel_id, reporter, reason) values (p_id, me, left(nullif(trim(coalesce(p_reason, '')), ''), 200))
    on conflict (zettel_id, reporter) do nothing;
end $$;

create or replace function public.update_zettel_meta(p_id uuid, p_title text, p_description text, p_subject text, p_category text, p_cohorts text[]) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.need_user(); z public.zettel;
begin
  select * into z from public.zettel where id = p_id;
  if z.id is null or z.status in ('uploading', 'deleted') then raise exception 'not_found'; end if;
  if z.owner <> me then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.zettel_meta_ok(p_title, p_description, p_subject, p_category, p_cohorts) then raise exception 'bad_meta' using errcode = '22023'; end if;
  update public.zettel set title = trim(p_title), description = nullif(trim(coalesce(p_description, '')), ''), subject_id = p_subject,
    category = p_category, cohorts = coalesce(p_cohorts, '{}'), updated_at = now() where id = p_id;
end $$;

-- Owner deletes: new entries go to the trash (restorable); old public entries are deleted for good, like
-- before (paths come back so the app removes the public files right away; the queue does it otherwise).
create or replace function public.delete_zettel(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.need_user(); z public.zettel;
begin
  select * into z from public.zettel where id = p_id;
  if z.id is null or z.status = 'uploading' then raise exception 'not_found'; end if;
  if z.owner <> me then raise exception 'forbidden' using errcode = '42501'; end if;
  if z.bucket = 'zettel' then
    delete from public.zettel where id = p_id;
    return jsonb_build_object('final', true, 'paths', to_jsonb(array_remove(array_prepend(z.image_path, coalesce(z.more_paths, '{}')), null)));
  end if;
  if z.status <> 'deleted' then
    update public.zettel set prev_status = status, status = 'deleted', deleted_at = now(), deleted_by = me, deleted_by_admin = false, updated_at = now() where id = p_id;
  end if;
  return jsonb_build_object('final', false, 'paths', '[]'::jsonb);
end $$;

create or replace function public.zettel_restore(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.zettel set status = case when prev_status = 'visible' then 'visible' else 'pending' end,
    prev_status = null, deleted_at = null, deleted_by = null, deleted_by_admin = false, updated_at = now() where id = p_id
$$;

create or replace function public.restore_zettel(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.need_user(); z public.zettel;
begin
  select * into z from public.zettel where id = p_id;
  if z.id is null or z.status <> 'deleted' then raise exception 'not_found'; end if;
  if z.owner <> me or z.deleted_by_admin then raise exception 'forbidden' using errcode = '42501'; end if;
  perform public.zettel_restore(p_id);
end $$;

-- ---------- Börse moderation (admin) ----------
create or replace function public.admin_queue(p_tab text) returns setof jsonb
language plpgsql stable security definer set search_path = public as $$
declare st text := case p_tab when 'pending' then 'pending' when 'recheck' then 'hidden' when 'rejected' then 'rejected' when 'trash' then 'deleted' end;
begin
  perform public.require_admin();
  if st is null then raise exception 'bad_meta' using errcode = '22023'; end if;
  return query select public.zettel_json(z) || jsonb_build_object(
      'owner', z.owner,
      'owner_name', coalesce(nullif(trim((select u.state->'profile'->>'name' from public.user_state u where u.user_id = z.owner)), ''), 'Ohne Namen'),
      'reports', (select count(*) from public.zettel_reports r where r.zettel_id = z.id),
      'report_reasons', coalesce((select to_jsonb(array_agg(r.reason order by r.created_at)) from public.zettel_reports r where r.zettel_id = z.id and r.reason is not null), '[]'::jsonb))
    from public.zettel z where z.status = st order by z.created_at;
end $$;

create or replace function public.admin_moderate(p_id uuid, p_action text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare z public.zettel; why text := left(nullif(trim(coalesce(p_reason, '')), ''), 300);
begin
  perform public.require_admin();
  if p_action in ('reject', 'remove') and why is null then raise exception 'reason_required' using errcode = '22023'; end if;
  select * into z from public.zettel where id = p_id;
  if z.id is null or z.status = 'uploading' then raise exception 'not_found'; end if;
  if p_action = 'approve' then
    if z.status = 'pending' then update public.profiles set approved_count = approved_count + 1 where id = z.owner; end if;
    delete from public.zettel_reports where zettel_id = p_id;
    update public.zettel set status = 'visible', reports = 0, reject_reason = null, updated_at = now() where id = p_id;
  elsif p_action = 'reject' then
    update public.zettel set status = 'rejected', reject_reason = why, updated_at = now() where id = p_id;
  elsif p_action = 'recheck' then
    update public.zettel set status = 'hidden', updated_at = now() where id = p_id;
  elsif p_action = 'remove' then
    if z.bucket = 'zettel' then delete from public.zettel where id = p_id; -- old public files: gone for good
    elsif z.status <> 'deleted' then
      update public.zettel set prev_status = status, status = 'deleted', deleted_at = now(), deleted_by = auth.uid(), deleted_by_admin = true, updated_at = now() where id = p_id;
    end if;
  elsif p_action = 'restore' then
    if z.status <> 'deleted' then raise exception 'not_found'; end if;
    perform public.zettel_restore(p_id);
  elsif p_action = 'purge' then
    delete from public.zettel where id = p_id;
  else
    raise exception 'bad_meta' using errcode = '22023';
  end if;
  perform public.audit(p_action, 'zettel', p_id::text, why);
end $$;

create or replace function public.admin_set_cohorts(p_id uuid, p_cohorts text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if not public.valid_cohorts(coalesce(p_cohorts, '{}')) then raise exception 'bad_meta' using errcode = '22023'; end if;
  update public.zettel set cohorts = coalesce(p_cohorts, '{}'), updated_at = now() where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform public.audit('set_cohorts', 'zettel', p_id::text, null, jsonb_build_object('cohorts', to_jsonb(coalesce(p_cohorts, '{}'))));
end $$;

create or replace function public.admin_get_moderation() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (select jsonb_build_object('mode', mode, 'first_n', first_n) from public.moderation_settings where content_type = 'boerse');
end $$;

create or replace function public.admin_set_moderation(p_mode text, p_first_n int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if p_mode not in ('aus', 'erste', 'alle') or p_first_n is null or p_first_n not between 1 and 20 then raise exception 'bad_meta' using errcode = '22023'; end if;
  insert into public.moderation_settings (content_type, mode, first_n) values ('boerse', p_mode, p_first_n)
    on conflict (content_type) do update set mode = excluded.mode, first_n = excluded.first_n;
  perform public.audit('set_moderation', 'settings', 'boerse', null, jsonb_build_object('mode', p_mode, 'first_n', p_first_n));
end $$;

create or replace function public.admin_open_count() returns int
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (select count(*)::int from public.zettel where status in ('pending', 'hidden'));
end $$;

create or replace function public.admin_storage_usage() returns jsonb
language plpgsql stable security definer set search_path = public, storage as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'total_bytes', (select coalesce(sum(case when (o.metadata->>'size') ~ '^\d+$' then (o.metadata->>'size')::bigint else 0 end), 0) from storage.objects o where o.bucket_id in ('zettel', 'materials')),
    'trash_bytes', (select coalesce(sum(file_size), 0) from public.zettel where status = 'deleted'));
end $$;

create or replace function public.admin_empty_trash() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.require_admin();
  delete from public.zettel where status = 'deleted';
  get diagnostics n = row_count;
  perform public.audit('empty_trash', 'zettel', null, null, jsonb_build_object('count', n));
  return n;
end $$;

-- ---------- Börse server functions (only the Edge Function "materials", role service_role) ----------
-- Start of an upload for a user the function has checked: ban, rate limit (20 per 10 minutes), metadata.
create or replace function public.svc_begin_upload(p_user uuid, p_meta jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles; v_kind text := p_meta->>'kind'; v_pages int; v_size int; v_cohorts text[]; v_id uuid;
begin
  select * into p from public.profiles where id = p_user;
  if p.id is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p.banned then raise exception 'banned' using errcode = '42501'; end if;
  if (select count(*) from public.upload_attempts where user_id = p_user and at > now() - interval '10 minutes') >= 20 then
    raise exception 'rate_limited' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_meta->'cohorts', '[]')) <> 'array' or coalesce(p_meta->>'pages', '') !~ '^\d{1,3}$'
     or coalesce(p_meta->>'file_size', '0') !~ '^\d{1,9}$' then raise exception 'bad_meta' using errcode = '22023'; end if;
  select coalesce(array_agg(x), '{}') into v_cohorts from jsonb_array_elements_text(coalesce(p_meta->'cohorts', '[]')) x;
  v_pages := (p_meta->>'pages')::int;
  v_size := nullif((coalesce(p_meta->>'file_size', '0'))::int, 0);
  if not public.zettel_meta_ok(p_meta->>'title', p_meta->>'description', p_meta->>'subject_id', p_meta->>'category', v_cohorts)
     or coalesce(v_kind, '') not in ('images', 'pdf')
     or v_pages < 1 or v_pages > (case v_kind when 'images' then 6 else 40 end)
     or (v_kind = 'pdf' and (v_size is null or v_size > 10485760))
     or char_length(coalesce(p_meta->>'file_name', '')) > 120 then
    raise exception 'bad_meta' using errcode = '22023';
  end if;
  insert into public.upload_attempts (user_id) values (p_user);
  insert into public.zettel (owner, title, description, subject_id, category, kind, cohorts, page_count, file_name, file_size)
    values (p_user, trim(p_meta->>'title'), nullif(trim(coalesce(p_meta->>'description', '')), ''), p_meta->>'subject_id', p_meta->>'category',
            v_kind, v_cohorts, v_pages, nullif(p_meta->>'file_name', ''), v_size)
    returning id into v_id;
  return jsonb_build_object('id', v_id, 'kind', v_kind, 'pages', v_pages);
end $$;

create or replace function public.svc_upload_row(p_user uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare z public.zettel;
begin
  select * into z from public.zettel where id = p_id and owner = p_user and status = 'uploading';
  if z.id is null then raise exception 'not_found'; end if;
  return jsonb_build_object('id', z.id, 'kind', z.kind, 'page_count', z.page_count, 'file_name', z.file_name);
end $$;

-- The function checked and moved the files: store the paths (they must be the owner's final paths)
-- and set the status from the moderation setting.
create or replace function public.svc_finish_upload(p_user uuid, p_id uuid, p_files jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare z public.zettel; base text := p_user::text || '/' || p_id::text; more text[]; n int; st text;
  v_pages int; v_size int;
begin
  select * into z from public.zettel where id = p_id and status = 'uploading' for update;
  if z.id is null or z.owner <> p_user then raise exception 'not_found'; end if;
  if coalesce(p_files->>'page_count', '') !~ '^\d{1,3}$' or coalesce(p_files->>'file_size', '') !~ '^\d{1,9}$'
     or jsonb_typeof(coalesce(p_files->'more_paths', '[]')) <> 'array' then raise exception 'bad_paths' using errcode = '22023'; end if;
  v_pages := (p_files->>'page_count')::int; v_size := (p_files->>'file_size')::int;
  select coalesce(array_agg(x), '{}') into more from jsonb_array_elements_text(coalesce(p_files->'more_paths', '[]')) x;
  if p_files->>'thumb_path' is distinct from base || '.thumb.jpg' then raise exception 'bad_paths' using errcode = '22023'; end if;
  if z.kind = 'pdf' then
    if p_files->>'file_path' is distinct from base || '.pdf' or p_files ? 'image_path' or cardinality(more) > 0
       or v_pages not between 1 and 40 or v_size not between 1 and 10485760 then raise exception 'bad_paths' using errcode = '22023'; end if;
  else
    n := 1 + cardinality(more);
    if p_files->>'image_path' is distinct from base || '-p1.jpg' or p_files ? 'file_path' or n > 6 or v_pages <> n or v_size < 1
       or more is distinct from (select coalesce(array_agg(base || '-p' || i || '.jpg' order by i), '{}') from generate_series(2, n) i) then
      raise exception 'bad_paths' using errcode = '22023';
    end if;
  end if;
  st := public.zettel_start_status(p_user);
  update public.zettel set file_path = p_files->>'file_path', image_path = p_files->>'image_path', more_paths = more,
    thumb_path = p_files->>'thumb_path', page_count = v_pages, file_size = v_size,
    file_name = coalesce(left(nullif(p_files->>'file_name', ''), 120), z.file_name), status = st, updated_at = now()
    where id = p_id;
  return jsonb_build_object('status', st);
end $$;

create or replace function public.svc_fail_upload(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.zettel where id = p_id and status = 'uploading'
$$;

create or replace function public.svc_is_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = p_user), false)
$$;

-- Clean-up: unfinished uploads older than 24 h; quarantine files and files no entry uses (private bucket,
-- older than 24 h). Returns what the function should delete now (the old public bucket is never scanned).
create or replace function public.svc_purge_collect() returns setof jsonb
language plpgsql security definer set search_path = public, storage as $$
begin
  delete from public.zettel where status = 'uploading' and created_at < now() - interval '24 hours';
  insert into public.storage_purge_queue (bucket, path, reason)
    select 'materials', o.name, case when o.name like 'q/%' then 'quarantine' else 'orphan' end
      from storage.objects o
     where o.bucket_id = 'materials' and o.created_at < now() - interval '24 hours'
       and (o.name like 'q/%' or not exists (select 1 from public.zettel z where z.bucket = 'materials'
             and (o.name = z.file_path or o.name = z.thumb_path or o.name = z.image_path or o.name = any(z.more_paths))))
  on conflict (bucket, path) do nothing;
  delete from public.upload_attempts where at < now() - interval '1 day';
  return query select jsonb_build_object('bucket', q.bucket, 'path', q.path) from public.storage_purge_queue q
    where q.attempts < 5 order by q.enqueued_at limit 500;
end $$;

create or replace function public.svc_purge_done(p_items jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.storage_purge_queue q using jsonb_to_recordset(p_items) as i(bucket text, path text, ok boolean, error text)
   where q.bucket = i.bucket and q.path = i.path and coalesce(i.ok, false);
  update public.storage_purge_queue q set attempts = q.attempts + 1, last_error = left(i.error, 300)
    from jsonb_to_recordset(p_items) as i(bucket text, path text, ok boolean, error text)
   where q.bucket = i.bucket and q.path = i.path and not coalesce(i.ok, false);
end $$;

-- Functions are callable by everyone unless revoked: helpers stay internal, svc_* only for the server.
revoke all on function public.zettel_json(public.zettel), public.zettel_start_status(uuid), public.audit(text, text, text, text, jsonb),
  public.zettel_restore(uuid), public.svc_begin_upload(uuid, jsonb), public.svc_upload_row(uuid, uuid), public.svc_finish_upload(uuid, uuid, jsonb),
  public.svc_fail_upload(uuid), public.svc_is_admin(uuid), public.svc_purge_collect(), public.svc_purge_done(jsonb) from public, anon, authenticated;
grant execute on function public.svc_begin_upload(uuid, jsonb), public.svc_upload_row(uuid, uuid), public.svc_finish_upload(uuid, uuid, jsonb),
  public.svc_fail_upload(uuid), public.svc_is_admin(uuid), public.svc_purge_collect(), public.svc_purge_done(jsonb) to service_role;
revoke all on function public.my_zettel(), public.my_saved_zettel(), public.toggle_helpful(uuid), public.toggle_saved(uuid),
  public.report_zettel(uuid, text), public.update_zettel_meta(uuid, text, text, text, text, text[]), public.delete_zettel(uuid), public.restore_zettel(uuid),
  public.admin_queue(text), public.admin_moderate(uuid, text, text), public.admin_set_cohorts(uuid, text[]), public.admin_get_moderation(),
  public.admin_set_moderation(text, int), public.admin_open_count(), public.admin_storage_usage(), public.admin_empty_trash() from public, anon;
grant execute on function public.my_zettel(), public.my_saved_zettel(), public.toggle_helpful(uuid), public.toggle_saved(uuid),
  public.report_zettel(uuid, text), public.update_zettel_meta(uuid, text, text, text, text, text[]), public.delete_zettel(uuid), public.restore_zettel(uuid),
  public.admin_queue(text), public.admin_moderate(uuid, text, text), public.admin_set_cohorts(uuid, text[]), public.admin_get_moderation(),
  public.admin_set_moderation(text, int), public.admin_open_count(), public.admin_storage_usage(), public.admin_empty_trash() to authenticated;
grant execute on function public.list_boerse(text, text, text, text, int), public.can_read_zettel(uuid, text, text), public.valid_cohorts(text[]),
  public.zettel_meta_ok(text, text, text, text, text[]), public.need_user() to anon, authenticated;

revoke all on function public.admin_stats(), public.admin_pending(), public.admin_set_status(uuid, text),
  public.admin_delete(uuid), public.admin_ban(uuid, boolean), public.admin_newsletter(), public.delete_my_account(),
  public.require_admin() from public, anon;
grant execute on function public.admin_stats(), public.admin_pending(), public.admin_set_status(uuid, text),
  public.admin_delete(uuid), public.admin_ban(uuid, boolean), public.admin_newsletter(), public.delete_my_account(),
  public.require_admin(), public.is_admin() to authenticated;
grant execute on function public.is_admin() to anon;
