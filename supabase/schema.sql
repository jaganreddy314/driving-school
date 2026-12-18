-- Driving school: lesson requests, approval, instructors' availability and bookings.
-- Run this once on a new Supabase project (SQL editor → paste → Run).
--
-- How it fits together
--   * Anyone can REQUEST lessons: that's a sign-up with their details. Their profile
--     starts as 'pending' and they can't see instructors or book anything.
--   * An admin APPROVES (or declines) the request. Approved students can see each
--     instructor's free times and book lessons.
--   * The very first account created on a new project becomes the admin, so the
--     school owner should sign up first. More admins can be made from the app.
--   * All times are Brisbane time (no daylight saving).

create extension if not exists btree_gist;

-- ───────────────────────── Settings (one row) ─────────────────────────
create table public.settings (
  id boolean primary key default true check (id),
  school_name text not null default 'Driving School',
  phone text,
  email text,
  lesson_minutes int not null default 60 check (lesson_minutes between 15 and 240),
  min_notice_hours int not null default 12 check (min_notice_hours >= 0),
  max_advance_days int not null default 28 check (max_advance_days between 1 and 365),
  cancel_notice_hours int not null default 24 check (cancel_notice_hours >= 0),
  updated_at timestamptz not null default now()
);
insert into public.settings default values;

-- ───────────────────────── People ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text,
  suburb text,
  role text not null default 'student' check (role in ('student', 'admin')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  -- What they asked for
  licence_type text not null default 'auto' check (licence_type in ('auto', 'manual')),
  experience text,          -- 'none' | 'some' | 'test-ready'
  preferred_times text,
  message text,
  -- Admin's side
  admin_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.profiles (status, created_at desc);

create table public.instructors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  email text,
  car text,
  transmission text not null default 'auto' check (transmission in ('auto', 'manual', 'both')),
  bio text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Weekly hours. weekday: 1 = Monday … 7 = Sunday (ISO).
create table public.availability (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);
create index on public.availability (instructor_id, weekday);

-- Days an instructor is away (inclusive).
create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text,
  check (ends_on >= starts_on)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles on delete cascade,
  instructor_id uuid not null references public.instructors on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'completed', 'cancelled', 'no_show')),
  pickup text,
  notes text,
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  check (ends_at > starts_at),
  -- An instructor can't be in two lessons at once, nor can a student.
  constraint no_instructor_overlap exclude using gist
    (instructor_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled'),
  constraint no_student_overlap exclude using gist
    (student_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled')
);
create index on public.bookings (starts_at);
create index on public.bookings (student_id, starts_at);

-- ───────────────────────── Helpers ─────────────────────────
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and (status = 'approved' or role = 'admin'))
$$;

-- A new sign-up = a new lesson request. The first account ever becomes the admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  first boolean := not exists (select 1 from profiles);
begin
  insert into profiles (id, email, full_name, phone, suburb, licence_type, experience, preferred_times, message, role, status, decided_at)
  values (
    new.id, lower(new.email),
    coalesce(m->>'full_name', ''), m->>'phone', m->>'suburb',
    case when m->>'licence_type' = 'manual' then 'manual' else 'auto' end,
    m->>'experience', m->>'preferred_times', m->>'message',
    case when first then 'admin' else 'student' end,
    case when first then 'approved' else 'pending' end,
    case when first then now() end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students may edit their own contact details and request, never their role or status.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- No signed-in user means the SQL editor or a server key: trusted. RLS keeps anon out.
  if auth.uid() is not null and not is_admin() then
    if new.role is distinct from old.role or new.status is distinct from old.status
       or new.admin_note is distinct from old.admin_note or new.decided_at is distinct from old.decided_at
       or new.email is distinct from old.email then
      raise exception 'Only an admin can change that.';
    end if;
  else
    -- Never leave the school without an admin.
    if old.role = 'admin' and new.role <> 'admin'
       and not exists (select 1 from profiles where role = 'admin' and id <> old.id) then
      raise exception 'There must be at least one admin.';
    end if;
    if new.status is distinct from old.status then new.decided_at := now(); end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.instructors enable row level security;
alter table public.availability enable row level security;
alter table public.time_off enable row level security;
alter table public.bookings enable row level security;

-- Settings: the school's name shows on the sign-in page, so anyone can read it.
create policy "settings read" on public.settings for select using (true);
create policy "settings admin" on public.settings for update using (is_admin()) with check (is_admin());

create policy "profile read own or admin" on public.profiles for select using (id = auth.uid() or is_admin());
create policy "profile update own or admin" on public.profiles for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
create policy "profile delete admin" on public.profiles for delete using (is_admin() and id <> auth.uid());

create policy "instructors read" on public.instructors for select using (is_approved());
create policy "instructors admin" on public.instructors for all using (is_admin()) with check (is_admin());
create policy "availability read" on public.availability for select using (is_approved());
create policy "availability admin" on public.availability for all using (is_admin()) with check (is_admin());
create policy "time off read" on public.time_off for select using (is_approved());
create policy "time off admin" on public.time_off for all using (is_admin()) with check (is_admin());

-- Bookings: students see their own; they create and cancel through the functions below.
create policy "bookings read own or admin" on public.bookings for select using (student_id = auth.uid() or is_admin());
create policy "bookings admin" on public.bookings for all using (is_admin()) with check (is_admin());

-- ───────────────────────── Booking functions ─────────────────────────

-- Which times are taken, without saying by whom. Approved students use this to show free slots.
create or replace function public.busy_slots(p_from timestamptz, p_to timestamptz)
returns table (instructor_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.instructor_id, b.starts_at, b.ends_at
  from bookings b
  where is_approved() and b.status <> 'cancelled'
    and b.starts_at < p_to and b.ends_at > p_from
$$;

-- Book a lesson. Checks the student is approved, the time is inside the instructor's
-- hours, not on a day off, far enough ahead, and free. An admin may book for any student.
create or replace function public.book_lesson(
  p_instructor uuid, p_starts_at timestamptz, p_pickup text default null,
  p_notes text default null, p_student uuid default null
) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  s settings;
  me uuid := auth.uid();
  student uuid := coalesce(p_student, auth.uid());
  admin boolean := is_admin();
  ends timestamptz;
  local_start timestamp;
  local_end timestamp;
  result bookings;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  if student <> me and not admin then raise exception 'You can only book lessons for yourself.'; end if;
  if not exists (select 1 from profiles where id = student and (status = 'approved' or role = 'admin')) then
    raise exception 'This account has not been approved for bookings yet.';
  end if;

  select * into s from settings limit 1;
  ends := p_starts_at + make_interval(mins => s.lesson_minutes);
  local_start := p_starts_at at time zone 'Australia/Brisbane';
  local_end := ends at time zone 'Australia/Brisbane';

  if not exists (select 1 from instructors where id = p_instructor and active) then
    raise exception 'That instructor is not taking bookings.';
  end if;
  if not admin then
    if p_starts_at < now() + make_interval(hours => s.min_notice_hours) then
      raise exception 'Lessons need to be booked at least % hours ahead.', s.min_notice_hours;
    end if;
    if p_starts_at > now() + make_interval(days => s.max_advance_days) then
      raise exception 'Lessons can be booked up to % days ahead.', s.max_advance_days;
    end if;
  elsif p_starts_at < now() - interval '1 day' then
    raise exception 'That time has passed.';
  end if;
  if local_start::date <> local_end::date then
    raise exception 'A lesson has to finish on the same day.';
  end if;
  if not exists (
    select 1 from availability a
    where a.instructor_id = p_instructor
      and a.weekday = extract(isodow from local_start)
      and a.start_time <= local_start::time and a.end_time >= local_end::time
  ) then
    raise exception 'The instructor isn''t working at that time.';
  end if;
  if exists (
    select 1 from time_off t where t.instructor_id = p_instructor
      and local_start::date between t.starts_on and t.ends_on
  ) then
    raise exception 'The instructor is away that day.';
  end if;

  begin
    insert into bookings (student_id, instructor_id, starts_at, ends_at, pickup, notes, created_by)
    values (student, p_instructor, p_starts_at, ends, nullif(trim(p_pickup), ''), nullif(trim(p_notes), ''), me)
    returning * into result;
  exception when exclusion_violation then
    if sqlerrm like '%no_student_overlap%' then
      raise exception 'You already have a lesson at that time.';
    end if;
    raise exception 'Sorry, that time was just taken. Please pick another.';
  end;
  return result;
end $$;

-- Cancel a lesson. Students need to give the school's notice; admins can cancel any time.
create or replace function public.cancel_booking(p_booking uuid) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  s settings;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null then raise exception 'Lesson not found.'; end if;
  if b.student_id <> auth.uid() and not is_admin() then raise exception 'Not your lesson.'; end if;
  if b.status <> 'booked' then raise exception 'This lesson is already %.', b.status; end if;
  select * into s from settings limit 1;
  if not is_admin() and b.starts_at < now() + make_interval(hours => s.cancel_notice_hours) then
    raise exception 'Lessons can only be cancelled online up to % hours before. Please call the school.', s.cancel_notice_hours;
  end if;
  update bookings set status = 'cancelled', cancelled_at = now() where id = p_booking returning * into b;
  return b;
end $$;

revoke execute on function public.book_lesson(uuid, timestamptz, text, text, uuid) from anon, public;
revoke execute on function public.cancel_booking(uuid) from anon, public;
revoke execute on function public.busy_slots(timestamptz, timestamptz) from anon, public;
grant execute on function public.book_lesson(uuid, timestamptz, text, text, uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.busy_slots(timestamptz, timestamptz) to authenticated;
