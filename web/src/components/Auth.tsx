import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import Landing from '../pages/Landing'
import { supabase } from '../lib/supabase'
import { useSettings } from '../lib/api'
import { ErrorBox, Field, Loading, Segmented } from './ui'

/**
 * Signed out: sign in, or request lessons (which creates an account that an admin
 * then approves). Signed in: hands the session on.
 */
export function AuthGate({ children }: { children: (session: Session) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <Loading />
  if (!session)
    return (
      <Routes>
        <Route index element={<Landing />} />
        <Route path="login" element={<SignedOut initial="signin" />} />
        <Route path="request" element={<SignedOut initial="request" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  if (recovering) return <ChooseNewPassword onDone={() => setRecovering(false)} />
  return <>{children(session)}</>
}

export function Branding({ sub }: { sub?: string }) {
  const name = useSettings().data?.school_name ?? 'Driving School'
  return (
    <div className="mb-5 flex items-center gap-2.5">
      <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" className="h-9 w-9 rounded-lg" />
      <div>
        <h1 className="text-xl font-bold leading-tight">{name}</h1>
        <p className="text-sm text-muted">{sub ?? 'Driving lessons'}</p>
      </div>
    </div>
  )
}

const redirectTo = () => window.location.origin + import.meta.env.BASE_URL

type Mode = 'signin' | 'request' | 'reset'

function SignedOut({ initial }: { initial: Mode }) {
  const [mode, setMode] = useState<Mode>(initial)
  return (
    <Centered wide={mode === 'request'} back>
      <Branding sub={mode === 'request' ? 'Request driving lessons' : undefined} />
      {mode !== 'reset' && (
        <div className="mb-4">
          <Segmented ariaLabel="Sign in or request lessons" value={mode} onChange={setMode}
            options={[{ value: 'signin', label: 'Sign in' }, { value: 'request', label: 'Request lessons' }]} />
        </div>
      )}
      {mode === 'signin' && <SignIn onReset={() => setMode('reset')} />}
      {mode === 'request' && <RequestForm />}
      {mode === 'reset' && <Reset onBack={() => setMode('signin')} />}
    </Centered>
  )
}

function SignIn({ onReset }: { onReset: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  return (
    <form onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true); setError(null)
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
      setBusy(false)
      if (error) setError(new Error(
        error.message === 'Invalid login credentials' ? 'That email and password don’t match.'
          : error.message === 'Email not confirmed' ? 'Please confirm your email first — open the link we sent you.'
          : error.message))
    }}>
      <ErrorBox error={error} />
      <label className="label" htmlFor="email">Email</label>
      <input id="email" type="email" required autoComplete="username" className="field" value={email}
        onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      <div className="mt-3">
        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" required autoComplete="current-password" className="field"
          value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
      </div>
      <button className="btn btn-primary mt-4 w-full" disabled={busy}>{busy ? 'Just a moment…' : 'Sign in'}</button>
      <div className="mt-4 border-t border-line pt-3 text-sm">
        <button type="button" className="font-medium text-accent" onClick={onReset}>Forgot your password?</button>
      </div>
    </form>
  )
}

/** A lesson request is a sign-up: the details ride along as metadata and land in profiles. */
function RequestForm() {
  const [f, setF] = useState({
    full_name: '', email: '', phone: '', suburb: '', licence_type: 'auto', experience: 'none', preferred_times: '', message: '', password: '',
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [sent, setSent] = useState(false)

  if (sent)
    return (
      <div>
        <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-accent-tint text-xl text-accent">✓</div>
        <h2 className="font-semibold">Request sent — thank you!</h2>
        <p className="mt-1 text-sm text-ink-2">
          We’ve emailed <b>{f.email.trim().toLowerCase()}</b> a link to confirm your address. Once you’ve confirmed it,
          the school will look over your request. When you’re approved you can sign in and book lessons straight away.
        </p>
      </div>
    )

  return (
    <form className="flex flex-col gap-3.5" onSubmit={async (e) => {
      e.preventDefault()
      if (f.password.length < 8) return setError(new Error('Choose a password of 8 characters or more.'))
      setBusy(true); setError(null)
      const { password, email, ...meta } = f
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(), password,
        options: { emailRedirectTo: redirectTo(), data: Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, v.trim()])) },
      })
      setBusy(false)
      if (error) return setError(error)
      // Supabase answers an address that already has an account with a user that has no identities.
      if (data.user && data.user.identities?.length === 0) return setError(new Error('That email already has an account. Sign in instead.'))
      if (!data.session) setSent(true)
    }}>
      <ErrorBox error={error} />
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Full name"><input className="field" required value={f.full_name} onChange={set('full_name')} autoComplete="name" /></Field>
        <Field label="Mobile"><input className="field" required type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="04xx xxx xxx" /></Field>
        <Field label="Email"><input className="field" required type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
        <Field label="Suburb (for pick-up)"><input className="field" value={f.suburb} onChange={set('suburb')} /></Field>
        <Field label="Car type">
          <select className="field" value={f.licence_type} onChange={set('licence_type')}>
            <option value="auto">Automatic</option>
            <option value="manual">Manual</option>
          </select>
        </Field>
        <Field label="Experience">
          <select className="field" value={f.experience} onChange={set('experience')}>
            <option value="none">Never driven</option>
            <option value="some">Some driving</option>
            <option value="test-ready">Nearly test ready</option>
          </select>
        </Field>
      </div>
      <Field label="When suits you?" hint="e.g. weekday afternoons, Saturday mornings">
        <input className="field" value={f.preferred_times} onChange={set('preferred_times')} />
      </Field>
      <Field label="Anything else we should know? (optional)">
        <textarea className="field min-h-20" value={f.message} onChange={set('message')} />
      </Field>
      <Field label="Choose a password" hint="You’ll use this to sign in and book once you’re approved. 8 characters or more.">
        <input className="field" type="password" required autoComplete="new-password" value={f.password} onChange={set('password')} />
      </Field>
      <button className="btn btn-primary mt-1 w-full" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
    </form>
  )
}

function Reset({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<unknown>(null)
  if (sent)
    return (
      <>
        <p className="text-ink-2">A link to choose a new password is on its way to <b>{email.trim().toLowerCase()}</b>.</p>
        <button className="btn mt-5 w-full" onClick={onBack}>Back to sign in</button>
      </>
    )
  return (
    <form onSubmit={async (e) => {
      e.preventDefault()
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: redirectTo() })
      if (error) setError(error); else setSent(true)
    }}>
      <h2 className="mb-3 font-semibold">Reset your password</h2>
      <ErrorBox error={error} />
      <label className="label" htmlFor="remail">Email</label>
      <input id="remail" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="btn btn-primary mt-4 w-full">Send reset link</button>
      <button type="button" className="mt-4 text-sm font-medium text-accent" onClick={onBack}>← Back to sign in</button>
    </form>
  )
}

function ChooseNewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  return (
    <Centered>
      <Branding />
      <h2 className="mb-3 font-semibold">Choose a new password</h2>
      <form onSubmit={async (e) => {
        e.preventDefault()
        if (password.length < 8) return setError(new Error('8 characters or more, please.'))
        setBusy(true)
        const { error } = await supabase.auth.updateUser({ password })
        setBusy(false)
        if (error) setError(error); else onDone()
      }}>
        <ErrorBox error={error} />
        <input type="password" required autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn btn-primary mt-4 w-full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
      </form>
    </Centered>
  )
}

export function Centered({ children, wide, back }: { children: ReactNode; wide?: boolean; back?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 py-8">
      <div className={`card w-full p-6 ${wide ? 'max-w-lg' : 'max-w-sm'}`}>{children}</div>
      {back && <Link to="/" className="text-sm font-medium text-muted hover:text-accent">← Back to the website</Link>}
    </div>
  )
}
