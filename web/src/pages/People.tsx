import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookingPill, RequestPill } from '../components/status'
import { Drawer, Empty, ErrorBox, Field, Loading, PageHeader, Pill, SearchBox, Segmented } from '../components/ui'
import { Avatar } from '../components/Layout'
import { api, useMyBookings, useSave, useStudents } from '../lib/api'
import { useMe } from '../lib/me'
import { ago, fmtDay, fmtTime } from '../lib/time'
import { EXPERIENCE_LABEL, LICENCE_LABEL, type Profile, type Role, type Status } from '../lib/types'

/** Requests waiting for a decision, and everyone who has been approved or declined. */
export default function People({ mode }: { mode: 'requests' | 'students' }) {
  const [status, setStatus] = useState<Status>(mode === 'requests' ? 'pending' : 'approved')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Profile | null>(null)
  const { data, isLoading, error } = useStudents()
  const decide = useSave(({ id, status }: { id: string; status: Status }) => api.updateProfile(id, { status }), [['profiles']])

  const counts = { pending: 0, approved: 0, declined: 0 } as Record<Status, number>
  for (const p of data ?? []) counts[p.status]++
  const needle = q.trim().toLowerCase()
  const rows = (data ?? []).filter((p) => p.status === status)
    .filter((p) => !needle || [p.full_name, p.email, p.phone, p.suburb].some((v) => v?.toLowerCase().includes(needle)))

  return (
    <>
      <PageHeader title={mode === 'requests' ? 'Lesson requests' : 'Students'}
        subtitle={mode === 'requests'
          ? 'New people asking for lessons. Approving someone lets them sign in and book.'
          : 'Everyone with an account. Open a student to see their lessons or change their access.'} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented ariaLabel="Status" value={status} onChange={setStatus} options={[
          { value: 'pending', label: `Waiting (${counts.pending})` },
          { value: 'approved', label: `Approved (${counts.approved})` },
          { value: 'declined', label: `Declined (${counts.declined})` },
        ]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search name, email, phone" />
      </div>
      <ErrorBox error={error || decide.error} />

      {isLoading ? <Loading /> : rows.length === 0 ? (
        <Empty>{status === 'pending' ? 'No requests waiting. New ones appear here as soon as someone asks for lessons.' : 'Nobody here.'}</Empty>
      ) : (
        <div className="grid gap-3 desk:grid-cols-2">
          {rows.map((p) => (
            <div key={p.id} className="card flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <Avatar name={p.full_name || p.email} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{p.full_name || '(no name)'}</span>
                    {p.role === 'admin' && <Pill tone="info">Admin</Pill>}
                  </div>
                  <div className="truncate text-[13px] text-muted">{p.email}{p.phone && ` · ${p.phone}`}</div>
                </div>
                <span className="shrink-0 text-xs text-muted">{ago(p.created_at)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone="neutral">{LICENCE_LABEL[p.licence_type]}</Pill>
                {p.experience && <Pill tone="neutral">{EXPERIENCE_LABEL[p.experience] ?? p.experience}</Pill>}
                {p.suburb && <Pill tone="neutral">{p.suburb}</Pill>}
              </div>
              {(p.preferred_times || p.message) && (
                <div className="rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink-2">
                  {p.preferred_times && <div><span className="text-muted">Suits: </span>{p.preferred_times}</div>}
                  {p.message && <div className="mt-0.5 whitespace-pre-wrap">“{p.message}”</div>}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button className="btn btn-sm" onClick={() => setOpen(p)}>Open</button>
                {p.status !== 'declined' && p.role !== 'admin' && (
                  <button className="btn btn-sm btn-danger" disabled={decide.isPending} onClick={() => decide.mutate({ id: p.id, status: 'declined' })}>Decline</button>
                )}
                {p.status !== 'approved' && (
                  <button className="btn btn-sm btn-primary" disabled={decide.isPending} onClick={() => decide.mutate({ id: p.id, status: 'approved' })}>Approve</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {open && <StudentDrawer p={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function StudentDrawer({ p, onClose }: { p: Profile; onClose: () => void }) {
  const { me } = useMe()
  const [f, setF] = useState({ full_name: p.full_name, phone: p.phone ?? '', suburb: p.suburb ?? '', status: p.status, role: p.role, admin_note: p.admin_note ?? '' })
  const lessons = useMyBookings(p.id)
  const save = useSave(() => api.updateProfile(p.id, { ...f, phone: f.phone || null, suburb: f.suburb || null, admin_note: f.admin_note || null }), [['profiles'], ['profile']])
  return (
    <Drawer title={p.full_name || p.email} sub={<span className="flex items-center gap-2">{p.email} <RequestPill status={p.status} /></span>} onClose={onClose}
      onSubmit={() => save.mutate(undefined, { onSuccess: onClose })}
      footer={<>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={save.isPending}>Save</button>
      </>}>
      <ErrorBox error={save.error} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name"><input className="field" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        <Field label="Mobile"><input className="field" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Suburb"><input className="field" value={f.suburb} onChange={(e) => setF({ ...f, suburb: e.target.value })} /></Field>
        <Field label="Access">
          <select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Status })}>
            <option value="pending">Waiting</option><option value="approved">Approved — can book</option><option value="declined">Declined</option>
          </select>
        </Field>
        <Field label="Role" hint={p.id === me.id ? 'This is you.' : undefined}>
          <select className="field" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            <option value="student">Student</option><option value="admin">Admin</option>
          </select>
        </Field>
      </div>
      <Field label="Note" hint={f.status === 'declined' ? 'Shown to them on their screen.' : 'Only admins see this, unless declined.'}>
        <textarea className="field min-h-16" value={f.admin_note} onChange={(e) => setF({ ...f, admin_note: e.target.value })} />
      </Field>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-ink-2">Lessons</span>
          {p.status === 'approved' && <Link to="/book" className="text-[13px] font-medium text-accent">Book for them →</Link>}
        </div>
        {lessons.isLoading ? <Loading /> : (lessons.data ?? []).length === 0 ? <p className="text-sm text-muted">No lessons yet.</p> : (
          <ul className="flex flex-col divide-y divide-line-2 rounded-lg border border-line text-sm">
            {lessons.data!.map((b) => (
              <li key={b.id} className="flex items-center gap-2 px-3 py-2">
                <span className="num flex-1">{fmtDay(b.starts_at)} · {fmtTime(b.starts_at)} <span className="text-muted">· {b.instructor?.full_name}</span></span>
                <BookingPill status={b.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  )
}
