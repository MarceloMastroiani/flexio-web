import type { AppointmentStatus } from '../types'

export const MAX_APPOINTMENT_SLOTS = 5

export const ALLOWED_STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ['CONFIRMED', 'COMPLETED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function isFinalStatus(status: AppointmentStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[status].length === 0
}

export function nextStatusOptions(status: AppointmentStatus): AppointmentStatus[] {
  return [status, ...ALLOWED_STATUS_TRANSITIONS[status]]
}

export function isExtendableStatus(status: AppointmentStatus): boolean {
  return status === 'PENDING' || status === 'CONFIRMED'
}
