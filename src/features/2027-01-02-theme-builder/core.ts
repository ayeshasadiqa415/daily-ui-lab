import { atLightness, contrast, fixContrast, parseHex, toHex, toOklab, type Rgb } from '../2026-12-28-contrast-fixer/core'

export const TOKENS = [
  'background', 'surface', 'border', 'text', 'muted', 'primary', 'primary-hover', 'on-primary', 'link',
] as const
export type Token = (typeof TOKENS)[number]
export type Mode = 'light' | 'dark'
export type Palette = Record<Token, string>

export const RADII = [
  { label: 'Square', value: 0 },
  { label: 'Soft', value: 8 },
  { label: 'Round', value: 16 },
]

export interface Theme {
  light: Palette
  dark: Palette
  /** What was changed to keep the brand colour usable. */
  notes: string[]
}

/** Oklab lightness of the neutral tokens. */
const NEUTRALS: Record<Mode, Record<'background' | 'surface' | 'border' | 'text' | 'muted', number>> = {
  light: { background: 0.975, surface: 1, border: 0.88, text: 0.25, muted: 0.5 },
  dark: { background: 0.18, surface: 0.23, border: 0.36, text: 0.94, muted: 0.75 },
}

const TINT = 0.012
const HOVER_SHIFT = 0.06

const rgb = (hex: string): Rgb => parseHex(hex)!

function readable(color: string, backgrounds: string[], target: number): string {
  return backgrounds.reduce((current, bg) => fixContrast(rgb(current), rgb(bg), target)?.color ?? current, color)
}

function buildPalette(brand: string, mode: Mode): Palette {
  const [, a, b] = toOklab(rgb(brand))
  const tint = Math.min(1, TINT / (Math.hypot(a, b) || 1))
  const neutral = (level: number): string => toHex(atLightness([level, a * tint, b * tint], level))
  const levels = NEUTRALS[mode]
  const background = neutral(levels.background)
  const surface = neutral(levels.surface)

  // Buttons need 3:1 against the page to be seen, and links need 4.5:1 to be read.
  const primary = readable(brand, [background, surface], 3)
  const whiteRatio = contrast(rgb(primary), [1, 1, 1])
  const onPrimary = whiteRatio >= 4.5 || whiteRatio >= contrast(rgb(primary), [0, 0, 0]) ? '#ffffff' : '#000000'
  // Hover moves away from the label colour, so the label only gets easier to read.
  const primaryLab = toOklab(rgb(primary))
  const shifted = primaryLab[0] + (onPrimary === '#ffffff' ? -HOVER_SHIFT : HOVER_SHIFT)

  return {
    background,
    surface,
    border: neutral(levels.border),
    text: neutral(levels.text),
    muted: neutral(levels.muted),
    primary,
    'primary-hover': toHex(atLightness(primaryLab, Math.min(1, Math.max(0, shifted)))),
    'on-primary': onPrimary,
    link: readable(brand, [background, surface], 4.5),
  }
}

/** #RRGGBB in lower case, which is the only form a colour picker accepts. */
export function normalizeHex(color: string): string | null {
  const parsed = parseHex(color)
  return parsed && toHex(parsed)
}

/** Builds both themes, or returns null when the colour is not a hex value. */
export function buildTheme(brandColor: string): Theme | null {
  const brand = normalizeHex(brandColor)
  if (!brand) return null
  const light = buildPalette(brand, 'light')
  const dark = buildPalette(brand, 'dark')
  const notes = Object.entries({ light, dark })
    .filter(([, palette]) => palette.primary !== brand)
    .map(([mode, palette]) => `${brand} has too little contrast on the ${mode} theme, so buttons there use ${palette.primary}.`)
  return { light, dark, notes }
}

export const cssVars = (palette: Palette, radius: number): Record<string, string> => ({
  ...Object.fromEntries(TOKENS.map((token) => [`--brand-${token}`, palette[token]])),
  '--brand-radius': `${radius}px`,
})

export function toCss(theme: Theme, radius: number): string {
  const lines = (vars: Record<string, string>, indent: string): string =>
    Object.entries(vars).map(([name, value]) => `${indent}${name}: ${value};`).join('\n')
  const { '--brand-radius': _shared, ...dark } = cssVars(theme.dark, radius)
  return [
    ':root {',
    '  color-scheme: light dark;',
    lines(cssVars(theme.light, radius), '  '),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '  :root {',
    lines(dark, '    '),
    '  }',
    '}',
  ].join('\n')
}

/** The most common strong colour in RGBA pixels. Greys and see-through pixels do not count. */
export function dominantColor(pixels: ArrayLike<number>): string | null {
  const bins = new Map<number, { count: number; sum: Rgb }>()
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b, alpha] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]
    if (alpha < 128 || Math.max(r, g, b) - Math.min(r, g, b) < 40) continue
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const bin = bins.get(key) ?? { count: 0, sum: [0, 0, 0] }
    bin.count++
    bin.sum = [bin.sum[0] + r, bin.sum[1] + g, bin.sum[2] + b]
    bins.set(key, bin)
  }
  const top = [...bins.values()].sort((x, y) => y.count - x.count)[0]
  return top ? toHex(top.sum.map((c) => c / top.count / 255) as Rgb) : null
}
