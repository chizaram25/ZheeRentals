import { MAX_PHOTO_BYTES } from '../shared/company.ts'

const LONGEST = 1400

/** Shrinks a picture to a JPEG small enough to upload. This also drops hidden details, such as where it was taken. */
export async function shrink(file: File): Promise<string> {
  const picture = await createImageBitmap(file).catch(() => { throw new Error(`We could not open ${file.name}. Use a JPG or PNG photo.`) })
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const paint = canvas.getContext('2d')!
  paint.fillStyle = '#fff' // behind see-through PNGs
  paint.fillRect(0, 0, canvas.width, canvas.height)
  paint.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  for (const quality of [.82, .7, .55, .4]) {
    const url = canvas.toDataURL('image/jpeg', quality)
    if (url.length * 3 / 4 <= MAX_PHOTO_BYTES) return url
  }
  throw new Error(`${file.name} is too detailed to use. Try another photo.`)
}
