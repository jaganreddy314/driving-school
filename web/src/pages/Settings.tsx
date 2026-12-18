import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DeleteButton, Drawer, ErrorBox, Field, Flash, Loading, PageHeader, Pill } from '../components/ui'
import { GLYPH, Icon } from '../components/Layout'
import { api, usePackages, useSave, useSettings } from '../lib/api'
import type { Package, Settings as S } from '../lib/types'

export default function Settings() {
  const { data, isLoading, error } = useSettings()
  if (isLoading || !data) return <><PageHeader title="Settings" /><ErrorBox error={error} /><Loading /></>
  return <SettingsForm initial={data} />
}

const blank = (v: string | null) => (v?.trim() ? v.trim() : null)

function SettingsForm({ initial }: { initial: S }) {
  const [f, setF] = useState<S>(initial)
  const [saved, setSaved] = useState(0)
  const save = useSave(() => api.saveSettings({
    ...f, phone: blank(f.phone), email: blank(f.email), tagline: blank(f.tagline), about: blank(f.about), areas: blank(f.areas), address: blank(f.address),
  }), [['settings']])
  const num = (k: keyof S) => (e: { target: { value: string } }) => setF({ ...f, [k]: Number(e.target.value) })
  const text = (k: keyof S) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  return (
    <>
      <PageHeader title="Settings" subtitle="Your school's details, website, rates and booking rules."
        action={<Link to="/site" className="btn"><Icon size={16}>{GLYPH.globe}</Icon>View website</Link>} />
      <div className="grid max-w-3xl gap-4">
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined, { onSuccess: () => setSaved(Date.now()) }) }}>
          <ErrorBox error={save.error} />
          <div className="card grid gap-3.5 p-5 desk:grid-cols-2">
            <h2 className="font-semibold desk:col-span-2">School &amp; website</h2>
            <div className="desk:col-span-2">
              <Field label="School name" hint="Shown on the website, the sign-in page and at the top of the app.">
                <input className="field" required value={f.school_name} onChange={text('school_name')} />
              </Field>
            </div>
            <div className="desk:col-span-2">
              <Field label="Headline" hint="The big line at the top of the website.">
                <input className="field" value={f.tagline ?? ''} onChange={text('tagline')} placeholder="Friendly, patient driving lessons" />
              </Field>
            </div>
            <div className="desk:col-span-2">
              <Field label="About the school" hint="A sentence or two under the headline.">
                <textarea className="field min-h-20" value={f.about ?? ''} onChange={text('about')} />
              </Field>
            </div>
            <Field label="Areas you cover" hint="e.g. Kedron, Chermside, Nundah and nearby suburbs">
              <input className="field" value={f.areas ?? ''} onChange={text('areas')} />
            </Field>
            <Field label="Office address (optional)"><input className="field" value={f.address ?? ''} onChange={text('address')} /></Field>
            <Field label="Phone" hint="On the website, and shown to students who need to change a lesson at short notice.">
              <input className="field" type="tel" value={f.phone ?? ''} onChange={text('phone')} />
            </Field>
            <Field label="Email"><input className="field" type="email" value={f.email ?? ''} onChange={text('email')} /></Field>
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
        <Rates />
      </div>
    </>
  )
}

/** The prices shown on the website. */
function Rates() {
  const { data, isLoading, error } = usePackages()
  const [editing, setEditing] = useState<Package | 'new' | null>(null)
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Rates</h2>
          <p className="text-[13px] text-muted">Your hourly rate and lesson packages, as shown on the website.</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setEditing('new')}><Icon size={14} stroke={2}>{GLYPH.plus}</Icon>Add rate</button>
      </div>
      <ErrorBox error={error} />
      {isLoading ? <Loading /> : (data ?? []).length === 0 ? <p className="text-sm text-muted">No rates yet.</p> : (
        <ul className="flex flex-col divide-y divide-line-2 rounded-lg border border-line">
          {data!.map((p) => (
            <li key={p.id} className={`flex items-center gap-3 px-3 py-2.5 ${p.active ? '' : 'opacity-55'}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {p.name}
                  {p.popular && <Pill tone="success">Most popular</Pill>}
                  {!p.active && <Pill tone="neutral">Hidden</Pill>}
                </div>
                <div className="text-[13px] text-muted">{p.lessons} lesson{p.lessons > 1 ? 's' : ''}{p.description && ` · ${p.description}`}</div>
              </div>
              <span className="num font-semibold">${Number(p.price).toFixed(2)}</span>
              <button type="button" className="btn btn-sm" onClick={() => setEditing(p)}>Edit</button>
            </li>
          ))}
        </ul>
      )}
      {editing && <RateDrawer p={editing === 'new' ? null : editing} nextSort={(data?.length ?? 0) + 1} onClose={() => setEditing(null)} />}
    </div>
  )
}

function RateDrawer({ p, nextSort, onClose }: { p: Package | null; nextSort: number; onClose: () => void }) {
  const [f, setF] = useState({
    name: p?.name ?? '', description: p?.description ?? '', lessons: p?.lessons ?? 1, price: p ? String(p.price) : '',
    popular: p?.popular ?? false, active: p?.active ?? true, sort: p?.sort ?? nextSort,
  })
  const save = useSave(async () => {
    const price = Number(f.price)
    if (!Number.isFinite(price) || price < 0) throw new Error('Enter a price, e.g. 75')
    await api.savePackage({ ...(p ? { id: p.id } : {}), ...f, price, description: f.description.trim() || null })
  }, [['packages']])
  const del = useSave(() => api.deletePackage(p!.id), [['packages']])
  return (
    <Drawer title={p ? 'Edit rate' : 'Add rate'} onClose={onClose} onSubmit={() => save.mutate(undefined, { onSuccess: onClose })}
      footer={<>
        {p && <span className="mr-auto"><DeleteButton busy={del.isPending} confirmLabel="Delete rate" onConfirm={() => del.mutate(undefined, { onSuccess: onClose })} /></span>}
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={save.isPending}>Save</button>
      </>}>
      <ErrorBox error={save.error || del.error} />
      <Field label="Name"><input className="field" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Single lesson" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price (AUD, incl. GST)">
          <input className="field num" inputMode="decimal" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="75" />
        </Field>
        <Field label="Number of lessons">
          <input className="field" type="number" min={1} max={100} value={f.lessons} onChange={(e) => setF({ ...f, lessons: Math.max(1, Number(e.target.value)) })} />
        </Field>
      </div>
      <Field label="Short description (optional)"><input className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Field label="Order on the page" hint="Lower numbers show first.">
        <input className="field" type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} />
      </Field>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={f.popular} onChange={(e) => setF({ ...f, popular: e.target.checked })} />
        Highlight as “Most popular”
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
        Show on the website
      </label>
    </Drawer>
  )
}
