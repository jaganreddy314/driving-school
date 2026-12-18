import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Drawer, Empty, ErrorBox, Field, Loading, PageHeader, Pill } from '../components/ui'
import { GLYPH, Icon } from '../components/Layout'
import { api, useAvailability, useBusy, useInstructors, useSave, useSettings, useStudents, useTimeOff } from '../lib/api'
import { useMe } from '../lib/me'
import { freeSlots, type Slot } from '../lib/slots'
import { addDays, brisbane, fmtDay, fmtLongDay, fmtTime, mondayOf, todayISO, WD_SHORT } from '../lib/time'
import { TRANSMISSION_LABEL, type Instructor } from '../lib/types'

export default function Book() {
  const { me, isAdmin } = useMe()
  const navigate = useNavigate()
  const settings = useSettings().data
  const instructors = useInstructors()
  const availability = useAvailability()
  const timeOff = useTimeOff()
  const students = useStudents(isAdmin ? 'approved' : undefined)

  const today = todayISO()
  const [week, setWeek] = useState(() => mondayOf(today))
  const [chosen, setDay] = useState<string | null>(null)
  const [who, setWho] = useState<string>('any')
  const [studentId, setStudentId] = useState('')
  const [picked, setPicked] = useState<Slot | null>(null)

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
  const busy = useBusy(brisbane(week, '00:00').toISOString(), brisbane(addDays(week, 7), '00:00').toISOString())
  const lastDay = settings ? addDays(today, isAdmin ? 365 : settings.max_advance_days) : today

  const active = (instructors.data ?? []).filter((i) => i.active)
  const shown = who === 'any' ? active : active.filter((i) => i.id === who)

  // Free slots for each day of the week, per instructor.
  const byDay = (() => {
    const out = new Map<string, { instructor: Instructor; slots: Slot[] }[]>()
    if (!settings || !availability.data || !timeOff.data || !busy.data) return out
    for (const d of days) {
      out.set(d, shown.map((instructor) => ({
        instructor,
        slots: freeSlots({ date: d, instructor, availability: availability.data, timeOff: timeOff.data, busy: busy.data, settings, ignoreNotice: isAdmin }),
      })).filter((x) => x.slots.length))
    }
    return out
  })()

  // Until a day is tapped, show the first day of the week that still has free times.
  const day = chosen ?? days.find((d) => d >= today && (byDay.get(d) ?? []).length > 0) ?? (week < today ? today : week)
  const loading = !settings || instructors.isLoading || availability.isLoading || timeOff.isLoading || busy.isLoading
  const dayRows = byDay.get(day) ?? []
  const forStudent = isAdmin ? students.data?.find((s) => s.id === studentId) : me

  return (
    <>
      <PageHeader title="Book a lesson"
        subtitle={settings && <>{settings.lesson_minutes}-minute lessons{!isAdmin && <> · book {settings.min_notice_hours} h to {settings.max_advance_days} days ahead</>}</>} />

      {isAdmin && (
        <div className="card mb-4 p-4">
          <Field label="Booking for" hint={students.data?.length === 0 ? 'No approved students yet — approve a request first.' : undefined}>
            <select className="field desk:max-w-sm" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">Choose a student…</option>
              {students.data?.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}{s.role === 'admin' ? ' (admin)' : ''}</option>)}
            </select>
          </Field>
        </div>
      )}

      <ErrorBox error={instructors.error || availability.error || busy.error} />

      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Instructor">
        <button type="button" className="chip" aria-pressed={who === 'any'} onClick={() => setWho('any')}>Any instructor</button>
        {active.map((i) => (
          <button key={i.id} type="button" className="chip" aria-pressed={who === i.id} onClick={() => setWho(i.id)}>
            {i.full_name}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <button type="button" className="btn btn-sm" aria-label="Previous week" disabled={week <= mondayOf(today)}
            onClick={() => { setWeek(addDays(week, -7)); setDay(null) }}>
            <Icon size={16} stroke={2}>{GLYPH.chevronLeft}</Icon>
          </button>
          <div className="flex-1 text-center text-sm font-semibold">{fmtDay(days[0]!)} – {fmtDay(days[6]!)}</div>
          <button type="button" className="btn btn-sm" aria-label="Next week" disabled={addDays(week, 7) > lastDay}
            onClick={() => { setWeek(addDays(week, 7)); setDay(null) }}>
            <Icon size={16} stroke={2}>{GLYPH.chevronRight}</Icon>
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 p-2">
          {days.map((d, i) => {
            const n = (byDay.get(d) ?? []).reduce((a, r) => a + r.slots.length, 0)
            const off = d < today || d > lastDay
            return (
              <button key={d} type="button" disabled={off} aria-pressed={day === d} onClick={() => setDay(d)}
                className={`flex flex-col items-center rounded-lg py-2 text-xs disabled:opacity-35 ${day === d ? 'bg-accent text-accent-ink' : 'hover:bg-surface-2'}`}>
                <span className={day === d ? '' : 'text-muted'}>{WD_SHORT[i]}</span>
                <span className="text-base font-semibold">{Number(d.slice(8))}</span>
                <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${off || loading ? 'bg-transparent' : n ? (day === d ? 'bg-accent-ink' : 'bg-accent') : 'bg-transparent'}`} />
              </button>
            )
          })}
        </div>
      </div>

      <h2 className="mb-2 mt-5 text-sm font-semibold text-ink-2">{fmtLongDay(day)}</h2>
      {loading ? <Loading /> : active.length === 0 ? (
        <Empty>No instructors are taking bookings yet.</Empty>
      ) : dayRows.length === 0 ? (
        <Empty>No free times this day. Try another day{who !== 'any' ? ' or another instructor' : ''}.</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {dayRows.map(({ instructor, slots }) => (
            <div key={instructor.id} className="card p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="font-semibold">{instructor.full_name}</span>
                <Pill tone="neutral">{TRANSMISSION_LABEL[instructor.transmission]}</Pill>
                {instructor.car && <span className="text-xs text-muted">{instructor.car}</span>}
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
                {slots.map((s) => (
                  <button key={s.label} type="button" className="btn btn-sm num font-semibold" onClick={() => setPicked(s)}>
                    {fmtTime(s.start)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {picked && (
        <ConfirmBooking slot={picked} instructor={active.find((i) => i.id === picked.instructorId)!}
          studentId={isAdmin ? studentId : undefined} studentName={forStudent?.full_name}
          defaultPickup={forStudent?.suburb ?? ''} needsStudent={isAdmin && !studentId}
          onClose={() => setPicked(null)}
          onDone={() => { setPicked(null); if (!isAdmin) navigate('/', { state: { booked: true } }) }} />
      )}
    </>
  )
}

function ConfirmBooking({ slot, instructor, studentId, studentName, defaultPickup, needsStudent, onClose, onDone }: {
  slot: Slot; instructor: Instructor; studentId?: string; studentName?: string; defaultPickup: string; needsStudent: boolean
  onClose: () => void; onDone: () => void
}) {
  const [pickup, setPickup] = useState(defaultPickup)
  const [notes, setNotes] = useState('')
  const book = useSave(
    () => api.bookLesson({ instructor: instructor.id, startsAt: slot.start, pickup, notes, student: studentId }),
    [['bookings']],
  )
  return (
    <Drawer title="Confirm lesson" sub={studentName ? `For ${studentName}` : undefined} onClose={onClose}
      onSubmit={() => book.mutate(undefined, { onSuccess: onDone })}
      footer={<>
        <button type="button" className="btn" onClick={onClose}>Back</button>
        <button className="btn btn-primary" disabled={book.isPending || needsStudent}>{book.isPending ? 'Booking…' : 'Book lesson'}</button>
      </>}>
      <ErrorBox error={book.error} />
      {needsStudent && <div className="rounded-lg border border-warn-line bg-warn-bg px-3 py-2 text-sm text-warn-ink">Choose the student at the top of the page first.</div>}
      <div className="rounded-xl bg-surface-2 p-4">
        <div className="text-lg font-semibold">{fmtLongDay(slot.start)}</div>
        <div className="num mt-0.5 text-ink-2">{fmtTime(slot.start)} – {fmtTime(slot.end)}</div>
        <div className="mt-3 flex items-center gap-2 text-sm text-ink-2">
          <Icon size={16}>{GLYPH.car}</Icon>{instructor.full_name}{instructor.car && <span className="text-muted">· {instructor.car}</span>}
        </div>
      </div>
      <Field label="Pick-up address" hint="Where should the instructor meet you?">
        <input className="field" value={pickup} onChange={(e) => setPickup(e.target.value)} required />
      </Field>
      <Field label="Notes for the instructor (optional)">
        <textarea className="field min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. practise reverse parking" />
      </Field>
    </Drawer>
  )
}
