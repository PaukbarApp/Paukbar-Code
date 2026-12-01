-- Paukbar: classes on the server (run after schema.sql; can run again safely).
-- One class per person, joined with a code like FOW12-7KQ4M (5 random characters; wrong codes are rate-limited). Members see each other's
-- display name (from the app profile) and this week's XP only; shared dates are visible to
-- members, changed only by their author. The last member leaving removes the class.

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{1,6}-[A-Z0-9]{5}$'),
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

create table if not exists public.class_entries (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  author uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ref text not null check (char_length(ref) between 1 and 60),
  kind text not null check (kind in ('exam', 'homework', 'event')),
  subject_id text check (char_length(subject_id) <= 40),
  subject_name text check (char_length(subject_name) <= 60),
  subject_color text check (subject_color ~ '^#[0-9A-Fa-f]{6}$'),
  title text not null check (char_length(title) between 1 and 120),
  date date not null,
  time text check (char_length(time) <= 10),
  topic_ids text[] not null default '{}',
  updated_at timestamptz not null default now(),
  unique (class_id, author, ref)
);

create or replace function public.my_class_id() returns uuid
language sql stable security definer set search_path = public as $$
  select class_id from public.class_members where user_id = auth.uid()
$$;

create or replace function public.class_entries_touch() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists class_entries_touch on public.class_entries;
create trigger class_entries_touch before insert or update on public.class_entries
  for each row execute function public.class_entries_touch();

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.class_entries enable row level security;

drop policy if exists classes_own on public.classes;
create policy classes_own on public.classes for select to authenticated using (id = public.my_class_id());
drop policy if exists class_members_own on public.class_members;
create policy class_members_own on public.class_members for select to authenticated using (class_id = public.my_class_id());

drop policy if exists class_entries_read on public.class_entries;
create policy class_entries_read on public.class_entries for select to authenticated using (class_id = public.my_class_id());
drop policy if exists class_entries_insert on public.class_entries;
create policy class_entries_insert on public.class_entries for insert to authenticated
  with check (author = auth.uid() and class_id = public.my_class_id());
drop policy if exists class_entries_update on public.class_entries;
create policy class_entries_update on public.class_entries for update to authenticated
  using (author = auth.uid()) with check (author = auth.uid() and class_id = public.my_class_id());
drop policy if exists class_entries_delete on public.class_entries;
create policy class_entries_delete on public.class_entries for delete to authenticated using (author = auth.uid());

-- Failed join attempts (rate limit against guessing codes); only the functions touch it.
create table if not exists public.class_join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.class_join_attempts enable row level security;

-- Clients only use the functions below and class_entries; classes and members are not readable directly
-- (so nobody sees other members' ids).
revoke all on public.classes, public.class_members, public.class_entries, public.class_join_attempts from anon, authenticated;
grant select, insert, update, delete on public.class_entries to authenticated;

create or replace function public.class_json(cid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'code', code, 'name', name) from public.classes where id = cid
$$;

-- New class with a code made from its name (letters/digits, max 5) + 5 random characters.
create or replace function public.create_class(class_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  prefix text;
  new_code text;
  cid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if exists (select 1 from public.class_members where user_id = auth.uid()) then raise exception 'already_in_class'; end if;
  prefix := left(upper(regexp_replace(coalesce(class_name, ''), '[^A-Za-z0-9]', '', 'g')), 5);
  if prefix = '' then prefix := 'KLASSE'; end if;
  for attempt in 1..30 loop
    new_code := prefix || '-' ||
      substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1) ||
      substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1) ||
      substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1) ||
      substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1) ||
      substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    insert into public.classes (code, name, created_by) values (new_code, left(trim(class_name), 40), auth.uid())
      on conflict (code) do nothing returning id into cid;
    exit when cid is not null;
  end loop;
  if cid is null then raise exception 'no_code'; end if;
  insert into public.class_members (class_id, user_id) values (cid, auth.uid());
  return public.class_json(cid);
end $$;

-- Join with a code; dash, spaces and case don't matter. A wrong code returns null (no error, so the
-- failed attempt is recorded); 10 wrong codes in 10 minutes block further tries. Someone already in a
-- class learns nothing about other codes: any code but their own gives already_in_class.
create or replace function public.join_class(class_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n text; wanted text; cid uuid; mine uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  n := regexp_replace(upper(coalesce(class_code, '')), '[^A-Z0-9]', '', 'g');
  wanted := case when length(n) >= 6 then left(n, length(n) - 5) || '-' || right(n, 5) else '' end;
  select class_id into mine from public.class_members where user_id = auth.uid();
  if mine is not null then
    if exists (select 1 from public.classes where id = mine and code = wanted) then return public.class_json(mine); end if;
    raise exception 'already_in_class';
  end if;
  if (select count(*) from public.class_join_attempts where user_id = auth.uid() and at > now() - interval '10 minutes') >= 10 then
    raise exception 'too_many_attempts';
  end if;
  select id into cid from public.classes where code = wanted;
  if cid is null then
    delete from public.class_join_attempts where user_id = auth.uid() and at < now() - interval '1 day';
    insert into public.class_join_attempts (user_id) values (auth.uid());
    return null;
  end if;
  insert into public.class_members (class_id, user_id) values (cid, auth.uid());
  return public.class_json(cid);
end $$;

-- Leaving removes my shared dates; the last member leaving removes the whole class.
create or replace function public.leave_class() returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  delete from public.class_members where user_id = auth.uid() returning class_id into cid;
  if cid is null then return; end if;
  delete from public.class_entries where class_id = cid and author = auth.uid();
  if not exists (select 1 from public.class_members where class_id = cid) then
    delete from public.classes where id = cid;
  end if;
end $$;

-- My class with its members: display name and XP from Monday to today (Europe/Berlin) only.
create or replace function public.class_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cid uuid := public.my_class_id(); members jsonb;
begin
  if cid is null then return null; end if;
  select coalesce(jsonb_agg(x order by (x->>'week_xp')::numeric desc, x->>'name'), '[]'::jsonb) into members from (
    select jsonb_build_object(
      'name', coalesce(nullif(trim(s.state->'profile'->>'name'), ''), 'Ohne Namen'),
      'week_xp', w.xp,
      'me', m.user_id = auth.uid()) as x
    from public.class_members m
    left join public.user_state s on s.user_id = m.user_id
    cross join lateral (
      select coalesce(sum(case when jsonb_typeof(s.state->'log'->to_char(d, 'YYYY-MM-DD')->'xp') = 'number'
                               then (s.state->'log'->to_char(d, 'YYYY-MM-DD')->>'xp')::numeric else 0 end), 0) as xp
      from generate_series(date_trunc('week', now() at time zone 'Europe/Berlin'), (now() at time zone 'Europe/Berlin')::date, interval '1 day') d
    ) w
    where m.class_id = cid
  ) t;
  return jsonb_build_object('class', public.class_json(cid), 'members', members);
end $$;

revoke all on function public.create_class(text), public.join_class(text), public.leave_class(), public.class_overview(), public.class_json(uuid), public.my_class_id() from public, anon;
revoke all on function public.class_json(uuid) from authenticated;
grant execute on function public.create_class(text), public.join_class(text), public.leave_class(), public.class_overview(), public.my_class_id() to authenticated;
