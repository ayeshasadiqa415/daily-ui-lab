import { describe, expect, it, vi } from 'vitest'
import {
  addTask, addWorkingDays, isIsoDate, localToday, newTaskError, parsePlan, removeTask, samplePlan, toggleTask, viewTasks,
  type Plan,
} from './core'
import { createPlanStore } from './store'

// Friday 1 January 2027, so the sample starts on Monday 4 January.
const TODAY = '2027-01-01'
const plan = samplePlan(TODAY)
const view = (p: Plan, id: string, today = TODAY) => viewTasks(p, today).find((t) => t.id === id)!
const ids = (tasks: { id: string }[]) => tasks.map((t) => t.id)
const finish = (p: Plan, ...tasks: string[]) => tasks.reduce((next, id) => toggleTask(next, id).plan, p)

describe('dates', () => {
  it.each([
    ['2027-01-04', 0, '2027-01-04'],
    ['2027-01-04', 5, '2027-01-11'],
    ['2027-01-04', -1, '2027-01-01'],
    ['2027-01-04', -5, '2026-12-28'],
    ['2027-01-02', 0, '2027-01-04'],
    ['2027-01-02', 1, '2027-01-05'],
    ['2027-01-03', -1, '2027-01-01'],
  ])('%s plus %d working days is %s', (start, days, expected) => {
    expect(addWorkingDays(start, days)).toBe(expected)
  })

  it('rejects dates that do not exist', () => {
    expect(isIsoDate('2027-02-28')).toBe(true)
    expect(isIsoDate('2027-02-30')).toBe(false)
    expect(isIsoDate('')).toBe(false)
  })

  it('starts the sample on the next Monday', () => {
    expect(samplePlan('2027-01-01').start).toBe('2027-01-04')
    expect(samplePlan('2027-01-03').start).toBe('2027-01-04')
    expect(samplePlan('2027-01-04').start).toBe('2027-01-11')
  })

  it('uses the local calendar day', () => {
    expect(localToday(new Date(2027, 0, 1, 23, 59))).toBe('2027-01-01')
  })
})

describe('viewTasks', () => {
  it('works out each status', () => {
    expect(view(plan, 'contract').status).toBe('done')
    expect(view(plan, 'setup').status).toBe('ready')
    expect(view(plan, 'setup', '2027-01-04').status).toBe('today')
    expect(view(plan, 'setup', '2027-01-05').status).toBe('overdue')
    expect(view(plan, 'security')).toMatchObject({ status: 'waiting', waitingFor: [{ id: 'setup' }] })
  })

  it('sorts by due date', () => {
    const due = viewTasks(plan, TODAY).map((t) => t.due)
    expect(due).toEqual([...due].sort())
  })

  it('points out a task that is due before one it needs', () => {
    const next = addTask(plan, { title: 'Demo', owner: 'IT', offset: 1, needs: ['security'] }, 'demo')
    expect(ids(view(next, 'demo').tooEarlyFor)).toEqual(['security'])
  })
})

describe('toggleTask', () => {
  it('finishes a ready task and unblocks the next one', () => {
    expect(view(finish(plan, 'setup'), 'security').status).toBe('ready')
  })

  it('refuses a task that is still waiting', () => {
    expect(toggleTask(plan, 'security').plan).toBe(plan)
  })

  it('reopens everything that relied on a reopened task', () => {
    const later = finish(plan, 'setup', 'security')
    const { plan: next, alsoReopened } = toggleTask(later, 'laptop')
    expect(ids(alsoReopened)).toEqual(['setup', 'security'])
    expect(next.done).toEqual(['contract', 'accounts'])
  })
})

describe('adding and removing', () => {
  it('checks a new task', () => {
    const task = { title: 'Badge', owner: 'HR' as const, offset: 1, needs: [] }
    expect(newTaskError(task)).toBeNull()
    expect(newTaskError({ ...task, title: ' ' })).toMatch(/name/)
    expect(newTaskError({ ...task, offset: 1.5 })).toMatch(/whole number/)
    expect(newTaskError({ ...task, offset: NaN })).toMatch(/whole number/)
  })

  it('frees tasks that needed a removed one', () => {
    const next = removeTask(plan, 'buddy')
    expect(view(next, 'welcome')).toMatchObject({ status: 'ready', needs: [] })
  })
})

describe('saved plans', () => {
  it('reads back what was saved', () => {
    expect(parsePlan(JSON.stringify(plan))).toEqual(plan)
  })

  it.each([
    ['broken JSON', '{'],
    ['null', 'null'],
    ['a bad date', JSON.stringify({ ...plan, start: 'soon' })],
    ['a loop', JSON.stringify({ ...plan, tasks: [{ ...plan.tasks[0], needs: ['accounts'] }, plan.tasks[1]] })],
    ['an unknown finished task', JSON.stringify({ ...plan, done: ['x'] })],
  ])('ignores %s', (_label, text) => {
    expect(parsePlan(text)).toBeNull()
  })

  const memory = () => {
    const data = new Map<string, string>()
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as Storage
  }

  it('tells subscribers and survives a reload', () => {
    const storage = memory()
    const store = createPlanStore(() => storage)
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    store.set({ ...store.get(), start: '2027-03-01' })
    stop()
    store.set({ ...store.get(), start: '2027-03-08' })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(createPlanStore(() => storage).get().start).toBe('2027-03-08')
  })

  it('works when storage is blocked', () => {
    const store = createPlanStore(() => {
      throw new Error('blocked')
    })
    store.set({ ...store.get(), start: '2027-03-01' })
    expect(store.get().start).toBe('2027-03-01')
  })
})
