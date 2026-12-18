import { useState } from 'react'
import { ErrorBox, Field, Flash, Loading, PageHeader } from '../components/ui'
import { api, useSave, useSettings } from '../lib/api'
import type { Settings as S } from '../lib/types'

export default function Settings() {
  const { data, isLoading, error } = useSettings()
  if (isLoading || !data) return <><PageHeader title="Settings" /><ErrorBox error={error} /><Loading /></>
  return <SettingsForm initial={data} />
}

function SettingsForm({ initial }: { initial: S }) {
  const [f, setF] = useState<S>(initial)
  const [saved, setSaved] = useState(0)
  const save = useSave(() => api.saveSettings({ ...f, phone: f.phone || null, email: f.email || null }), [['settings']])
  const num = (k: keyof S) => (e: { target: { value: string } }) => setF({ ...f, [k]: Number(e.target.value) })

  return (
    <>
      <PageHeader title="Settings" subtitle="Your school's details and booking rules." />
      <form className="grid max-w-3xl gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined, { onSuccess: () => setSaved(Date.now()) }) }}>
        <ErrorBox error={save.error} />
        <div className="card grid gap-3.5 p-5 desk:grid-cols-2">
          <h2 className="font-semibold desk:col-span-2">School</h2>
          <div className="desk:col-span-2">
            <Field label="School name" hint="Shown on the sign-in page and at the top of the app.">
              <input className="field" required value={f.school_name} onChange={(e) => setF({ ...f, school_name: e.target.value })} />
            </Field>
          </div>
          <Field label="Phone" hint="Students see this if they need to change a lesson at short notice.">
            <input className="field" type="tel" value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="Email"><input className="field" type="email" value={f.email ?? ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>
        <div className="card grid gap-3.5 p-5 desk:grid-cols-2">
          <h2 className="font-semibold desk:col-span-2">Booking rules</h2>
          <Field label="Lesson length (minutes)">
            <select className="field" value={f.lesson_minutes} onChange={num('lesson_minutes')}>
              {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </Field>
          <Field label="Book at least (hours ahead)" hint="Stops last-minute bookings.">
            <input className="field" type="number" min={0} max={168} value={f.min_notice_hours} onChange={num('min_notice_hours')} />
          </Field>
          <Field label="Book up to (days ahead)">
            <input className="field" type="number" min={1} max={365} value={f.max_advance_days} onChange={num('max_advance_days')} />
          </Field>
          <Field label="Students can cancel up to (hours before)" hint="After that they have to call you.">
            <input className="field" type="number" min={0} max={168} value={f.cancel_notice_hours} onChange={num('cancel_notice_hours')} />
          </Field>
          <p className="text-xs text-muted desk:col-span-2">Admins can book and cancel any time, whatever these say. Changing the lesson length doesn’t move lessons already booked.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" disabled={save.isPending}>Save settings</button>
          <Flash signal={saved} />
        </div>
      </form>
    </>
  )
}
