import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { check, supabase } from './supabase'
import type { Availability, Booking, BookingWithNames, Busy, Instructor, Package, Profile, PublicInstructor, Settings, Status, TimeOff } from './types'

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: async () => check(await supabase.from('settings').select('*').single()) as Settings,
    staleTime: 5 * 60_000,
  })
}

/** Rates for the website. Admins also get the hidden ones back. */
export function usePackages() {
  return useQuery({
    queryKey: ['packages'],
    queryFn: async () => check(await supabase.from('packages').select('*').order('sort').order('price')) as Package[],
  })
}

/** Active instructors and their weekly hours, readable without signing in. */
export function usePublicInstructors() {
  return useQuery({
    queryKey: ['public_instructors'],
    queryFn: async () => check(await supabase.rpc('public_instructors')) as PublicInstructor[],
  })
}

export function useProfile(id?: string) {
  return useQuery({
    queryKey: ['profile', id],
    enabled: Boolean(id),
    queryFn: async () => check(await supabase.from('profiles').select('*').eq('id', id!).single()) as Profile,
  })
}

export function useStudents(status?: Status) {
  return useQuery({
    queryKey: ['profiles', status ?? 'all'],
    queryFn: async () => {
      let q = supabase.from('profiles').select('*').order('created_at', { ascending: false })
      if (status) q = q.eq('status', status)
      return check(await q) as Profile[]
    },
  })
}

export function useInstructors() {
  return useQuery({
    queryKey: ['instructors'],
    queryFn: async () => check(await supabase.from('instructors').select('*').order('full_name')) as Instructor[],
  })
}

export function useAvailability() {
  return useQuery({
    queryKey: ['availability'],
    queryFn: async () => check(await supabase.from('availability').select('*').order('weekday').order('start_time')) as Availability[],
  })
}

export function useTimeOff() {
  return useQuery({
    queryKey: ['time_off'],
    queryFn: async () => check(await supabase.from('time_off').select('*').order('starts_on')) as TimeOff[],
  })
}

const BOOKING_SELECT = '*, instructor:instructors(full_name, car, phone), student:profiles(full_name, phone, email, suburb)'

/** Bookings between two instants. Students only ever get their own back (RLS). */
export function useBookings(from: string, to: string, opts: { studentId?: string } = {}) {
  return useQuery({
    queryKey: ['bookings', from, to, opts.studentId ?? 'all'],
    queryFn: async () => {
      let q = supabase.from('bookings').select(BOOKING_SELECT).gte('starts_at', from).lt('starts_at', to).order('starts_at')
      if (opts.studentId) q = q.eq('student_id', opts.studentId)
      return check(await q) as unknown as BookingWithNames[]
    },
  })
}

/** A student's lessons, newest first after upcoming. */
export function useMyBookings(studentId?: string) {
  return useQuery({
    queryKey: ['bookings', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async () =>
      check(await supabase.from('bookings').select(BOOKING_SELECT).eq('student_id', studentId!).order('starts_at', { ascending: false }).limit(200)) as unknown as BookingWithNames[],
  })
}

/** Taken times for every instructor, without names. */
export function useBusy(from: string, to: string) {
  return useQuery({
    queryKey: ['bookings', 'busy', from, to],
    queryFn: async () => check(await supabase.rpc('busy_slots', { p_from: from, p_to: to })) as Busy[],
  })
}

/** A mutation that refreshes the listed query keys when it succeeds. */
export function useSave<A, R = unknown>(fn: (a: A) => Promise<R>, keys: string[][]) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k }))),
  })
}

export const api = {
  async bookLesson(a: { instructor: string; startsAt: Date; pickup?: string; notes?: string; student?: string }) {
    return check(await supabase.rpc('book_lesson', {
      p_instructor: a.instructor, p_starts_at: a.startsAt.toISOString(),
      p_pickup: a.pickup ?? null, p_notes: a.notes ?? null, p_student: a.student ?? null,
    })) as Booking
  },
  async cancelBooking(id: string) {
    return check(await supabase.rpc('cancel_booking', { p_booking: id })) as Booking
  },
  async setBookingStatus(id: string, status: Booking['status']) {
    check(await supabase.from('bookings').update({ status }).eq('id', id))
  },
  async updateProfile(id: string, patch: Partial<Profile>) {
    check(await supabase.from('profiles').update(patch).eq('id', id))
  },
  async saveInstructor(i: Partial<Instructor>) {
    if (i.id) return check(await supabase.from('instructors').update(i).eq('id', i.id).select().single()) as Instructor
    return check(await supabase.from('instructors').insert(i).select().single()) as Instructor
  },
  async deleteInstructor(id: string) {
    check(await supabase.from('instructors').delete().eq('id', id))
  },
  /** Replace an instructor's weekly hours with these. */
  async setAvailability(instructorId: string, rows: Omit<Availability, 'id' | 'instructor_id'>[]) {
    check(await supabase.from('availability').delete().eq('instructor_id', instructorId))
    if (rows.length) check(await supabase.from('availability').insert(rows.map((r) => ({ ...r, instructor_id: instructorId }))))
  },
  async addTimeOff(t: Omit<TimeOff, 'id'>) {
    check(await supabase.from('time_off').insert(t))
  },
  async deleteTimeOff(id: string) {
    check(await supabase.from('time_off').delete().eq('id', id))
  },
  async savePackage(p: Partial<Package>) {
    if (p.id) check(await supabase.from('packages').update(p).eq('id', p.id))
    else check(await supabase.from('packages').insert(p))
  },
  async deletePackage(id: string) {
    check(await supabase.from('packages').delete().eq('id', id))
  },
  async saveSettings(s: Partial<Settings>) {
    check(await supabase.from('settings').update({ ...s, updated_at: new Date().toISOString() }).eq('id', true))
  },
}
