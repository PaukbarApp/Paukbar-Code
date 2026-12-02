-- Paukbar: classes and live quiz duels on the server (run after schema.sql; can run again safely).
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

-- Leaving removes my shared dates and ends my open duels; the last member leaving removes the whole class.
create or replace function public.leave_class() returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  delete from public.class_members where user_id = auth.uid() returning class_id into cid;
  if cid is null then return; end if;
  update public.duels set status = 'cancelled', ended_at = now(), ended_reason = 'left'
    where status in ('lobby', 'running') and auth.uid() in (host, guest);
  delete from public.class_entries where class_id = cid and author = auth.uid();
  if not exists (select 1 from public.class_members where class_id = cid) then
    delete from public.classes where id = cid;
  end if;
end $$;

-- Live quiz duels, only inside one class. Clients never touch these tables, only the functions below.
create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  host uuid not null references auth.users(id) on delete cascade,
  guest uuid references auth.users(id) on delete set null,
  status text not null default 'lobby' check (status in ('lobby', 'running', 'done', 'cancelled')),
  settings jsonb not null default '{}'::jsonb,
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 15),
  cur_idx int not null default -1,
  winner uuid,
  ended_reason text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz
);
create index if not exists duels_class_status on public.duels (class_id, status);
create table if not exists public.duel_answers (
  duel_id uuid not null references public.duels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  idx int not null check (idx between 0 and 14),
  correct boolean not null,
  ms int not null,
  points int not null,
  at timestamptz not null default now(),
  primary key (duel_id, user_id, idx)
);
alter table public.duels enable row level security;
alter table public.duel_answers enable row level security;
revoke all on public.duels, public.duel_answers from anon, authenticated;

-- Display name from the synced app profile.
create or replace function public.member_name(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(trim(state->'profile'->>'name'), '') from public.user_state where user_id = uid), 'Ohne Namen')
$$;

-- Duels left in the lobby or running for more than 15 minutes are over.
create or replace function public.expire_duels() returns void
language sql security definer set search_path = public as $$
  update public.duels set status = 'cancelled', ended_at = now(), ended_reason = 'expired'
  where status in ('lobby', 'running') and coalesce(started_at, created_at) < now() - interval '15 minutes'
$$;

-- Avatar/frame/title ids from the app profile: only short plain ids, anything else is null.
create or replace function public.look_id(j jsonb) returns text
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(j) = 'string' and (j #>> '{}') ~ '^[a-z0-9-]{1,20}$' then j #>> '{}' end
$$;
revoke all on function public.look_id(jsonb) from public, anon, authenticated;

-- My class with its members: display name, look, XP from Monday to today (Europe/Berlin) and duel wins of this week only.
create or replace function public.class_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cid uuid := public.my_class_id(); members jsonb;
begin
  if cid is null then return null; end if;
  select coalesce(jsonb_agg(x order by (x->>'week_xp')::numeric desc, x->>'name'), '[]'::jsonb) into members from (
    select jsonb_build_object(
      'name', coalesce(nullif(trim(s.state->'profile'->>'name'), ''), 'Ohne Namen'),
      'week_xp', w.xp,
      'week_wins', (select count(*) from public.duels d where d.class_id = cid and d.status = 'done' and d.winner = m.user_id
                      and d.ended_at >= (date_trunc('week', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin')),
      'me', m.user_id = auth.uid(),
      'look', jsonb_build_object(
        'avatar', public.look_id(s.state->'profile'->'look'->'avatar'),
        'frame', public.look_id(s.state->'profile'->'look'->'frame'),
        'title', public.look_id(s.state->'profile'->'look'->'title'))) as x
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

-- ---------- Duel functions ----------
-- The duel I take part in (host or guest), after expiring old ones.
create or replace function public.my_duel(duel uuid) returns public.duels
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform public.expire_duels();
  select * into d from public.duels where id = duel;
  if d.id is null or auth.uid() not in (d.host, coalesce(d.guest, d.host)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return d;
end $$;

-- Everything a player needs, seen from the caller ("me"/"them"); no user ids.
create or replace function public.duel_json(duel uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d public.duels; other uuid; mine int; theirs int;
begin
  select * into d from public.duels where id = duel;
  other := case when auth.uid() = d.host then d.guest else d.host end;
  select coalesce(sum(points), 0) into mine from public.duel_answers where duel_id = duel and user_id = auth.uid();
  select coalesce(sum(points), 0) into theirs from public.duel_answers where duel_id = duel and user_id = other;
  return jsonb_build_object(
    'id', d.id, 'status', d.status, 'settings', d.settings, 'questions', d.questions, 'cur_idx', d.cur_idx,
    'role', case when auth.uid() = d.host then 'host' else 'guest' end,
    'host_name', public.member_name(d.host),
    'guest_name', case when d.guest is null then null else public.member_name(d.guest) end,
    'answers', coalesce((select jsonb_agg(jsonb_build_object('idx', a.idx, 'who', case when a.user_id = auth.uid() then 'me' else 'them' end,
                          'correct', a.correct, 'points', a.points) order by a.idx, a.at) from public.duel_answers a where a.duel_id = duel), '[]'::jsonb),
    'totals', jsonb_build_object('me', mine, 'them', theirs),
    'result', case when d.status <> 'done' then null when d.winner is null then 'tie' when d.winner = auth.uid() then 'win' else 'loss' end,
    'ended_reason', d.ended_reason);
end $$;

-- New duel in my class (the host picked the questions). My older open duel is replaced.
create or replace function public.create_duel(duel_settings jsonb, duel_questions jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid := public.my_class_id(); clean jsonb; new_id uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if cid is null then raise exception 'no_class'; end if;
  if jsonb_typeof(duel_questions) is distinct from 'array' or jsonb_array_length(duel_questions) not between 1 and 15 then raise exception 'bad_duel'; end if;
  if exists (select 1 from jsonb_array_elements(duel_questions) q where not coalesce(
      jsonb_typeof(q->'topicId') = 'string' and char_length(q->>'topicId') between 1 and 40
      and jsonb_typeof(q->'qi') = 'number' and (q->>'qi') ~ '^[0-9]{1,2}$', false)) then raise exception 'bad_duel'; end if;
  select jsonb_agg(jsonb_build_object('topicId', q->>'topicId', 'qi', (q->>'qi')::int) order by n) into clean
    from jsonb_array_elements(duel_questions) with ordinality as t(q, n);
  perform public.expire_duels();
  update public.duels set status = 'cancelled', ended_at = now(), ended_reason = 'replaced' where host = auth.uid() and status = 'lobby';
  insert into public.duels (class_id, host, settings, questions) values (cid, auth.uid(), jsonb_build_object(
      'scope', left(duel_settings->>'scope', 10),
      'id', left(duel_settings->>'id', 40),
      'label', left(duel_settings->>'label', 60),
      'count', case when duel_settings->>'count' ~ '^[0-9]{1,2}$' then (duel_settings->>'count')::int end,
      'level', case when duel_settings->>'level' in ('leicht', 'mittel', 'schwer') then duel_settings->>'level' else 'mittel' end,
      'build', left(duel_settings->>'build', 20)), clean)
    returning id into new_id;
  return new_id;
end $$;

-- Take the free seat of an open duel in my class (by link or from the list).
create or replace function public.join_duel(duel uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform public.expire_duels();
  select * into d from public.duels where id = duel for update;
  if d.id is null then raise exception 'duel_over'; end if;
  if d.class_id is distinct from public.my_class_id() then raise exception 'not_your_class'; end if;
  if auth.uid() in (d.host, coalesce(d.guest, d.host)) then return public.duel_json(duel); end if;
  if d.status <> 'lobby' then raise exception 'duel_over'; end if;
  if d.guest is not null then raise exception 'duel_taken'; end if;
  update public.duels set guest = auth.uid() where id = duel;
  return public.duel_json(duel);
end $$;

create or replace function public.duel_state(duel uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public.my_duel(duel);
  return public.duel_json(duel);
end $$;

-- The host starts once the guest is there; the first question is number 0.
create or replace function public.start_duel(duel uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d public.duels := public.my_duel(duel);
begin
  if d.host <> auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if d.status = 'running' then return; end if;
  if d.status <> 'lobby' then raise exception 'duel_over'; end if;
  if d.guest is null then raise exception 'no_guest'; end if;
  update public.duels set status = 'running', started_at = now(), cur_idx = 0 where id = duel;
end $$;

-- The host moves on to the next question (asking again for the current one is fine).
create or replace function public.set_question(duel uuid, q_idx int) returns void
language plpgsql security definer set search_path = public as $$
declare d public.duels := public.my_duel(duel);
begin
  if d.host <> auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if d.status <> 'running' then raise exception 'duel_over'; end if;
  if q_idx is not null and q_idx <= d.cur_idx then return; end if;
  if q_idx is distinct from d.cur_idx + 1 or q_idx >= jsonb_array_length(d.questions) then raise exception 'bad_idx'; end if;
  update public.duels set cur_idx = q_idx where id = duel;
end $$;

-- One answer per person and question; points: right = 100 + up to 50 for speed (20 s), wrong = 0.
create or replace function public.submit_answer(duel uuid, q_idx int, is_correct boolean, answer_ms int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.duels := public.my_duel(duel); clamped int;
begin
  if d.status <> 'running' then raise exception 'duel_over'; end if;
  if q_idx is distinct from d.cur_idx then raise exception 'bad_idx'; end if;
  clamped := least(greatest(coalesce(answer_ms, 20000), 0), 20000);
  insert into public.duel_answers (duel_id, user_id, idx, correct, ms, points)
    values (duel, auth.uid(), q_idx, coalesce(is_correct, false), clamped,
            case when is_correct then 100 + round(50 * (20000 - clamped) / 20000.0) else 0 end)
    on conflict do nothing;
  return jsonb_build_object('count', (select count(*) from public.duel_answers where duel_id = duel and idx = q_idx));
end $$;

-- Either player ends the duel: more points wins, same points is a draw. Missing answers count 0.
create or replace function public.finish_duel(duel uuid, end_reason text default 'normal') returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.duels := public.my_duel(duel); hp int; gp int;
begin
  if d.status = 'running' then
    select coalesce(sum(points), 0) into hp from public.duel_answers where duel_id = duel and user_id = d.host;
    select coalesce(sum(points), 0) into gp from public.duel_answers where duel_id = duel and user_id = d.guest;
    update public.duels set status = 'done', ended_at = now(),
      ended_reason = case when end_reason = 'gone' then 'gone' else 'normal' end,
      winner = case when hp > gp then d.host when gp > hp then d.guest end
      where id = duel;
  elsif d.status = 'lobby' then
    update public.duels set status = 'cancelled', ended_at = now(), ended_reason = 'cancelled' where id = duel;
  end if;
  return public.duel_json(duel);
end $$;

-- Leave a duel: in the lobby the host closes it and a guest frees the seat; while running the other one wins.
create or replace function public.cancel_duel(duel uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d public.duels := public.my_duel(duel);
begin
  if d.status = 'lobby' then
    if d.host = auth.uid() then update public.duels set status = 'cancelled', ended_at = now(), ended_reason = 'cancelled' where id = duel;
    else update public.duels set guest = null where id = duel; end if;
  elsif d.status = 'running' then
    update public.duels set status = 'done', ended_at = now(), ended_reason = 'forfeit',
      winner = case when d.host = auth.uid() then d.guest else d.host end where id = duel;
  end if;
end $$;

-- For the Klasse tab: open duels of others in my class and my last 5 results.
create or replace function public.class_duels() returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := public.my_class_id();
begin
  if cid is null then return null; end if;
  perform public.expire_duels();
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'host_name', public.member_name(d.host), 'settings', d.settings) order by d.created_at desc)
      from public.duels d where d.class_id = cid and d.status = 'lobby' and d.guest is null and d.host <> auth.uid()), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(r.x order by r.ended_at desc) from (
      select d.ended_at, jsonb_build_object('id', d.id,
        'opponent', public.member_name(case when d.host = auth.uid() then d.guest else d.host end),
        'mine', (select coalesce(sum(points), 0) from public.duel_answers a where a.duel_id = d.id and a.user_id = auth.uid()),
        'theirs', (select coalesce(sum(points), 0) from public.duel_answers a where a.duel_id = d.id and a.user_id <> auth.uid()),
        'result', case when d.winner is null then 'tie' when d.winner = auth.uid() then 'win' else 'loss' end,
        'ended_at', d.ended_at) as x
      from public.duels d where d.class_id = cid and d.status = 'done' and auth.uid() in (d.host, d.guest)
      order by d.ended_at desc limit 5) r), '[]'::jsonb));
end $$;

-- Realtime (private channels): class:<id> only for its members, duel:<id> only for host and guest.
create or replace function public.can_use_topic(topic text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare kind text := split_part(coalesce(topic, ''), ':', 1); rest text := substr(coalesce(topic, ''), length(split_part(coalesce(topic, ''), ':', 1)) + 2);
begin
  if auth.uid() is null or rest !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  if kind = 'class' then return coalesce(rest::uuid = public.my_class_id(), false); end if;
  if kind = 'duel' then return exists (select 1 from public.duels where id = rest::uuid and auth.uid() in (host, guest)); end if;
  return false;
end $$;
drop policy if exists paukbar_rt_read on realtime.messages;
create policy paukbar_rt_read on realtime.messages for select to authenticated using (public.can_use_topic(realtime.topic()));
drop policy if exists paukbar_rt_write on realtime.messages;
create policy paukbar_rt_write on realtime.messages for insert to authenticated with check (public.can_use_topic(realtime.topic()));

revoke all on function public.member_name(uuid), public.expire_duels(), public.my_duel(uuid), public.duel_json(uuid) from public, anon, authenticated;
revoke all on function public.create_duel(jsonb, jsonb), public.join_duel(uuid), public.duel_state(uuid), public.start_duel(uuid), public.set_question(uuid, int),
  public.submit_answer(uuid, int, boolean, int), public.finish_duel(uuid, text), public.cancel_duel(uuid), public.class_duels(), public.can_use_topic(text) from public, anon;
grant execute on function public.create_duel(jsonb, jsonb), public.join_duel(uuid), public.duel_state(uuid), public.start_duel(uuid), public.set_question(uuid, int),
  public.submit_answer(uuid, int, boolean, int), public.finish_duel(uuid, text), public.cancel_duel(uuid), public.class_duels(), public.can_use_topic(text) to authenticated;

-- ---------- Class timetable (Stundenplan) ----------
-- One plan per class; every member may change it (last save wins). Mode normal or ab (A/B weeks,
-- anchor = Monday of an A week). Cells: {"A": {"day-lesson": {s, r, c}}, "B": {...}}.
create table if not exists public.class_timetable (
  class_id uuid primary key references public.classes(id) on delete cascade,
  mode text not null default 'normal' check (mode in ('normal', 'ab')),
  anchor date,
  periods jsonb not null default '[]'::jsonb,
  cells jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.class_timetable enable row level security;
revoke all on public.class_timetable from anon, authenticated;

create or replace function public.get_timetable() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cid uuid := public.my_class_id(); t public.class_timetable;
begin
  if cid is null then return null; end if;
  select * into t from public.class_timetable where class_id = cid;
  if t.class_id is null then return null; end if;
  return jsonb_build_object('mode', t.mode, 'anchor', t.anchor, 'periods', t.periods, 'cells', t.cells,
    'updated_by_name', case when t.updated_by is null then null else public.member_name(t.updated_by) end, 'updated_at', t.updated_at);
end $$;

-- tt_base = updated_at of the plan the screen loaded (null = there was none): a screen that loaded an
-- older plan gets timetable_changed instead of silently overwriting what someone else saved since.
drop function if exists public.save_timetable(text, date, jsonb, jsonb);
create or replace function public.save_timetable(tt_mode text, tt_anchor date, tt_periods jsonb, tt_cells jsonb, tt_base timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := public.my_class_id(); cur timestamptz; stamp timestamptz := clock_timestamp();
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if cid is null then raise exception 'no_class'; end if;
  if tt_mode is null or tt_mode not in ('normal', 'ab')
     or jsonb_typeof(tt_periods) is distinct from 'array' or jsonb_array_length(tt_periods) > 12
     or jsonb_typeof(tt_cells) is distinct from 'object' or pg_column_size(tt_cells) > 16000 or pg_column_size(tt_periods) > 2000 then
    raise exception 'bad_timetable';
  end if;
  select updated_at into cur from public.class_timetable where class_id = cid for update;
  if cur is not null and (tt_base is null or tt_base <> cur) then raise exception 'timetable_changed'; end if;
  insert into public.class_timetable (class_id, mode, anchor, periods, cells, updated_by, updated_at)
    values (cid, tt_mode, case when tt_mode = 'ab' then tt_anchor end, tt_periods, tt_cells, auth.uid(), stamp)
    on conflict (class_id) do update set mode = excluded.mode, anchor = excluded.anchor, periods = excluded.periods,
      cells = excluded.cells, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return jsonb_build_object('updated_at', stamp);
end $$;

revoke all on function public.get_timetable(), public.save_timetable(text, date, jsonb, jsonb, timestamptz) from public, anon;
grant execute on function public.get_timetable(), public.save_timetable(text, date, jsonb, jsonb, timestamptz) to authenticated;
