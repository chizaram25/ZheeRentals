import { serverApi } from './server.ts'
import type { Api } from './types.ts'

export { ApiError, nobody, type Api, type Profile } from './types.ts'

/** `npm run build:preview` makes a version that runs without the server. */
export const isPreview = import.meta.env.VITE_PREVIEW === '1'
// Imported only there, so the real site does not carry the sample photos.
export const api: Api = import.meta.env.VITE_PREVIEW === '1' ? (await import('./browser.ts')).browserApi : serverApi
