import { Pill, type PillTone } from './ui'
import type { BookingStatus, Status } from '../lib/types'

const REQ: Record<Status, [PillTone, string]> = {
  pending: ['warn', 'Waiting for approval'],
  approved: ['success', 'Approved'],
  declined: ['danger', 'Declined'],
}
export const RequestPill = ({ status }: { status: Status }) => <Pill tone={REQ[status][0]}>{REQ[status][1]}</Pill>

const BOOK: Record<BookingStatus, [PillTone, string]> = {
  booked: ['info', 'Booked'],
  completed: ['success', 'Completed'],
  cancelled: ['neutral', 'Cancelled'],
  no_show: ['danger', 'No-show'],
}
export const BookingPill = ({ status }: { status: BookingStatus }) => <Pill tone={BOOK[status][0]}>{BOOK[status][1]}</Pill>
