import { describe, expect, it } from 'vitest'
import { mountReact, mountVue } from './mount'
import { features } from './registry'

describe('feature registry', () => {
  it('has unique titles', () => {
    const titles = features.map((f) => f.title.toLowerCase())
    expect(titles.length).toBeGreaterThan(0)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it.each(features)('$slug is complete and mounts in both frameworks', async (feature) => {
    expect(feature.slug.startsWith(`${feature.date}-`)).toBe(true)
    expect(feature.summary).not.toBe('')

    const reactEl = document.createElement('div')
    const unmountReact = mountReact(reactEl, await feature.loadReact())
    await expect.poll(() => reactEl.childElementCount).toBeGreaterThan(0)
    unmountReact()

    const vueEl = document.createElement('div')
    const unmountVue = mountVue(vueEl, await feature.loadVue())
    expect(vueEl.childElementCount).toBeGreaterThan(0)
    unmountVue()
  })
})
