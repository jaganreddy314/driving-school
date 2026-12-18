import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useMe } from '../lib/me'
import { useSettings, useStudents } from '../lib/api'

/** Lucide icons, drawn from their own paths so the app needs no icon library. */
export const Icon = ({ size = 18, stroke = 1.8, children }: { size?: number; stroke?: number; children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
    {children}
  </svg>
)

export const GLYPH = {
  dashboard: <><rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></>,
  calendar: <><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  calendarPlus: <><path d="M8 2v4M16 2v4M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8M3 10h18M16 19h6M19 16v6" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
  people: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  car: <><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /></>,
  wheel: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="2" /><path d="M14 12h8M2 12h8M12 14v8" /></>,
  settings: <><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></>,
  user: <><circle cx="12" cy="8" r="5" /><path d="M20 21a8 8 0 0 0-16 0" /></>,
  moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></>,
  plus: <><path d="M5 12h14" /><path d="M12 5v14" /></>,
  logOut: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />,
  pin: <><path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  globe: <><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" /></>,
}

interface NavItem { to: string; label: string; glyph: ReactNode; end?: boolean; badge?: ReactNode }

function PendingBadge() {
  const n = useStudents('pending').data?.length ?? 0
  if (!n) return null
  return <span className="ml-auto min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-5 text-accent-ink">{n}</span>
}

function useNav() {
  const { isAdmin } = useMe()
  if (isAdmin) {
    const groups: [string, NavItem[]][] = [
      ['Overview', [
        { to: '/', label: 'Dashboard', end: true, glyph: GLYPH.dashboard },
        { to: '/schedule', label: 'Schedule', glyph: GLYPH.calendar },
        { to: '/book', label: 'Book a lesson', glyph: GLYPH.calendarPlus },
      ]],
      ['People', [
        { to: '/requests', label: 'Requests', glyph: GLYPH.inbox, badge: <PendingBadge /> },
        { to: '/students', label: 'Students', glyph: GLYPH.people },
      ]],
      ['Manage', [
        { to: '/instructors', label: 'Instructors', glyph: GLYPH.car },
        { to: '/settings', label: 'Settings', glyph: GLYPH.settings },
        { to: '/site', label: 'Website', glyph: GLYPH.globe },
      ]],
    ]
    const tabs: NavItem[] = [
      { to: '/', label: 'Home', end: true, glyph: GLYPH.dashboard },
      { to: '/schedule', label: 'Schedule', glyph: GLYPH.calendar },
      { to: '/requests', label: 'Requests', glyph: GLYPH.inbox, badge: <PendingBadge /> },
      { to: '/instructors', label: 'Instructors', glyph: GLYPH.car },
    ]
    return { groups, tabs, more: [groups[1]![1][1]!, groups[2]![1][1]!, groups[2]![1][2]!] }
  }
  const groups: [string, NavItem[]][] = [
    ['Lessons', [
      { to: '/', label: 'My lessons', end: true, glyph: GLYPH.calendar },
      { to: '/book', label: 'Book a lesson', glyph: GLYPH.calendarPlus },
      { to: '/instructors', label: 'Instructors', glyph: GLYPH.car },
      { to: '/site', label: 'School website', glyph: GLYPH.globe },
    ]],
  ]
  const tabs: NavItem[] = [
    { to: '/', label: 'Lessons', end: true, glyph: GLYPH.calendar },
    { to: '/instructors', label: 'Instructors', glyph: GLYPH.car },
  ]
  return { groups, tabs, more: [groups[0]![1][3]!] }
}

function SchoolTile() {
  return <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" className="h-[30px] w-[30px] shrink-0 rounded-lg" />
}

function SchoolName({ compact }: { compact?: boolean }) {
  const name = useSettings().data?.school_name ?? 'Driving School'
  const { isAdmin } = useMe()
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <SchoolTile />
      <div className="min-w-0 flex-1">
        <div className={`truncate font-semibold ${compact ? 'text-[15px]' : 'text-sm'}`}>{name}</div>
        {!compact && <div className="text-xs text-muted">{isAdmin ? 'Admin' : 'Student'}</div>}
      </div>
    </div>
  )
}

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? '')
  const isDark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
  const toggle = () => {
    const next = isDark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('theme', next) } catch { /* private mode */ }
    setTheme(next)
  }
  return { isDark, toggle }
}

function ThemeButton({ className }: { className: string }) {
  const { isDark, toggle } = useTheme()
  return (
    <button type="button" onClick={toggle} aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`grid shrink-0 place-items-center border border-line bg-surface text-ink-2 hover:bg-surface-2 ${className}`}>
      <Icon size={15} stroke={2}>{isDark ? GLYPH.sun : GLYPH.moon}</Icon>
    </button>
  )
}

export const Avatar = ({ name, size }: { name?: string; size: number }) => (
  <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-accent-tint text-[13px] font-semibold text-accent">
    {(name?.trim()?.[0] ?? '?').toUpperCase()}
  </span>
)

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium ${isActive ? 'bg-accent-tint text-accent' : 'text-ink-2 hover:bg-surface-2'}`

const GroupLabel = ({ children, first }: { children: ReactNode; first?: boolean }) => (
  <div className={`px-2.5 pb-1 text-[11px] font-medium uppercase tracking-[0.04em] text-faint ${first ? 'pt-2' : 'pt-3.5'}`}>{children}</div>
)

function Sidebar() {
  const { me } = useMe()
  const { groups } = useNav()
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col gap-1 overflow-y-auto border-r border-line bg-surface px-3 py-4 desk:flex print:!hidden">
      <div className="px-2 pb-3.5 pt-1.5"><SchoolName /></div>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {groups.map(([label, items], i) => (
          <div key={label} className="flex flex-col gap-1">
            <GroupLabel first={i === 0}>{label}</GroupLabel>
            {items.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={navClass}><Icon>{n.glyph}</Icon>{n.label}{n.badge}</NavLink>)}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 border-t border-line px-1.5 pt-3">
        <Avatar name={me.full_name || me.email} size={32} />
        <div className="min-w-0 flex-1">
          <NavLink to="/account" className="block truncate text-[13px] font-medium hover:text-accent" title="Your account">{me.full_name || me.email}</NavLink>
          <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
        <ThemeButton className="h-8 w-8 rounded-lg" />
      </div>
    </aside>
  )
}

/** A panel that rises from the bottom of a phone screen. */
function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <>
      <div className="fixed inset-0 z-40 bg-[rgba(16,24,40,0.4)]" onClick={onClose} />
      <div role="dialog" aria-modal="true"
        className="fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+8px)] z-41 rounded-2xl bg-surface p-2 shadow-[0_-8px_32px_rgba(16,24,40,0.2)]">
        <div className="mx-auto mb-2 mt-1 h-1 w-9 rounded-sm bg-input-line" />
        {children}
        <button type="button" onClick={onClose} className="mt-1 h-12 w-full rounded-xl bg-surface-2 text-[15px] font-semibold text-ink-2">Cancel</button>
      </div>
    </>
  )
}

const sheetRow = 'flex w-full items-center gap-3.5 rounded-xl p-3 text-left hover:bg-hover'

function PhoneChrome() {
  const { me } = useMe()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [sheet, setSheet] = useState(false)
  useEffect(() => setSheet(false), [pathname])
  const { tabs, more } = useNav()
  const half = Math.ceil(tabs.length / 2)

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-line bg-surface/95 px-4 pb-2.5 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur-md desk:hidden print:!hidden">
        <SchoolName compact />
        <ThemeButton className="h-9 w-9 rounded-[10px]" />
        <button type="button" aria-label="Account and more" onClick={() => setSheet(true)} className="rounded-full">
          <Avatar name={me.full_name || me.email} size={36} />
        </button>
      </header>

      <nav aria-label="Main" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}
        className="fixed inset-x-0 bottom-0 z-30 grid items-end border-t border-line bg-surface/95 px-1 pb-[calc(env(safe-area-inset-bottom)+6px)] pt-1.5 backdrop-blur-md desk:hidden print:!hidden">
        {tabs.slice(0, half).map((t) => <Tab key={t.to} {...t} />)}
        <div className="flex justify-center">
          <button type="button" aria-label="Book a lesson" onClick={() => navigate('/book')}
            className="-mt-[22px] grid h-[52px] w-[52px] place-items-center rounded-full border-4 border-page bg-accent text-accent-ink shadow-[0_6px_16px_rgba(15,118,110,0.35)]">
            <Icon size={24} stroke={2.4}>{GLYPH.plus}</Icon>
          </button>
        </div>
        {tabs.slice(half).map((t) => <Tab key={t.to} {...t} />)}
      </nav>

      <Sheet open={sheet} onClose={() => setSheet(false)}>
        <button type="button" onClick={() => navigate('/account')} className="flex w-full items-center gap-3 rounded-xl px-3 pb-3 pt-1 text-left">
          <Avatar name={me.full_name || me.email} size={36} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{me.full_name || me.email}</span>
            <span className="block text-xs text-muted">Your details and password</span>
          </span>
        </button>
        {more.map((m) => (
          <button key={m.to} type="button" onClick={() => navigate(m.to)} className={`${sheetRow} font-medium text-ink-2`}>
            <Icon size={20}>{m.glyph}</Icon><span className="flex-1 text-[15px]">{m.label}</span>
          </button>
        ))}
        <button type="button" onClick={() => supabase.auth.signOut()} className={`${sheetRow} font-medium text-bad`}>
          <Icon size={20}>{GLYPH.logOut}</Icon><span className="text-[15px]">Sign out</span>
        </button>
      </Sheet>
    </>
  )
}

function Tab({ to, label, glyph, end, badge }: NavItem) {
  return (
    <NavLink to={to} end={end}
      className={({ isActive }) => `relative flex flex-col items-center gap-[3px] py-1.5 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-muted'}`}>
      <Icon size={22}>{glyph}</Icon>
      {label}
      {badge && <span className="absolute right-[18%] top-0">{badge}</span>}
    </NavLink>
  )
}

export function Layout() {
  return (
    <div className="min-h-dvh desk:grid desk:grid-cols-[232px_minmax(0,1fr)] print:block">
      <Sidebar />
      <PhoneChrome />
      <main className="mx-auto w-full min-w-0 max-w-[1280px] px-4 pb-[calc(env(safe-area-inset-bottom)+96px)] pt-4 desk:px-8 desk:pb-10 desk:pt-7">
        <Outlet />
      </main>
    </div>
  )
}
