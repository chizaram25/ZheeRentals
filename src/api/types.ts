import type { Booking, BookingInput, Draft, Slot, User } from '../../shared/booking.ts'
import type { Applicant, CarInput, Catalog, CheckId, CompanyInput, Garage, OwnCar, OwnCompany, Proof } from '../../shared/company.ts'

/** `draft` is the booking they have started. `company` is the name of the rental company the person runs, if any. `owner` may approve companies. */
export interface Profile { user: User | null; favourites: string[]; company: string | null; owner: boolean; draft: Draft | null }
export const nobody: Profile = { user: null, favourites: [], company: null, owner: false, draft: null }

export interface Api {
  me(): Promise<Profile>
  signUp(input: { name: string; email: string; password: string }): Promise<Profile>
  signIn(input: { email: string; password: string }): Promise<Profile>
  signOut(): Promise<void>
  rename(name: string): Promise<Profile>
  changePassword(current: string, next: string): Promise<void>
  deleteAccount(password: string): Promise<void>
  setFavourite(carId: string, on: boolean): Promise<void>
  saveDraft(draft: Draft): Promise<void>
  busy(slot: Slot): Promise<string[]>
  bookings(): Promise<Booking[]>
  /** `seen` is the total the visitor agreed to. */
  book(input: BookingInput & { seen: number }): Promise<Booking>
  cancel(number: string): Promise<Booking>
  /** Every company and car, with the cities, prices and offers. */
  catalog(): Promise<Catalog>
  garage(): Promise<Garage>
  saveCompany(input: CompanyInput): Promise<Garage>
  /** Adds a car, or changes the one with this id. */
  saveCar(input: CarInput, id?: string): Promise<void>
  hideCar(id: string, hidden: boolean): Promise<void>
  deleteCar(id: string): Promise<void>
  applicants(): Promise<Applicant[]>
  saveProof(input: Proof): Promise<void>
  /** The site owner's checks. */
  review(company: OwnCompany, change: { checks?: CheckId[]; note?: string; status?: 'live' | 'paused' }): Promise<void>
  checkCar(car: OwnCar, checked: boolean): Promise<void>
}

/** An error with a message that is safe to show to the visitor. */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
