import { createElement, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createApp, type Component } from 'vue'

export type Unmount = () => void

export function mountReact(el: Element, component: ComponentType): Unmount {
  const root = createRoot(el)
  root.render(createElement(component))
  return () => root.unmount()
}

export function mountVue(el: Element, component: Component): Unmount {
  const app = createApp(component)
  app.mount(el)
  return () => app.unmount()
}
