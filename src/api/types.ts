import type { Booking, BookingInput, Slot, User } from '../../shared/booking.ts'

export interface Profile { user: User | null; favourites: string[] }

export interface Api {
  me(): Promise<Profile>
  signUp(input: { name: string; email: string; password: string }): Promise<Profile>
  signIn(input: { email: string; password: string }): Promise<Profile>
  signOut(): Promise<void>
  rename(name: string): Promise<Profile>
  changePassword(current: string, next: string): Promise<void>
  deleteAccount(password: string): Promise<void>
  setFavourite(carId: string, on: boolean): Promise<void>
  /** Cars already taken in the city that `area` is in. */
  busy(slot: Slot & { area: string }): Promise<string[]>
  bookings(): Promise<Booking[]>
  book(input: BookingInput): Promise<Booking>
  cancel(number: string): Promise<Booking>
}

/** An error with a message that is safe to show to the visitor. */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
