export type Role = 'student' | 'admin'
export type Status = 'pending' | 'approved' | 'declined'
export type Licence = 'auto' | 'manual'
export type Transmission = 'auto' | 'manual' | 'both'
export type BookingStatus = 'booked' | 'completed' | 'cancelled' | 'no_show'

export interface Profile {
  id: string
  email: string
  full_name: string
  phone: string | null
  suburb: string | null
  role: Role
  status: Status
  licence_type: Licence
  experience: string | null
  preferred_times: string | null
  message: string | null
  admin_note: string | null
  decided_at: string | null
  created_at: string
}

export interface Settings {
  id: boolean
  school_name: string
  phone: string | null
  email: string | null
  lesson_minutes: number
  min_notice_hours: number
  max_advance_days: number
  cancel_notice_hours: number
  tagline: string | null
  about: string | null
  areas: string | null
  address: string | null
}

export interface Package {
  id: string
  name: string
  description: string | null
  lessons: number
  price: number
  popular: boolean
  sort: number
  active: boolean
}

/** What the public website shows about an instructor: no contact details. */
export interface PublicInstructor {
  id: string
  full_name: string
  car: string | null
  transmission: Transmission
  bio: string | null
  hours: { weekday: number; start: string; end: string }[]
}

export interface Instructor {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  car: string | null
  transmission: Transmission
  bio: string | null
  active: boolean
  created_at: string
}

export interface Availability {
  id: string
  instructor_id: string
  weekday: number // 1 = Monday … 7 = Sunday
  start_time: string // "08:00:00"
  end_time: string
}

export interface TimeOff {
  id: string
  instructor_id: string
  starts_on: string
  ends_on: string
  reason: string | null
}

export interface Booking {
  id: string
  student_id: string
  instructor_id: string
  starts_at: string
  ends_at: string
  status: BookingStatus
  pickup: string | null
  notes: string | null
  created_at: string
  cancelled_at: string | null
}

export interface BookingWithNames extends Booking {
  instructor: Pick<Instructor, 'full_name' | 'car' | 'phone'> | null
  student: Pick<Profile, 'full_name' | 'phone' | 'email' | 'suburb'> | null
}

export interface Busy { instructor_id: string; starts_at: string; ends_at: string }

export const LICENCE_LABEL: Record<Licence, string> = { auto: 'Automatic', manual: 'Manual' }
export const TRANSMISSION_LABEL: Record<Transmission, string> = { auto: 'Automatic', manual: 'Manual', both: 'Auto & manual' }
export const EXPERIENCE_LABEL: Record<string, string> = {
  none: 'Never driven',
  some: 'Some driving',
  'test-ready': 'Nearly test ready',
}
