/**
 * Everything is shown in Brisbane time, whatever device the student uses.
 * Queensland has no daylight saving, so Brisbane is always UTC+10.
 */
export const TZ = 'Australia/Brisbane'
const OFFSET = '+10:00'

/** A Brisbane calendar date "2026-12-21" and clock time "09:30" → an instant. */
export const brisbane = (date: string, time: string) => new Date(`${date}T${time.slice(0, 5)}:00${OFFSET}`)

/** Today's date in Brisbane, "YYYY-MM-DD". */
export const todayISO = () => isoDate(new Date())

/** The Brisbane calendar date of an instant. */
export const isoDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)

/** Add days to a "YYYY-MM-DD" date. */
export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** ISO weekday of a date: 1 = Monday … 7 = Sunday. */
export const weekday = (iso: string) => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) + 1

/** The Monday on or before a date. */
export const mondayOf = (iso: string) => addDays(iso, 1 - weekday(iso))

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-AU', { timeZone: TZ, ...opts })
const timeF = fmt({ hour: 'numeric', minute: '2-digit', hour12: true })
const dayF = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
const longDayF = fmt({ weekday: 'long', day: 'numeric', month: 'long' })

/** "9:30 am" */
export const fmtTime = (d: Date | string) => timeF.format(new Date(d)).replace(/\s?([ap])\.?m\.?/i, ' $1m').toLowerCase()
/** "Mon 21 Dec" */
export const fmtDay = (d: Date | string) => dayF.format(typeof d === 'string' && d.length === 10 ? new Date(`${d}T12:00:00${OFFSET}`) : new Date(d))
/** "Monday 21 December" */
export const fmtLongDay = (d: Date | string) => longDayF.format(typeof d === 'string' && d.length === 10 ? new Date(`${d}T12:00:00${OFFSET}`) : new Date(d))
/** "08:00:00" → "8:00 am" */
export const fmtClock = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h! < 12 ? 'am' : 'pm'}`
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const WD_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Minutes since midnight for "HH:MM[:SS]". */
export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h! * 60 + m! }
export const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** "Yesterday" / "3 days ago" style, for when a request came in. */
export function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}
