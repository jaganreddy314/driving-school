import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookingPill } from '../components/status'
import { DeleteButton, Drawer, Empty, ErrorBox, Loading, PageHeader } from '../components/ui'
import { GLYPH, Icon } from '../components/Layout'
import { api, useBookings, useInstructors, useSave } from '../lib/api'
import { addDays, brisbane, fmtDay, fmtLongDay, fmtTime, isoDate, mondayOf, todayISO } from '../lib/time'
import type { BookingWithNames } from '../lib/types'

/** Every lesson in a week, day by day. */
export default function Schedule() {
  const today = todayISO()
  const [week, setWeek] = useState(() => mondayOf(today))
  const [who, setWho] = useState('all')
  const [showCancelled, setShowCancelled] = useState(false)
  const [open, setOpen] = useState<BookingWithNames | null>(null)
  const instructors = useInstructors()
  const { data, isLoading, error } = useBookings(brisbane(week, '00:00').toISOString(), brisbane(addDays(week, 7), '00:00').toISOString())

  const rows = (data ?? []).filter((b) => (who === 'all' || b.instructor_id === who) && (showCancelled || b.status !== 'cancelled'))
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
  const booked = rows.filter((b) => b.status !== 'cancelled').length

  return (
    <>
      <PageHeader title="Schedule" subtitle={`${booked} lesson${booked === 1 ? '' : 's'} this week`}
        action={<Link to="/book" className="btn btn-primary"><Icon size={16} stroke={2}>{GLYPH.plus}</Icon>Book a lesson</Link>} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button type="button" className="btn btn-sm" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><Icon size={16} stroke={2}>{GLYPH.chevronLeft}</Icon></button>
          <button type="button" className="btn btn-sm min-w-44" onClick={() => setWeek(mondayOf(today))} title="Back to this week">{fmtDay(days[0]!)} – {fmtDay(days[6]!)}</button>
          <button type="button" className="btn btn-sm" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}><Icon size={16} stroke={2}>{GLYPH.chevronRight}</Icon></button>
        </div>
        <select className="field !w-auto !py-1.5" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Instructor">
          <option value="all">All instructors</option>
          {instructors.data?.map((i) => <option key={i.id} value={i.id}>{i.full_name}</option>)}
        </select>
        <button type="button" className="chip" aria-pressed={showCancelled} onClick={() => setShowCancelled(!showCancelled)}>Show cancelled</button>
      </div>
      <ErrorBox error={error} />

      {isLoading ? <Loading /> : rows.length === 0 ? <Empty>No lessons this week.</Empty> : (
        <div className="flex flex-col gap-5">
          {days.map((d) => {
            const list = rows.filter((b) => isoDate(new Date(b.starts_at)) === d)
            if (!list.length) return null
            return (
              <section key={d}>
                <h2 className={`mb-2 text-sm font-semibold ${d === today ? 'text-accent' : 'text-ink-2'}`}>{fmtLongDay(d)}{d === today && ' · Today'}</h2>
                <div className="card divide-y divide-line-2 overflow-hidden">
                  {list.map((b) => <LessonRow key={b.id} b={b} onOpen={() => setOpen(b)} />)}
                </div>
              </section>
            )
          })}
        </div>
      )}
      {open && <BookingDrawer b={open} onClose={() => setOpen(null)} />}
    </>
  )
}

export function LessonRow({ b, onOpen }: { b: BookingWithNames; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover ${b.status === 'cancelled' ? 'opacity-55' : ''}`}>
      <div className="num w-[74px] shrink-0">
        <div className="text-sm font-semibold">{fmtTime(b.starts_at)}</div>
        <div className="text-xs text-muted">{fmtTime(b.ends_at)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{b.student?.full_name || b.student?.email}</div>
        <div className="truncate text-[13px] text-muted">{b.instructor?.full_name}{b.pickup && ` · ${b.pickup}`}</div>
      </div>
      <BookingPill status={b.status} />
    </button>
  )
}

export function BookingDrawer({ b, onClose }: { b: BookingWithNames; onClose: () => void }) {
  const setStatus = useSave((s: BookingWithNames['status']) => api.setBookingStatus(b.id, s), [['bookings']])
  const cancel = useSave(() => api.cancelBooking(b.id), [['bookings']])
  const done = () => onClose()
  return (
    <Drawer title={b.student?.full_name || 'Lesson'} sub={<>{fmtLongDay(b.starts_at)} · {fmtTime(b.starts_at)} – {fmtTime(b.ends_at)}</>} onClose={onClose}
      footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <ErrorBox error={setStatus.error || cancel.error} />
      <div className="flex items-center gap-2"><BookingPill status={b.status} /></div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-surface-2 p-4 text-sm">
        <dt className="text-muted">Student</dt>
        <dd>{b.student?.full_name}{b.student?.phone && <> · <a className="text-accent" href={`tel:${b.student.phone}`}>{b.student.phone}</a></>}</dd>
        <dt className="text-muted">Email</dt><dd className="truncate">{b.student?.email}</dd>
        <dt className="text-muted">Instructor</dt><dd>{b.instructor?.full_name}{b.instructor?.car && ` · ${b.instructor.car}`}</dd>
        <dt className="text-muted">Pick-up</dt><dd>{b.pickup || '—'}</dd>
        {b.notes && <><dt className="text-muted">Notes</dt><dd className="whitespace-pre-wrap">{b.notes}</dd></>}
      </dl>
      {b.status === 'booked' ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" disabled={setStatus.isPending} onClick={() => setStatus.mutate('completed', { onSuccess: done })}>Mark completed</button>
          <button type="button" className="btn" disabled={setStatus.isPending} onClick={() => setStatus.mutate('no_show', { onSuccess: done })}>No-show</button>
          <DeleteButton label="Cancel lesson" confirmLabel="Cancel lesson" busy={cancel.isPending} onConfirm={() => cancel.mutate(undefined, { onSuccess: done })} />
        </div>
      ) : b.status !== 'cancelled' && (
        <button type="button" className="btn btn-sm w-fit" onClick={() => setStatus.mutate('booked', { onSuccess: done })}>Set back to booked</button>
      )}
    </Drawer>
  )
}
