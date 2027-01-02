import { describe, expect, it } from 'vitest'
import { contrast, parseHex } from '../2026-12-28-contrast-fixer/core'
import { buildTheme, dominantColor, toCss, TOKENS } from './core'

const ratio = (a: string, b: string) => contrast(parseHex(a)!, parseHex(b)!)
const BRANDS = ['#3b5bdb', '#ffd43b', '#e03131', '#0ca678', '#ffffff', '#000000', '#777777', '#f8f9fa', '#1a1a2e', '#ff00ff', '#00ffff']

describe('buildTheme', () => {
  it.each(BRANDS)('%s gives readable light and dark themes', (brand) => {
    const theme = buildTheme(brand)!
    for (const palette of [theme.light, theme.dark]) {
      for (const page of [palette.background, palette.surface]) {
        expect(ratio(palette.text, page)).toBeGreaterThanOrEqual(7)
        expect(ratio(palette.muted, page)).toBeGreaterThanOrEqual(4.5)
        expect(ratio(palette.link, page)).toBeGreaterThanOrEqual(4.5)
        expect(ratio(palette.primary, page)).toBeGreaterThanOrEqual(3)
      }
      expect(ratio(palette['on-primary'], palette.primary)).toBeGreaterThanOrEqual(4.5)
      expect(ratio(palette['on-primary'], palette['primary-hover'])).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps a usable brand colour exactly as given', () => {
    const theme = buildTheme('#2F6FEB')!
    expect(theme.light.primary).toBe('#2f6feb')
    expect(theme.dark.primary).toBe('#2f6feb')
    expect(theme.notes).toEqual([])
  })

  it('says when it had to change the colour', () => {
    const theme = buildTheme('#ffd43b')!
    expect(theme.dark.primary).toBe('#ffd43b')
    expect(theme.notes).toEqual([`#ffd43b has too little contrast on the light theme, so buttons there use ${theme.light.primary}.`])
  })

  it('returns null for anything that is not a hex colour', () => {
    expect(buildTheme('blue')).toBeNull()
  })
})

describe('toCss', () => {
  it('writes every token for both themes and the radius once', () => {
    const css = toCss(buildTheme('#3b5bdb')!, 8)
    for (const token of TOKENS) expect(css.split(`--brand-${token}: #`)).toHaveLength(3)
    expect(css.match(/--brand-radius: 8px;/g)).toHaveLength(1)
    expect(css.match(/{/g)!.length).toBe(css.match(/}/g)!.length)
  })
})

describe('dominantColor', () => {
  const pixels = (...groups: [count: number, rgba: number[]][]) =>
    groups.flatMap(([count, rgba]) => Array.from({ length: count }, () => rgba).flat())

  it('finds the main colour behind a white background', () => {
    expect(dominantColor(pixels([90, [255, 255, 255, 255]], [8, [200, 30, 40, 255]], [3, [20, 60, 220, 255]]))).toBe('#c81e28')
  })

  it('ignores see-through pixels', () => {
    expect(dominantColor(pixels([50, [0, 200, 0, 0]], [2, [200, 30, 40, 255]]))).toBe('#c81e28')
  })

  it('returns null for a black and white logo', () => {
    expect(dominantColor(pixels([5, [0, 0, 0, 255]], [5, [255, 255, 255, 255]]))).toBeNull()
  })
})
