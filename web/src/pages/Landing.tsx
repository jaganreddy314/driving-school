import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { GLYPH, Icon } from '../components/Layout'
import { usePackages, usePublicInstructors, useSettings } from '../lib/api'
import { fmtClock, WD_SHORT } from '../lib/time'
import { hoursSummary } from '../lib/slots'
import { TRANSMISSION_LABEL, type PublicInstructor } from '../lib/types'

const money = (n: number) => `$${Number(n).toLocaleString('en-AU', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

/** The public website: rates, instructors and their days, what we offer, and how to start. */
export default function Landing({ signedIn }: { signedIn?: boolean }) {
  const s = useSettings().data
  const packages = (usePackages().data ?? []).filter((p) => p.active)
  const instructors = usePublicInstructors().data ?? []
  const name = s?.school_name ?? 'Driving School'
  const single = packages.find((p) => p.lessons === 1) ?? packages[0]
  const days = new Set(instructors.flatMap((i) => i.hours.map((h) => h.weekday)))
  const teachesManual = instructors.some((i) => i.transmission !== 'auto')
  const cta = signedIn ? { to: '/', label: 'Open the app' } : { to: '/request', label: 'Request lessons' }

  return (
    <div className="min-h-dvh bg-page">
      {/* ── Top bar ── */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 desk:px-8">
          <a href="#top" className="flex min-w-0 items-center gap-2.5">
            <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" className="h-8 w-8 rounded-lg" />
            <span className="truncate text-[15px] font-semibold">{name}</span>
          </a>
          <nav className="ml-6 hidden gap-5 text-sm font-medium text-ink-2 desk:flex" aria-label="Sections">
            <a href="#rates" className="hover:text-accent">Rates</a>
            <a href="#instructors" className="hover:text-accent">Instructors</a>
            <a href="#how" className="hover:text-accent">How it works</a>
            <a href="#contact" className="hover:text-accent">Contact</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {!signedIn && <Link to="/login" className="btn btn-sm">Sign in</Link>}
            <Link to={cta.to} className="btn btn-sm btn-primary">{cta.label}</Link>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ── Hero ── */}
        <section className="border-b border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 desk:grid-cols-[1.2fr_1fr] desk:items-center desk:px-8 desk:py-20">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-accent-tint px-3 py-1 text-xs font-semibold text-accent">
                <Icon size={14} stroke={2}>{GLYPH.wheel}</Icon> {s?.areas ? `Lessons around ${s.areas}` : 'Driving lessons in Brisbane'}
              </span>
              <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] desk:text-[56px]">
                {s?.tagline || 'Friendly, patient driving lessons'}
              </h1>
              <p className="mt-4 max-w-xl text-base text-ink-2 desk:text-lg">
                {s?.about || `Learn to drive with ${name}. Qualified instructors, dual-control cars, pick-up from home, work or school, and lessons booked online at times that suit you.`}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to={cta.to} className="btn btn-primary !min-h-12 !px-6 !text-[15px]">{cta.label}</Link>
                <a href="#rates" className="btn !min-h-12 !px-6 !text-[15px]">See our rates</a>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Fact big={single ? money(single.price) : '—'} label={single ? `per ${s?.lesson_minutes ?? 60}-min lesson` : 'Rates coming soon'} />
              <Fact big={`${instructors.length || '—'}`} label={instructors.length === 1 ? 'instructor' : 'instructors'} />
              <Fact big={teachesManual ? 'Auto + manual' : 'Automatic'} label="cars to learn in" />
              <Fact big={days.size ? `${days.size} days` : '—'} label="a week, book online" />
            </div>
          </div>
        </section>

        {/* ── Rates ── */}
        <Section id="rates" eyebrow="Rates" title="Simple, honest pricing"
          sub={`Every lesson is ${s?.lesson_minutes ?? 60} minutes with pick-up and drop-off included. Prices in AUD, GST included.`}>
          {packages.length === 0 ? <p className="text-sm text-muted">Rates coming soon.</p> : (
            <div className="grid gap-4 sm:grid-cols-2 desk:grid-cols-4">
              {packages.map((p) => (
                <div key={p.id} className={`card relative flex flex-col p-5 ${p.popular ? 'border-accent ring-2 ring-accent/20' : ''}`}>
                  {p.popular && <span className="absolute -top-2.5 left-5 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink">Most popular</span>}
                  <div className="text-[15px] font-semibold">{p.name}</div>
                  <div className="num mt-3 text-3xl font-semibold tracking-[-0.02em]">{money(p.price)}</div>
                  <div className="mt-1 text-[13px] text-muted">
                    {p.lessons > 1 ? <>{p.lessons} lessons · {money(p.price / p.lessons)} each</> : 'one lesson'}
                  </div>
                  {p.description && <p className="mt-3 flex-1 text-sm text-ink-2">{p.description}</p>}
                  <Link to={cta.to} className={`btn mt-5 w-full ${p.popular ? 'btn-primary' : ''}`}>{signedIn ? 'Book now' : 'Get started'}</Link>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* ── Instructors ── */}
        <Section id="instructors" eyebrow="Instructors" title="Meet your instructors" sub="Their regular days and hours. Free times are shown live when you book." tinted>
          {instructors.length === 0 ? <p className="text-sm text-muted">Instructor details coming soon.</p> : (
            <div className="grid gap-4 desk:grid-cols-2">
              {instructors.map((i) => <InstructorCard key={i.id} i={i} />)}
            </div>
          )}
        </Section>

        {/* ── What you get ── */}
        <Section id="why" eyebrow="Why learn with us" title="Everything you need to pass">
          <div className="grid gap-4 sm:grid-cols-2 desk:grid-cols-3">
            <Feature glyph={GLYPH.car} title="Dual-control cars">Modern, clean cars with dual brakes, so you can learn calmly and safely.</Feature>
            <Feature glyph={GLYPH.pin} title="Pick-up & drop-off">From home, school, uni or work{s?.areas ? ` around ${s.areas}` : ''} — no extra charge.</Feature>
            <Feature glyph={GLYPH.calendar} title="Book online, any time">See real free times and book or cancel from your phone.</Feature>
            <Feature glyph={GLYPH.wheel} title="Beginners welcome">Never driven before? We start in quiet streets and build from there.</Feature>
            <Feature glyph={GLYPH.clock} title="Logbook hours">Lessons with a qualified instructor help with your learner logbook.</Feature>
            <Feature glyph={GLYPH.people} title="Driving test ready">Test-route practice, mock tests and our car on the day.</Feature>
          </div>
        </Section>

        {/* ── How it works ── */}
        <Section id="how" eyebrow="How it works" title="Start in three steps" tinted>
          <ol className="grid gap-4 desk:grid-cols-3">
            {[
              ['Request lessons', 'Tell us a little about you — your suburb, auto or manual, and the times that suit. It takes a minute.'],
              ['We approve you', 'We check your details and approve your account, usually within a day.'],
              ['Book your lessons', 'Pick an instructor and a free time online. Change or cancel up to ' + (s?.cancel_notice_hours ?? 24) + ' hours before.'],
            ].map(([t, d], n) => (
              <li key={t} className="card p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-ink">{n + 1}</span>
                <div className="mt-3 text-[15px] font-semibold">{t}</div>
                <p className="mt-1 text-sm text-ink-2">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex justify-center">
            <Link to={cta.to} className="btn btn-primary !min-h-12 !px-7 !text-[15px]">{cta.label}</Link>
          </div>
        </Section>

        {/* ── Contact ── */}
        <Section id="contact" eyebrow="Contact" title="Talk to us">
          <div className="grid gap-4 sm:grid-cols-2 desk:grid-cols-4">
            {s?.phone && <Contact glyph={GLYPH.phone} label="Phone" value={<a href={`tel:${s.phone}`} className="text-accent">{s.phone}</a>} />}
            {s?.email && <Contact glyph={GLYPH.inbox} label="Email" value={<a href={`mailto:${s.email}`} className="break-all text-accent">{s.email}</a>} />}
            {s?.areas && <Contact glyph={GLYPH.pin} label="Areas we cover" value={s.areas} />}
            {s?.address && <Contact glyph={GLYPH.dashboard} label="Office" value={s.address} />}
            {days.size > 0 && <Contact glyph={GLYPH.clock} label="Lesson days" value={[1, 2, 3, 4, 5, 6, 7].filter((d) => days.has(d)).map((d) => WD_SHORT[d - 1]).join(', ')} />}
          </div>
        </Section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-[13px] text-muted desk:px-8">
          <span>© {new Date().getFullYear()} {name}</span>
          <span className="ml-auto flex gap-4">
            {!signedIn && <Link to="/login" className="hover:text-accent">Student & staff sign in</Link>}
            <a href="#top" className="hover:text-accent">Back to top ↑</a>
          </span>
        </div>
      </footer>
    </div>
  )
}

function Section({ id, eyebrow, title, sub, tinted, children }: { id: string; eyebrow: string; title: string; sub?: string; tinted?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-16 ${tinted ? 'border-y border-line bg-surface' : ''}`}>
      <div className="mx-auto max-w-6xl px-4 py-14 desk:px-8 desk:py-20">
        <div className="mb-8 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">{eyebrow}</div>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em]">{title}</h2>
          {sub && <p className="mt-2 text-ink-2">{sub}</p>}
        </div>
        {children}
      </div>
    </section>
  )
}

const Fact = ({ big, label }: { big: string; label: string }) => (
  <div className="card p-5">
    <div className="num text-2xl font-semibold tracking-[-0.02em] desk:text-[28px]">{big}</div>
    <div className="mt-1 text-[13px] text-muted">{label}</div>
  </div>
)

const Feature = ({ glyph, title, children }: { glyph: ReactNode; title: string; children: ReactNode }) => (
  <div className="card p-5">
    <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-accent-tint text-accent"><Icon size={20}>{glyph}</Icon></span>
    <div className="mt-3 text-[15px] font-semibold">{title}</div>
    <p className="mt-1 text-sm text-ink-2">{children}</p>
  </div>
)

const Contact = ({ glyph, label, value }: { glyph: ReactNode; label: string; value: ReactNode }) => (
  <div className="card flex gap-3 p-5">
    <span className="text-accent"><Icon size={20}>{glyph}</Icon></span>
    <div className="min-w-0">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-0.5 font-medium">{value}</div>
    </div>
  </div>
)

function InstructorCard({ i }: { i: PublicInstructor }) {
  const on = new Set(i.hours.map((h) => h.weekday))
  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent-tint text-lg font-semibold text-accent">{i.full_name.trim()[0]?.toUpperCase()}</span>
        <div className="min-w-0">
          <div className="text-[17px] font-semibold">{i.full_name}</div>
          <div className="text-[13px] text-muted">{TRANSMISSION_LABEL[i.transmission]}{i.car && ` · ${i.car}`}</div>
        </div>
      </div>
      {i.bio && <p className="text-sm text-ink-2">{i.bio}</p>}
      <div>
        <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-faint">Working days</div>
        <div className="grid grid-cols-7 gap-1.5">
          {WD_SHORT.map((d, n) => (
            <span key={d} className={`rounded-lg py-1.5 text-center text-xs font-semibold ${on.has(n + 1) ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-faint line-through'}`}>{d}</span>
          ))}
        </div>
      </div>
      {i.hours.length > 0 && (
        <div className="flex flex-col gap-1 rounded-lg bg-surface-2 px-3 py-2 text-[13px]">
          {hoursSummary(i.hours.map((h) => ({ id: '', instructor_id: i.id, weekday: h.weekday, start_time: h.start, end_time: h.end }))).map((g) => (
            <div key={g.hours} className="flex justify-between gap-3">
              <span className="text-ink-2">{g.days.map((d) => WD_SHORT[d - 1]).join(', ')}</span>
              <span className="num shrink-0 font-medium">{fmtClock(g.hours.split('–')[0]!)} – {fmtClock(g.hours.split('–')[1]!)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
