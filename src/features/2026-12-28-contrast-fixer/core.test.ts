import { describe, expect, it } from 'vitest'
import { contrast, fixContrast, formatRatio, parseHex, type Rgb } from './core'

const rgb = (hex: string): Rgb => parseHex(hex)!

describe('parseHex', () => {
  it('reads short, long and hashless values', () => {
    expect(parseHex('#fff')).toEqual([1, 1, 1])
    expect(parseHex(' 000000 ')).toEqual([0, 0, 0])
  })
  it('rejects anything else', () => {
    expect(parseHex('#12')).toBeNull()
    expect(parseHex('teal')).toBeNull()
  })
})

describe('contrast', () => {
  it('matches known WCAG values', () => {
    expect(contrast(rgb('#000'), rgb('#fff'))).toBeCloseTo(21)
    expect(contrast(rgb('#777'), rgb('#fff'))).toBeCloseTo(4.48, 2)
  })
})

describe('fixContrast', () => {
  it('leaves a passing colour alone', () => {
    expect(fixContrast(rgb('#222222'), rgb('#fff'), 4.5)).toMatchObject({ color: '#222222', changed: false })
  })

  it('makes the smallest change to a near miss', () => {
    const fix = fixContrast(rgb('#777777'), rgb('#ffffff'), 4.5)!
    expect(fix.color).toBe('#767676')
  })

  it.each([
    ['#ff8a65', '#ffffff', 4.5],
    ['#3f51b5', '#101418', 4.5],
    ['#ffeb3b', '#fafafa', 7],
    ['#00bcd4', '#ffffff', 3],
  ])('fixes %s on %s to %d without overshooting', (text, background, target) => {
    const fix = fixContrast(rgb(text), rgb(background), target)!
    expect(fix.ratio).toBeGreaterThanOrEqual(target)
    expect(fix.ratio).toBeLessThan(target + 0.2)
  })

  it('keeps an orange recognisably orange', () => {
    const [r, g, b] = rgb(fixContrast(rgb('#ff8a65'), rgb('#fff'), 4.5)!.color)
    expect(r).toBeGreaterThan(g)
    expect(g).toBeGreaterThan(b)
  })

  it('returns null when no colour can reach the target', () => {
    expect(fixContrast(rgb('#888'), rgb('#777'), 7)).toBeNull()
  })
})

it('never rounds a failing ratio up', () => {
  expect(formatRatio(4.4999)).toBe('4.49:1')
})
