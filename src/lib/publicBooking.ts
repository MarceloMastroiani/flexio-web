import { api } from './api'
import type {
  BookingVerificationRequest,
  BookingVerificationResponse,
  PublicAppointmentItem,
  VerifiedAppointment,
} from '../types'

export const VERIFICATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function isValidVerificationToken(token: string): boolean {
  return VERIFICATION_TOKEN_PATTERN.test(token)
}

export interface PublicAppointmentsResponse {
  items: PublicAppointmentItem[]
}

export function requestBookingVerification(payload: BookingVerificationRequest) {
  return api.post<BookingVerificationResponse>('/public/appointments', payload, false)
}

export function verifyAppointment(token: string) {
  return api.post<VerifiedAppointment>('/public/appointments/verify', { token }, false)
}

export function lookupAppointments(phone: string) {
  return api.get<PublicAppointmentsResponse>(
    `/public/appointments?phone=${encodeURIComponent(phone)}`,
    false,
  )
}

export function cancelAppointment(id: string, phone: string) {
  return api.post<{ id: string; status: string }>(
    `/public/appointments/${id}/cancel`,
    { phone },
    false,
  )
}
