import { useState } from 'react'
import { ErrorBox, Field, Flash, PageHeader } from '../components/ui'
import { api, useSave } from '../lib/api'
import { useMe } from '../lib/me'
import { supabase } from '../lib/supabase'

export default function Account() {
  const { me } = useMe()
  const [f, setF] = useState({ full_name: me.full_name, phone: me.phone ?? '', suburb: me.suburb ?? '' })
  const [saved, setSaved] = useState(0)
  const save = useSave(() => api.updateProfile(me.id, f), [['profile']])
  const [pw, setPw] = useState('')
  const [pwSaved, setPwSaved] = useState(0)
  const [pwErr, setPwErr] = useState<unknown>(null)

  return (
    <>
      <PageHeader title="Your account" subtitle={me.email} />
      <div className="grid gap-4 desk:grid-cols-2">
        <form className="card flex flex-col gap-3.5 p-5" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined, { onSuccess: () => setSaved(Date.now()) }) }}>
          <h2 className="font-semibold">Your details</h2>
          <ErrorBox error={save.error} />
          <Field label="Full name"><input className="field" required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
          <Field label="Mobile"><input className="field" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Suburb / usual pick-up"><input className="field" value={f.suburb} onChange={(e) => setF({ ...f, suburb: e.target.value })} /></Field>
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" disabled={save.isPending}>Save</button>
            <Flash signal={saved} />
          </div>
        </form>
        <form className="card flex flex-col gap-3.5 p-5" onSubmit={async (e) => {
          e.preventDefault()
          setPwErr(null)
          if (pw.length < 8) return setPwErr(new Error('8 characters or more, please.'))
          const { error } = await supabase.auth.updateUser({ password: pw })
          if (error) setPwErr(error); else { setPw(''); setPwSaved(Date.now()) }
        }}>
          <h2 className="font-semibold">Change password</h2>
          <ErrorBox error={pwErr} />
          <Field label="New password"><input className="field" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <div className="flex items-center gap-3">
            <button className="btn">Update password</button>
            <Flash signal={pwSaved}>Password changed</Flash>
          </div>
        </form>
      </div>
      <button className="btn btn-danger mt-6 desk:hidden" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </>
  )
}
