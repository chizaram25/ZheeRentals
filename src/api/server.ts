import { seenAs } from '../../shared/company.ts'
import { ApiError, type Api } from './types.ts'

async function call(method: string, path: string, body?: unknown) {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      keepalive: path === '/draft', // so the last change still arrives when the page is closed
      headers: method === 'GET' ? undefined : { 'content-type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
  } catch {
    throw new ApiError(0, 'We could not reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.message ?? 'The site could not reach its server. Please try again in a minute.')
  // A page instead of data means the site is not connected to its server.
  if (data === null) throw new ApiError(502, 'The site could not reach its server. Please try again in a minute.')
  return data
}

export const serverApi: Api = {
  me: () => call('GET', '/me'),
  signUp: (input) => call('POST', '/signup', input),
  signIn: (input) => call('POST', '/login', input),
  signOut: () => call('POST', '/logout'),
  rename: (name) => call('PUT', '/me', { name }),
  changePassword: (current, next) => call('PUT', '/me/password', { current, next }),
  deleteAccount: (password) => call('POST', '/me/delete', { password }),
  setFavourite: (id, on) => call('PUT', `/favourites/${id}`, { on }),
  saveDraft: (draft) => call('PUT', '/draft', draft),
  busy: ({ date, time, duration }) => call('GET', `/busy?${new URLSearchParams({ date, time, duration })}`),
  bookings: () => call('GET', '/bookings'),
  book: (input) => call('POST', '/bookings', input),
  cancel: (number) => call('POST', `/bookings/${number}/cancel`),
  catalog: () => call('GET', '/catalog'),
  garage: () => call('GET', '/company'),
  saveCompany: (input) => call('PUT', '/company', input),
  saveCar: (input, id) => (id ? call('PUT', `/company/cars/${id}`, input) : call('POST', '/company/cars', input)),
  hideCar: (id, hidden) => call('POST', `/company/cars/${id}/hidden`, { hidden }),
  deleteCar: (id) => call('POST', `/company/cars/${id}/delete`),
  applicants: () => call('GET', '/owner/companies'),
  saveProof: (input) => call('PUT', '/company/proof', input),
  review: (company, change) => call('PUT', `/owner/companies/${company.id}`, { ...change, seen: seenAs(company) }),
  checkCar: (car, checked) => call('PUT', `/owner/cars/${car.id}`, { checked, plate: car.plate }),
}
