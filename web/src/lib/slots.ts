import type { Availability, Busy, Instructor, Settings, TimeOff } from './types'
import { brisbane, fromMin, toMin, weekday } from './time'

export interface Slot {
  instructorId: string
  date: string // Brisbane date
  start: Date
  end: Date
  label: string // "09:00"
}

/**
 * The lesson times an instructor can still take on a day: their weekly hours, cut into
 * lesson-length steps, minus days off, taken times and anything too soon or too far ahead.
 * The database checks all of this again when a lesson is booked.
 */
export function freeSlots(args: {
  date: string
  instructor: Instructor
  availability: Availability[]
  timeOff: TimeOff[]
  busy: Busy[]
  settings: Settings
  now?: Date
  ignoreNotice?: boolean
}): Slot[] {
  const { date, instructor, availability, timeOff, busy, settings } = args
  const now = args.now ?? new Date()
  if (!instructor.active) return []
  if (timeOff.some((t) => t.instructor_id === instructor.id && t.starts_on <= date && date <= t.ends_on)) return []

  const len = settings.lesson_minutes
  const earliest = args.ignoreNotice ? now.getTime() : now.getTime() + settings.min_notice_hours * 3600_000
  const latest = now.getTime() + settings.max_advance_days * 86400_000
  const taken = busy.filter((b) => b.instructor_id === instructor.id)
    .map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()] as const)

  const out: Slot[] = []
  const wd = weekday(date)
  for (const a of availability) {
    if (a.instructor_id !== instructor.id || a.weekday !== wd) continue
    for (let m = toMin(a.start_time); m + len <= toMin(a.end_time); m += len) {
      const label = fromMin(m)
      const start = brisbane(date, label)
      const end = new Date(start.getTime() + len * 60_000)
      const s = start.getTime(), e = end.getTime()
      if (s < earliest || (!args.ignoreNotice && s > latest)) continue
      if (taken.some(([bs, be]) => bs < e && be > s)) continue
      out.push({ instructorId: instructor.id, date, start, end, label })
    }
  }
  return out.sort((x, y) => x.start.getTime() - y.start.getTime())
}

/** "Mon–Fri 8:00 am – 5:00 pm" style summary lines for an instructor's week. */
export function hoursSummary(rows: Availability[]) {
  const by = new Map<string, number[]>()
  for (const r of rows) {
    const k = `${r.start_time.slice(0, 5)}–${r.end_time.slice(0, 5)}`
    by.set(k, [...(by.get(k) ?? []), r.weekday])
  }
  return [...by.entries()].map(([hours, days]) => ({ hours, days: days.sort() }))
}
