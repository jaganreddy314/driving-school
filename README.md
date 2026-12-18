# Driving School — lesson requests & bookings

People request lessons, an admin approves them, and approved students book lessons
straight into an instructor's free times. Same stack and look as JK Bhairavi.

- `web/` — React + Vite + TypeScript + Tailwind 4, TanStack Query, React Router (installable PWA)
- `supabase/schema.sql` — tables, row-level security and the booking functions
- `supabase/migrations/002_marketing_site.sql` — rates, website text and the public instructor list (run after schema.sql; both already run on the `driving-school` project)

## The website

The home page (`/`) is a public marketing site for anyone who isn't signed in:
headline and intro, **rates and lesson packages**, **instructors with their working days and hours**,
what lessons include, how booking works, and contact details. Everything on it comes from the app:

- **Settings → School & website**: name, headline, about text, areas covered, phone, email, address
- **Settings → Rates**: add, edit, reorder, hide, or mark a package "Most popular"
- **Instructors**: name, car, auto/manual, bio and weekly hours (phone and email are never shown publicly)

The starter rates ($75 single lesson, $350 for 5, $650 for 10, $180 test day) are placeholders. Change them to yours.
Sign in is at `/login`, request lessons at `/request`; signed-in users can open the site from **Website** in the menu.

## How it works

1. **Request lessons** — on the sign-in page, a visitor fills in their name, mobile, suburb, car type
   (auto/manual), experience, times that suit, and a password. Supabase emails them a link to confirm
   their address. Their account starts as **Waiting**: they can sign in, but only see a "your request is
   with the school" screen.
2. **Approve** — the admin sees the request on the Dashboard and under **Requests**, and taps
   **Approve** (or Decline, optionally with a note the person will see).
3. **Book** — approved students see **Book a lesson**: pick an instructor (or any), a day, and a free time.
   Free times come from each instructor's weekly hours, minus days off and lessons already taken.
   They add a pick-up address and notes and confirm. They can cancel from **My lessons** up to the
   cancellation cut-off; after that the app shows the school's phone number.

The database re-checks every booking (approved? inside the instructor's hours? not on a day off?
enough notice? still free?), and two lessons can never overlap for an instructor or a student, even if
two people tap the same time at once.

### Admin pages
| Page | What it's for |
|---|---|
| Dashboard `/` | Waiting requests, today's and tomorrow's lessons, this week at a glance |
| Schedule `/schedule` | Every lesson by week; filter by instructor; mark completed / no-show / cancel |
| Book a lesson `/book` | Book for any approved student (ignores the notice rules) |
| Requests `/requests` | Approve or decline new requests |
| Students `/students` | Everyone; open one to see their lessons, change access, make them an admin |
| Instructors `/instructors` | Add instructors, their car, weekly hours (several blocks a day), days off |
| Settings `/settings` | School name, phone, email, lesson length, booking notice, booking window, cancel cut-off |

All times are Brisbane time.

## The first admin

**The first account created becomes the admin.** Sign up first using "Request lessons" with your own
email: you'll be approved and made admin automatically. Everyone after that starts as Waiting.
More admins can be made from Students → open a person → Role: Admin.

## Running it

```bash
cd web
cp .env.example .env   # then fill in the URL and publishable key below
npm install
npm run dev            # http://localhost:5173
```

## Supabase project

- Project: `driving-school` (ref `gpqdzrfvtqqzaiqxjzza`, Tokyo region, Free plan)
- URL: `https://gpqdzrfvtqqzaiqxjzza.supabase.co`
- Publishable (browser) key: `sb_publishable_THdKLki68DRusRrMMVezJQ_7HWNuVA6` — safe in the browser because every table has RLS.
- **Authentication → URL Configuration**: set **Site URL** to the live address once deployed, and add
  `http://localhost:5173` and the live address under **Redirect URLs**, so the confirm-email and
  password-reset links come back to the app.
- Supabase's built-in email sender only allows a few emails an hour. For real use, add your own SMTP
  (Authentication → Emails → SMTP), or turn off "Confirm email" if you'd rather approve people without it.

## Deploying

**GitHub Pages (live):** every push to `main` builds and publishes to
https://jaganreddy314.github.io/driving-school/ via `.github/workflows/deploy.yml`.

**Cloudflare (optional, same as JK Bhairavi):** Cloudflare → Workers & Pages → Create → connect the repo:
root directory `web`, build command `npm run build`, and add `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` as build variables. `web/wrangler.jsonc` serves the built site with the
single-page-app fallback.
