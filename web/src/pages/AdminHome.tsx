import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, ErrorBox, Kpi, KPI_GRID, Loading, PageHeader } from '../components/ui'
import { api, useBookings, useInstructors, useSave, useStudents } from '../lib/api'
import { useMe } from '../lib/me'
import { addDays, ago, brisbane, fmtLongDay, mondayOf, todayISO } from '../lib/time'
import { LICENCE_LABEL, type BookingWithNames } from '../lib/types'
import { BookingDrawer, LessonRow } from './Schedule'

export default function AdminHome() {
  const { me } = useMe()
  const today = todayISO()
  const week = mondayOf(today)
  const people = useStudents()
  const instructors = useInstructors()
  const wk = useBookings(brisbane(week, '00:00').toISOString(), brisbane(addDays(week, 7), '00:00').toISOString())
  const upcoming = useBookings(brisbane(today, '00:00').toISOString(), brisbane(addDays(today, 2), '00:00').toISOString())
  const approve = useSave((id: string) => api.updateProfile(id, { status: 'approved' }), [['profiles']])
  const [open, setOpen] = useState<BookingWithNames | null>(null)

  const pending = (people.data ?? []).filter((p) => p.status === 'pending')
  const students = (people.data ?? []).filter((p) => p.status === 'approved' && p.role === 'student')
  const live = (b: BookingWithNames) => b.status !== 'cancelled'
  const todays = (upcoming.data ?? []).filter((b) => live(b) && b.starts_at < brisbane(addDays(today, 1), '00:00').toISOString())
  const tomorrows = (upcoming.data ?? []).filter((b) => live(b) && !todays.includes(b))
  const noInstructors = instructors.data && instructors.data.filter((i) => i.active).length === 0

  return (
    <>
      <PageHeader title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}${me.full_name ? `, ${me.full_name.split(' ')[0]}` : ''}`}
        subtitle={fmtLongDay(today)} />
      <ErrorBox error={people.error || wk.error || approve.error} />

      {noInstructors && (
        <div className="mb-4 rounded-lg border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn-ink">
          Add an instructor and their weekly hours so approved students can start booking. <Link to="/instructors" className="font-semibold underline">Add instructor →</Link>
        </div>
      )}

      <div className={`${KPI_GRID} mb-6`}>
        <Kpi label="Waiting requests" value={String(pending.length)} note={pending.length ? `oldest ${ago(pending[pending.length - 1]!.created_at)}` : 'all caught up'} to="/requests" tone={pending.length ? 'bad' : undefined} />
        <Kpi label="Lessons today" value={String(todays.length)} note={`${tomorrows.length} tomorrow`} to="/schedule" />
        <Kpi label="This week" value={String((wk.data ?? []).filter(live).length)} note={`${(wk.data ?? []).filter((b) => b.status === 'completed').length} completed`} to="/schedule" />
        <Kpi label="Students" value={String(students.length)} note={`${instructors.data?.filter((i) => i.active).length ?? 0} instructors`} to="/students" />
      </div>

      <div className="grid gap-6 desk:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink-2">Today</h2>
          {upcoming.isLoading ? <Loading /> : todays.length === 0 ? <Empty>No lessons today.</Empty> : (
            <div className="card divide-y divide-line-2 overflow-hidden">{todays.map((b) => <LessonRow key={b.id} b={b} onOpen={() => setOpen(b)} />)}</div>
          )}
          {tomorrows.length > 0 && <>
            <h2 className="mb-2 mt-5 text-sm font-semibold text-ink-2">Tomorrow</h2>
            <div className="card divide-y divide-line-2 overflow-hidden">{tomorrows.map((b) => <LessonRow key={b.id} b={b} onOpen={() => setOpen(b)} />)}</div>
          </>}
        </section>
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-2">New requests</h2>
            <Link to="/requests" className="text-[13px] font-medium text-accent">See all →</Link>
          </div>
          {people.isLoading ? <Loading /> : pending.length === 0 ? <Empty>No requests waiting.</Empty> : (
            <div className="card divide-y divide-line-2 overflow-hidden">
              {pending.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{p.full_name || p.email}</div>
                    <div className="truncate text-[13px] text-muted">{LICENCE_LABEL[p.licence_type]}{p.suburb && ` · ${p.suburb}`} · {ago(p.created_at)}</div>
                  </div>
                  <button className="btn btn-sm btn-primary" disabled={approve.isPending} onClick={() => approve.mutate(p.id)}>Approve</button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      {open && <BookingDrawer b={open} onClose={() => setOpen(null)} />}
    </>
  )
}
