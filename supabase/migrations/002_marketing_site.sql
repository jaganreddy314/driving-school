-- Public marketing website: rates, school details and a public list of instructors.
-- Run once in the SQL editor on a project that already has schema.sql.

-- School details shown on the website
alter table public.settings
  add column if not exists tagline text default 'Friendly, patient driving lessons',
  add column if not exists about text,
  add column if not exists areas text,
  add column if not exists address text;

-- Rates and lesson packages
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  lessons int not null default 1 check (lessons > 0),
  price numeric(8, 2) not null check (price >= 0),
  popular boolean not null default false,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.packages enable row level security;
drop policy if exists "packages public read" on public.packages;
create policy "packages public read" on public.packages for select using (active or is_admin());
drop policy if exists "packages admin" on public.packages;
create policy "packages admin" on public.packages for all using (is_admin()) with check (is_admin());

-- Starter rates so the page isn't empty. Change them in the app: Settings → Rates.
insert into public.packages (name, description, lessons, price, popular, sort)
select * from (values
  ('Single lesson', 'One lesson with pick-up and drop-off', 1, 75.00, false, 1),
  ('5-lesson pack', 'Build confidence with regular practice', 5, 350.00, true, 2),
  ('10-lesson pack', 'Best value for learners starting out', 10, 650.00, false, 3),
  ('Test day package', 'Warm-up lesson plus the car for your driving test', 1, 180.00, false, 4)
) v(name, description, lessons, price, popular, sort)
where not exists (select 1 from public.packages);

-- Who teaches and when, for the website. Names, car and hours only: no phone or email.
create or replace function public.public_instructors()
returns table (id uuid, full_name text, car text, transmission text, bio text, hours jsonb)
language sql stable security definer set search_path = public as $$
  select i.id, i.full_name, i.car, i.transmission, i.bio,
    coalesce((select jsonb_agg(jsonb_build_object('weekday', a.weekday, 'start', a.start_time, 'end', a.end_time)
                               order by a.weekday, a.start_time)
              from availability a where a.instructor_id = i.id), '[]'::jsonb)
  from instructors i
  where i.active
  order by i.full_name
$$;
grant execute on function public.public_instructors() to anon, authenticated;
