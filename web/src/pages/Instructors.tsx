import { useState } from 'react'
import { DeleteButton, Drawer, Empty, ErrorBox, Field, Loading, PageHeader, Pill } from '../components/ui'
import { GLYPH, Icon, Avatar } from '../components/Layout'
import { api, useAvailability, useInstructors, useSave, useTimeOff } from '../lib/api'
import { useMe } from '../lib/me'
import { hoursSummary } from '../lib/slots'
import { fmtClock, fmtDay, todayISO, WD_SHORT, WEEKDAYS } from '../lib/time'
import { TRANSMISSION_LABEL, type Availability, type Instructor, type TimeOff, type Transmission } from '../lib/types'

export default function Instructors() {
  const { isAdmin } = useMe()
  const instructors = useInstructors()
  const availability = useAvailability()
  const timeOff = useTimeOff()
  const [editing, setEditing] = useState<Instructor | 'new' | null>(null)
  const list = (instructors.data ?? []).filter((i) => isAdmin || i.active)
  const today = todayISO()

  return (
    <>
      <PageHeader title="Instructors"
        subtitle={isAdmin ? 'Who teaches, in which car, and the hours they take lessons.' : 'When each instructor takes lessons.'}
        action={isAdmin && <button className="btn btn-primary" onClick={() => setEditing('new')}><Icon size={16} stroke={2}>{GLYPH.plus}</Icon>Add instructor</button>} />
      <ErrorBox error={instructors.error} />
      {instructors.isLoading ? <Loading /> : list.length === 0 ? (
        <Empty>{isAdmin ? 'No instructors yet. Add your first one to open up bookings.' : 'No instructors are listed yet.'}</Empty>
      ) : (
        <div className="grid gap-3 desk:grid-cols-2">
          {list.map((i) => {
            const hours = hoursSummary((availability.data ?? []).filter((a) => a.instructor_id === i.id))
            const away = (timeOff.data ?? []).filter((t) => t.instructor_id === i.id && t.ends_on >= today)
            return (
              <div key={i.id} className={`card flex flex-col gap-3 p-4 ${i.active ? '' : 'opacity-60'}`}>
                <div className="flex items-start gap-3">
                  <Avatar name={i.full_name} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{i.full_name}</span>
                      <Pill tone="neutral">{TRANSMISSION_LABEL[i.transmission]}</Pill>
                      {!i.active && <Pill tone="warn">Not taking bookings</Pill>}
                    </div>
                    {i.car && <div className="mt-0.5 text-[13px] text-muted">{i.car}</div>}
                  </div>
                  {isAdmin && <button className="btn btn-sm" onClick={() => setEditing(i)}>Edit</button>}
                </div>
                {i.bio && <p className="text-sm text-ink-2">{i.bio}</p>}
                <div className="rounded-lg bg-surface-2 px-3 py-2 text-[13px]">
                  {hours.length === 0 ? <span className="text-muted">No hours set yet.</span> : hours.map((h) => (
                    <div key={h.hours} className="flex justify-between gap-3">
                      <span className="text-ink-2">{h.days.map((d) => WD_SHORT[d - 1]).join(', ')}</span>
                      <span className="num font-medium">{fmtClock(h.hours.split('–')[0]!)} – {fmtClock(h.hours.split('–')[1]!)}</span>
                    </div>
                  ))}
                </div>
                {away.length > 0 && (
                  <div className="text-[13px] text-warn-ink">
                    Away: {away.map((t) => t.starts_on === t.ends_on ? fmtDay(t.starts_on) : `${fmtDay(t.starts_on)} – ${fmtDay(t.ends_on)}`).join(' · ')}
                  </div>
                )}
                {isAdmin && (i.phone || i.email) && (
                  <div className="flex flex-wrap gap-x-4 text-[13px] text-muted">
                    {i.phone && <a className="hover:text-accent" href={`tel:${i.phone}`}>{i.phone}</a>}
                    {i.email && <a className="hover:text-accent" href={`mailto:${i.email}`}>{i.email}</a>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {editing && (
        <InstructorDrawer instructor={editing === 'new' ? null : editing}
          hours={editing === 'new' ? [] : (availability.data ?? []).filter((a) => a.instructor_id === editing.id)}
          timeOff={editing === 'new' ? [] : (timeOff.data ?? []).filter((t) => t.instructor_id === editing.id)}
          onClose={() => setEditing(null)} />
      )}
    </>
  )
}

interface Row { weekday: number; start_time: string; end_time: string }

const DEFAULT_HOURS: Row[] = [1, 2, 3, 4, 5].map((d) => ({ weekday: d, start_time: '08:00', end_time: '17:00' }))

function InstructorDrawer({ instructor, hours, timeOff, onClose }: {
  instructor: Instructor | null; hours: Availability[]; timeOff: TimeOff[]; onClose: () => void
}) {
  const [f, setF] = useState({
    full_name: instructor?.full_name ?? '', phone: instructor?.phone ?? '', email: instructor?.email ?? '',
    car: instructor?.car ?? '', transmission: (instructor?.transmission ?? 'auto') as Transmission, bio: instructor?.bio ?? '',
    active: instructor?.active ?? true,
  })
  const [rows, setRows] = useState<Row[]>(() => instructor
    ? hours.map((h) => ({ weekday: h.weekday, start_time: h.start_time.slice(0, 5), end_time: h.end_time.slice(0, 5) }))
    : DEFAULT_HOURS)
  const [error, setError] = useState<unknown>(null)

  const save = useSave(async () => {
    for (const r of rows) if (r.end_time <= r.start_time) throw new Error(`${WEEKDAYS[r.weekday - 1]}: finish time must be after the start.`)
    const saved = await api.saveInstructor({ ...(instructor ? { id: instructor.id } : {}), ...f, phone: f.phone || null, email: f.email || null, car: f.car || null, bio: f.bio || null })
    await api.setAvailability(saved.id, rows)
  }, [['instructors'], ['availability'], ['public_instructors']])
  const remove = useSave(() => api.deleteInstructor(instructor!.id), [['instructors'], ['availability'], ['time_off'], ['public_instructors']])

  const setRow = (idx: number, patch: Partial<Row>) => setRows(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)))

  return (
    <Drawer title={instructor ? `Edit ${instructor.full_name}` : 'Add instructor'} onClose={onClose}
      onSubmit={() => { setError(null); save.mutate(undefined, { onSuccess: onClose, onError: setError }) }}
      footer={<>
        {instructor && <span className="mr-auto"><DeleteButton label="Delete" confirmLabel="Delete instructor" busy={remove.isPending}
          onConfirm={() => remove.mutate(undefined, { onSuccess: onClose, onError: (e) => setError(new Error(
            e.message.includes('foreign key') ? 'This instructor has lessons on record. Untick "Taking bookings" instead.' : e.message)) })} /></span>}
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
      </>}>
      <ErrorBox error={error} />
      <Field label="Name"><input className="field" required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mobile"><input className="field" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Email"><input className="field" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Car"><input className="field" placeholder="e.g. Toyota Corolla" value={f.car} onChange={(e) => setF({ ...f, car: e.target.value })} /></Field>
        <Field label="Teaches">
          <select className="field" value={f.transmission} onChange={(e) => setF({ ...f, transmission: e.target.value as Transmission })}>
            <option value="auto">Automatic</option><option value="manual">Manual</option><option value="both">Auto &amp; manual</option>
          </select>
        </Field>
      </div>
      <Field label="About (shown to students)"><textarea className="field min-h-16" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
        Taking bookings
      </label>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-ink-2">Weekly hours</span>
          <span className="text-xs text-muted">Brisbane time</span>
        </div>
        <div className="flex flex-col divide-y divide-line-2 rounded-lg border border-line">
          {WEEKDAYS.map((name, idx) => {
            const wd = idx + 1
            const mine = rows.map((r, i) => [r, i] as const).filter(([r]) => r.weekday === wd)
            return (
              <div key={wd} className="flex items-start gap-2 px-3 py-2">
                <label className="flex w-20 shrink-0 items-center gap-2 pt-2 text-[13px] font-medium">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={mine.length > 0}
                    onChange={(e) => setRows(e.target.checked ? [...rows, { weekday: wd, start_time: '08:00', end_time: '17:00' }] : rows.filter((r) => r.weekday !== wd))} />
                  {name.slice(0, 3)}
                </label>
                <div className="flex flex-1 flex-col gap-1.5">
                  {mine.length === 0 && <span className="pt-2 text-[13px] text-faint">Not working</span>}
                  {mine.map(([r, i], n) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <input type="time" step={900} className="field !px-2 !py-1.5" value={r.start_time} onChange={(e) => setRow(i, { start_time: e.target.value })} aria-label={`${name} start`} />
                      <span className="text-muted">–</span>
                      <input type="time" step={900} className="field !px-2 !py-1.5" value={r.end_time} onChange={(e) => setRow(i, { end_time: e.target.value })} aria-label={`${name} finish`} />
                      {n === mine.length - 1
                        ? <button type="button" className="btn btn-sm !px-2" title="Add another block (e.g. after lunch)" aria-label={`Add block on ${name}`}
                            onClick={() => setRows([...rows, { weekday: wd, start_time: r.end_time, end_time: r.end_time < '20:00' ? '20:00' : '23:00' }])}>+</button>
                        : <span className="w-[34px]" />}
                      {mine.length > 1 && <button type="button" className="btn btn-sm btn-danger !px-2" aria-label="Remove block" onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button>}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {instructor ? <TimeOffEditor instructorId={instructor.id} list={timeOff} /> : (
        <p className="text-xs text-muted">Save first, then you can add days off.</p>
      )}
    </Drawer>
  )
}

function TimeOffEditor({ instructorId, list }: { instructorId: string; list: TimeOff[] }) {
  const today = todayISO()
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [reason, setReason] = useState('')
  const add = useSave(() => api.addTimeOff({ instructor_id: instructorId, starts_on: from, ends_on: to < from ? from : to, reason: reason || null }), [['time_off']])
  const del = useSave((id: string) => api.deleteTimeOff(id), [['time_off']])
  const upcoming = list.filter((t) => t.ends_on >= today)
  return (
    <div>
      <div className="mb-2 text-[13px] font-semibold text-ink-2">Days off</div>
      <ErrorBox error={add.error || del.error} />
      {upcoming.length > 0 && (
        <ul className="mb-2 flex flex-col divide-y divide-line-2 rounded-lg border border-line text-sm">
          {upcoming.map((t) => (
            <li key={t.id} className="flex items-center gap-2 px-3 py-2">
              <span className="flex-1">{t.starts_on === t.ends_on ? fmtDay(t.starts_on) : `${fmtDay(t.starts_on)} – ${fmtDay(t.ends_on)}`}{t.reason && <span className="text-muted"> · {t.reason}</span>}</span>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => del.mutate(t.id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        <input type="date" className="field" value={from} min={today} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value) }} aria-label="First day off" />
        <input type="date" className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Last day off" />
        <input className="field col-span-2" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <button type="button" className="btn btn-sm mt-2" disabled={add.isPending} onClick={() => add.mutate(undefined, { onSuccess: () => setReason('') })}>Add days off</button>
      <p className="mt-1 text-xs text-muted">Lessons already booked on these days stay booked — check the Schedule.</p>
    </div>
  )
}
