import { dominantColor } from './core'

export interface Logo {
  url: string
  /** The logo's main colour, when it has one. */
  color: string | null
}

const MAX_BYTES = 1_000_000
const SAMPLE_SIZE = 64

/** Reads a logo in the browser. Nothing is uploaded. Errors carry a message for the user. */
export async function readLogo(file: File): Promise<Logo> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file, such as a PNG or SVG.')
  if (file.size > MAX_BYTES) throw new Error('Choose an image smaller than 1 MB.')

  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('This file could not be read.'))
    reader.readAsDataURL(file)
  })
  const image = new Image()
  image.src = url
  await image.decode().catch(() => {
    throw new Error('This image could not be opened.')
  })

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SAMPLE_SIZE
  const context = canvas.getContext('2d')
  context?.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  const pixels = context?.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data
  return { url, color: pixels ? dominantColor(pixels) : null }
}
