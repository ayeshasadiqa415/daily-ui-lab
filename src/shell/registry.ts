import type { ComponentType } from 'react'
import type { Component } from 'vue'
import type { FeatureMeta } from './types'

export interface Feature extends FeatureMeta {
  slug: string
  loadReact: () => Promise<ComponentType>
  loadVue: () => Promise<Component>
}

const metas = import.meta.glob<FeatureMeta>('../features/*/meta.ts', { eager: true, import: 'default' })
const reactViews = import.meta.glob<ComponentType>('../features/*/ReactView.tsx', { import: 'default' })
const vueViews = import.meta.glob<Component>('../features/*/VueView.vue', { import: 'default' })

/** Every folder in src/features, newest first. */
export const features: Feature[] = Object.entries(metas)
  .map(([path, meta]) => {
    const dir = path.slice(0, -'/meta.ts'.length)
    return {
      ...meta,
      slug: dir.slice(dir.lastIndexOf('/') + 1),
      loadReact: reactViews[`${dir}/ReactView.tsx`],
      loadVue: vueViews[`${dir}/VueView.vue`],
    }
  })
  .sort((a, b) => b.slug.localeCompare(a.slug))
