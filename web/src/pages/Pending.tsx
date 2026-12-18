import { Branding, Centered } from '../components/Auth'
import { RequestPill } from '../components/status'
import { useMe } from '../lib/me'
import { useSettings } from '../lib/api'
import { supabase } from '../lib/supabase'
import { EXPERIENCE_LABEL, LICENCE_LABEL } from '../lib/types'
import { ago } from '../lib/time'

/** What someone sees after requesting lessons, until an admin approves them. */
export default function Pending() {
  const { me } = useMe()
  const s = useSettings().data
  const declined = me.status === 'declined'
  return (
    <Centered wide>
      <Branding />
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Hi {me.full_name.split(' ')[0] || 'there'}</h2>
        <RequestPill status={me.status} />
      </div>
      {declined ? (
        <p className="text-sm text-ink-2">
          Sorry — the school isn’t able to take your booking request right now.
          {me.admin_note && <> They said: <i>“{me.admin_note}”</i></>}
        </p>
      ) : (
        <p className="text-sm text-ink-2">
          Your lesson request is with the school. Once it’s approved you’ll be able to see when instructors are free and book
          your lessons here. There’s nothing else you need to do — just check back soon.
        </p>
      )}
      {(s?.phone || s?.email) && (
        <p className="mt-2 text-sm text-muted">
          Questions? {s.phone && <>Call <a className="font-medium text-accent" href={`tel:${s.phone}`}>{s.phone}</a></>}
          {s.phone && s.email && ' or '}
          {s.email && <>email <a className="font-medium text-accent" href={`mailto:${s.email}`}>{s.email}</a></>}.
        </p>
      )}

      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-surface-2 p-4 text-sm">
        <dt className="text-muted">Requested</dt><dd>{ago(me.created_at)}</dd>
        <dt className="text-muted">Email</dt><dd className="truncate">{me.email}</dd>
        {me.phone && <><dt className="text-muted">Mobile</dt><dd>{me.phone}</dd></>}
        <dt className="text-muted">Car</dt><dd>{LICENCE_LABEL[me.licence_type]}</dd>
        {me.experience && <><dt className="text-muted">Experience</dt><dd>{EXPERIENCE_LABEL[me.experience] ?? me.experience}</dd></>}
        {me.preferred_times && <><dt className="text-muted">Suits you</dt><dd>{me.preferred_times}</dd></>}
      </dl>

      <button className="btn mt-5 w-full" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </Centered>
  )
}
