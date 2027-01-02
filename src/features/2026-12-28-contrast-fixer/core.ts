export type Rgb = [number, number, number]

export interface Fix {
  color: string
  ratio: number
  changed: boolean
}

export const TARGETS = [
  { label: 'AA large text (3:1)', value: 3 },
  { label: 'AA (4.5:1)', value: 4.5 },
  { label: 'AAA (7:1)', value: 7 },
]

const STEP = 0.002

/** Accepts #rgb or #rrggbb, with or without the hash. Channels are 0 to 1. */
export function parseHex(input: string): Rgb | null {
  let hex = input.trim().replace(/^#/, '')
  if (/^[\da-f]{3}$/i.test(hex)) hex = hex.replace(/./g, '$&$&')
  if (!/^[\da-f]{6}$/i.test(hex)) return null
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb
}

export const toHex = (rgb: Rgb): string =>
  '#' + rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

// Oklab conversion matrices: https://bottosson.github.io/posts/oklab/
export function toOklab(rgb: Rgb): Rgb {
  const [r, g, b] = rgb.map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToLinear([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const inGamut = (rgb: Rgb): boolean => rgb.every((c) => c >= -0.0001 && c <= 1.0001)

/** Same hue at a new lightness, giving up only as much chroma as sRGB requires. */
export function atLightness([, a, b]: Rgb, lightness: number): Rgb {
  const scaled = (k: number): Rgb => oklabToLinear([lightness, a * k, b * k])
  let keep = 1
  if (!inGamut(scaled(1))) {
    let tooMuch = 1
    keep = 0
    for (let i = 0; i < 16; i++) {
      const mid = (keep + tooMuch) / 2
      if (inGamut(scaled(mid))) keep = mid
      else tooMuch = mid
    }
  }
  return scaled(keep).map((c) => toGamma(Math.min(1, Math.max(0, c)))) as Rgb
}

/**
 * Walks lightness outwards from the original in both directions and returns the
 * first colour that passes. Returns null when even black and white fail.
 */
export function fixContrast(text: Rgb, background: Rgb, target: number): Fix | null {
  const original = contrast(text, background)
  if (original >= target) return { color: toHex(text), ratio: original, changed: false }

  const lab = toOklab(text)
  for (let i = 1; i <= Math.ceil(1 / STEP); i++) {
    const passing = [lab[0] - i * STEP, lab[0] + i * STEP]
      .map((lightness) => {
        // Measure the rounded hex, since that is the colour people will paste.
        const color = toHex(atLightness(lab, Math.min(1, Math.max(0, lightness))))
        return { color, ratio: contrast(parseHex(color)!, background), changed: true }
      })
      .filter((candidate) => candidate.ratio >= target)
      .sort((x, y) => y.ratio - x.ratio)
    if (passing.length > 0) return passing[0]
  }
  return null
}

/** Rounds down so that a failing 4.499 is never shown as 4.5. */
export const formatRatio = (ratio: number): string => `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`
