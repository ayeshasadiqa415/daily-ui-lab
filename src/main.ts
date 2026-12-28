import './style.css'
import { mountReact, mountVue, type Unmount } from './shell/mount'
import { features, type Feature } from './shell/registry'

const app = document.querySelector<HTMLDivElement>('#app')!
let mounted: Unmount[] = []
let renderId = 0

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function link(href: string, className: string, text = ''): HTMLAnchorElement {
  const a = el('a', className, text)
  a.href = href
  return a
}

function renderHome(): void {
  const list = el('ul', 'feature-list')
  for (const feature of features) {
    const card = link(`#/${feature.slug}`, 'feature-card')
    card.append(el('time', '', feature.date), el('h2', '', feature.title), el('p', '', feature.summary))
    const item = el('li')
    item.append(card)
    list.append(item)
  }
  const header = el('header', 'intro')
  header.append(
    el('h1', '', 'Daily UI Lab'),
    el('p', '', 'Small, working features. Each one is built twice, in React and in Vue 3, on the same TypeScript core.'),
  )
  app.replaceChildren(header, list)
}

async function renderFeature(feature: Feature, id: number): Promise<void> {
  const [reactView, vueView] = await Promise.all([feature.loadReact(), feature.loadVue()])
  if (id !== renderId) return // The visitor navigated away while the views loaded.

  const header = el('header', 'intro')
  header.append(link('#/', 'back', 'All features'), el('h1', '', feature.title), el('p', '', feature.summary))

  const panes = el('div', 'panes')
  const addPane = (label: string): HTMLElement => {
    const pane = el('section', 'pane')
    const host = el('div')
    pane.append(el('h2', '', label), host)
    panes.append(pane)
    return host
  }
  const reactHost = addPane('React + TypeScript')
  const vueHost = addPane('Vue 3 + JavaScript')
  app.replaceChildren(header, panes)
  mounted = [mountReact(reactHost, reactView), mountVue(vueHost, vueView)]
}

function route(): void {
  const id = ++renderId
  mounted.forEach((unmount) => unmount())
  mounted = []
  window.scrollTo(0, 0)
  const feature = features.find((f) => location.hash === `#/${f.slug}`)
  document.title = feature ? `${feature.title} | Daily UI Lab` : 'Daily UI Lab'
  if (feature) void renderFeature(feature, id)
  else renderHome()
}

window.addEventListener('hashchange', route)
route()
