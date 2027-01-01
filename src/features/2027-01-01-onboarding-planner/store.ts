import { localToday, parsePlan, samplePlan, type Plan } from './core'

const KEY = 'daily-ui-lab:onboarding-planner'

type Listener = () => void

/**
 * One small store that both frameworks subscribe to, so a change in either
 * version shows up in the other. It also saves the plan in the browser.
 */
export function createPlanStore(storage: () => Storage) {
  const listeners = new Set<Listener>()
  let plan = load()

  function load(): Plan {
    try {
      const saved = storage().getItem(KEY)
      if (saved) return parsePlan(saved) ?? samplePlan(localToday())
    } catch {
      // Storage can be blocked. The planner then works without saving.
    }
    return samplePlan(localToday())
  }

  return {
    get: (): Plan => plan,
    set(next: Plan): void {
      plan = next
      try {
        storage().setItem(KEY, JSON.stringify(plan))
      } catch {
        // See load().
      }
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: Listener): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export const planStore = createPlanStore(() => localStorage)
