import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BookingPill } from '../components/status'
import { DeleteButton, Empty, ErrorBox, Kpi, KPI_GRID, Loading, PageHeader } from '../components/ui'
import { GLYPH, Icon } from '../components/Layout'
import { api, useMyBookings, useSave, useSettings } from '../lib/api'
import { useMe } from '../lib/me'
import { fmtDay, fmtLongDay, fmtTime } from '../lib/time'
import type { BookingWithNames } from '../lib/types'

export default function MyLessons() {
  const { me } = useMe()
  const settings = useSettings().data
  const { data, isLoading, error } = useMyBookings(me.id)
  const justBooked = (useLocation().state as { booked?: boolean } | null)?.booked
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')

  const now = Date.now()
  const upcoming = (data ?? []).filter((b) => b.status === 'booked' && new Date(b.ends_at).getTime() > now).reverse()
  const past = (data ?? []).filter((b) => !upcoming.includes(b))
  const done = (data ?? []).filter((b) => b.status === 'completed').length
  const next = upcoming[0]

  return (
    <>
      <PageHeader title={`Hi ${me.full_name.split(' ')[0] || 'there'}`} subtitle="Your driving lessons"
        action={<Link to="/book" className="btn btn-primary"><Icon size={16} stroke={2}>{GLYPH.plus}</Icon>Book a lesson</Link>} />
      {justBooked && <div role="status" className="mb-4 rounded-lg border border-accent-tint-line bg-accent-tint px-3 py-2 text-sm font-medium text-accent">✓ Lesson booked. See you then!</div>}
      <ErrorBox error={error} />

      <div className={`${KPI_GRID} mb-5`}>
        <Kpi label="Next lesson" value={next ? fmtDay(next.starts_at) : '—'} note={next ? `${fmtTime(next.starts_at)} with ${next.instructor?.full_name ?? ''}` : 'Nothing booked yet'} />
        <Kpi label="Upcoming" value={String(upcoming.length)} note="lessons booked" />
        <Kpi label="Completed" value={String(done)} note="lessons so far" />
      </div>

      <div className="seg mb-3" role="group" aria-label="Show">
        <button type="button" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Upcoming</button>
        <button type="button" aria-pressed={tab === 'past'} onClick={() => setTab('past')}>Past &amp; cancelled</button>
      </div>

      {isLoading ? <Loading /> : (tab === 'upcoming' ? upcoming : past).length === 0 ? (
        <Empty>{tab === 'upcoming' ? <>No lessons booked. <Link to="/book" className="font-medium text-accent">Book one now →</Link></> : 'Nothing here yet.'}</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {(tab === 'upcoming' ? upcoming : past).map((b) => (
            <LessonCard key={b.id} b={b} cancelHours={settings?.cancel_notice_hours ?? 24} phone={settings?.phone} />
          ))}
        </div>
      )}
    </>
  )
}

function LessonCard({ b, cancelHours, phone }: { b: BookingWithNames; cancelHours: number; phone?: string | null }) {
  const cancel = useSave(() => api.cancelBooking(b.id), [['bookings']])
  const canCancel = b.status === 'booked' && new Date(b.starts_at).getTime() - Date.now() > cancelHours * 3600_000
  const upcoming = b.status === 'booked' && new Date(b.ends_at).getTime() > Date.now()
  return (
    <div className="card flex flex-wrap items-start gap-4 p-4">
      <div className="grid w-14 shrink-0 place-items-center rounded-xl bg-accent-tint py-2 text-accent">
        <span className="text-[11px] font-medium uppercase">{fmtDay(b.starts_at).split(' ')[0]}</span>
        <span className="text-xl font-semibold leading-6">{fmtDay(b.starts_at).split(' ')[1]}</span>
      </div>
      <div className="min-w-[200px] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{fmtLongDay(b.starts_at)}</span>
          <BookingPill status={b.status} />
        </div>
        <div className="num mt-0.5 text-sm text-ink-2">{fmtTime(b.starts_at)} – {fmtTime(b.ends_at)}</div>
        <div className="mt-2 flex flex-col gap-1 text-[13px] text-muted">
          <span className="flex items-center gap-1.5"><Icon size={14}>{GLYPH.car}</Icon>{b.instructor?.full_name}{b.instructor?.car && ` · ${b.instructor.car}`}</span>
          {b.pickup && <span className="flex items-center gap-1.5"><Icon size={14}>{GLYPH.pin}</Icon>{b.pickup}</span>}
          {upcoming && b.instructor?.phone && <a href={`tel:${b.instructor.phone}`} className="flex items-center gap-1.5 text-accent"><Icon size={14}>{GLYPH.phone}</Icon>{b.instructor.phone}</a>}
        </div>
        {cancel.error && <div className="mt-2"><ErrorBox error={cancel.error} /></div>}
      </div>
      {upcoming && (canCancel
        ? <DeleteButton label="Cancel lesson" busy={cancel.isPending} onConfirm={() => cancel.mutate()} />
        : <span className="max-w-40 text-xs text-muted">Less than {cancelHours} h to go — {phone ? <>call <a className="text-accent" href={`tel:${phone}`}>{phone}</a></> : 'call the school'} to change it.</span>)}
    </div>
  )
}
