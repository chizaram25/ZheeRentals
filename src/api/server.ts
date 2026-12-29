import { ApiError, type Api } from './types.ts'

async function call(method: string, path: string, body?: unknown) {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: method === 'GET' ? undefined : { 'content-type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
  } catch {
    throw new ApiError(0, 'We could not reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.message ?? 'Something went wrong. Please try again.')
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
  busy: ({ date, time, duration, area }) => call('GET', `/busy?${new URLSearchParams({ date, time, duration, area })}`),
  bookings: () => call('GET', '/bookings'),
  book: (input) => call('POST', '/bookings', input),
  cancel: (number) => call('POST', `/bookings/${number}/cancel`),
}
