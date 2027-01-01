export const OWNERS = ['HR', 'IT', 'Manager', 'New hire'] as const
export type Owner = (typeof OWNERS)[number]

export const MIN_OFFSET = -60
export const MAX_OFFSET = 260

export interface Task {
  id: string
  title: string
  owner: Owner
  /** Working days from the start date. Negative means before it. */
  offset: number
  /** Ids of tasks to finish first. They always come earlier in the plan, so loops cannot happen. */
  needs: string[]
}

export interface Plan {
  /** First day at work, YYYY-MM-DD. */
  start: string
  tasks: Task[]
  done: string[]
}

export type Status = 'done' | 'overdue' | 'waiting' | 'today' | 'ready'

export const STATUS_LABELS: Record<Status, string> = {
  done: 'Done',
  overdue: 'Overdue',
  waiting: 'Waiting',
  today: 'Due today',
  ready: 'Ready',
}

export interface TaskView extends Task {
  due: string
  status: Status
  /** Unfinished tasks this one needs. */
  waitingFor: Task[]
  /** Needed tasks that are due later than this one. */
  tooEarlyFor: Task[]
}

const DAY = 86_400_000
const toIso = (date: Date): string => date.toISOString().slice(0, 10)
const isWeekend = (date: Date): boolean => date.getUTCDay() % 6 === 0

export function isIsoDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && toIso(date) === text
}

/** Today in the visitor's own time zone. */
export function localToday(now = new Date()): string {
  return toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())))
}

/** Counts Monday to Friday. From a weekend, day 0 is the Monday after it. */
export function addWorkingDays(start: string, days: number): string {
  let date = new Date(`${start}T00:00:00Z`)
  const step = days < 0 ? -DAY : DAY
  const move = () => (date = new Date(date.getTime() + step))
  if (days >= 0) while (isWeekend(date)) move()
  for (let left = Math.abs(days); left > 0; ) {
    move()
    if (!isWeekend(date)) left--
  }
  return toIso(date)
}

export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  )

/** Everything a list needs to show, in due-date order. */
export function viewTasks(plan: Plan, today: string): TaskView[] {
  const due = new Map(plan.tasks.map((t) => [t.id, addWorkingDays(plan.start, t.offset)]))
  return plan.tasks
    .map((task): TaskView => {
      const ownDue = due.get(task.id)!
      const needed = plan.tasks.filter((t) => task.needs.includes(t.id))
      const waitingFor = needed.filter((t) => !plan.done.includes(t.id))
      let status: Status = 'ready'
      if (plan.done.includes(task.id)) status = 'done'
      else if (ownDue < today) status = 'overdue'
      else if (waitingFor.length > 0) status = 'waiting'
      else if (ownDue === today) status = 'today'
      return { ...task, due: ownDue, status, waitingFor, tooEarlyFor: needed.filter((t) => due.get(t.id)! > ownDue) }
    })
    .sort((a, b) => a.due.localeCompare(b.due))
}

/**
 * Finishes a task, or reopens it. Reopening also reopens every finished task
 * that relied on it, since their conditions no longer hold.
 */
export function toggleTask(plan: Plan, id: string): { plan: Plan; alsoReopened: Task[] } {
  const task = plan.tasks.find((t) => t.id === id)
  if (!task) return { plan, alsoReopened: [] }
  if (!plan.done.includes(id)) {
    const ready = task.needs.every((need) => plan.done.includes(need))
    return { plan: ready ? { ...plan, done: [...plan.done, id] } : plan, alsoReopened: [] }
  }
  const reopened = new Set([id])
  for (const t of plan.tasks) if (t.needs.some((need) => reopened.has(need))) reopened.add(t.id)
  return {
    plan: { ...plan, done: plan.done.filter((d) => !reopened.has(d)) },
    alsoReopened: plan.tasks.filter((t) => t.id !== id && reopened.has(t.id) && plan.done.includes(t.id)),
  }
}

export type NewTask = Omit<Task, 'id'>

/** Returns what to fix, or null when the task can be added. */
export function newTaskError(task: NewTask): string | null {
  if (task.title.trim() === '') return 'Give the task a name.'
  if (!Number.isInteger(task.offset) || task.offset < MIN_OFFSET || task.offset > MAX_OFFSET) {
    return `Enter a whole number of working days from ${MIN_OFFSET} to ${MAX_OFFSET}.`
  }
  return null
}

export function addTask(plan: Plan, task: NewTask, id: string): Plan {
  return { ...plan, tasks: [...plan.tasks, { ...task, id, title: task.title.trim() }] }
}

export function removeTask(plan: Plan, id: string): Plan {
  return {
    ...plan,
    tasks: plan.tasks.filter((t) => t.id !== id).map((t) => ({ ...t, needs: t.needs.filter((need) => need !== id) })),
    done: plan.done.filter((d) => d !== id),
  }
}

/** Reads a saved plan, or returns null if anything about it is off. */
export function parsePlan(text: string): Plan | null {
  try {
    const plan = JSON.parse(text) as Plan
    const seen = new Set<string>()
    const valid =
      isIsoDate(plan.start) &&
      plan.tasks.every((t) => {
        const ok =
          typeof t.id === 'string' &&
          !seen.has(t.id) &&
          OWNERS.includes(t.owner) &&
          newTaskError(t) === null &&
          t.needs.every((need) => seen.has(need))
        seen.add(t.id)
        return ok
      }) &&
      plan.done.every((id) => seen.has(id))
    return valid ? plan : null
  } catch {
    return null
  }
}

/** A sample plan for someone who starts next Monday. */
export function samplePlan(today: string): Plan {
  const date = new Date(`${today}T00:00:00Z`)
  const untilMonday = (8 - date.getUTCDay()) % 7 || 7
  const task = (id: string, title: string, owner: Owner, offset: number, ...needs: string[]): Task => ({
    id, title, owner, offset, needs,
  })
  return {
    start: toIso(new Date(date.getTime() + untilMonday * DAY)),
    tasks: [
      task('contract', 'Sign the contract', 'New hire', -10),
      task('accounts', 'Create email and accounts', 'IT', -5, 'contract'),
      task('laptop', 'Order a laptop', 'IT', -5, 'contract'),
      task('buddy', 'Choose a buddy', 'Manager', 0),
      task('setup', 'Set up the laptop', 'IT', 0, 'accounts', 'laptop'),
      task('welcome', 'Hold the welcome meeting', 'Manager', 1, 'buddy'),
      task('payroll', 'Send tax and bank details', 'New hire', 2, 'contract'),
      task('security', 'Finish security training', 'New hire', 4, 'setup'),
      task('handbook', 'Explain leave and benefits', 'HR', 5, 'payroll'),
      task('review', 'Hold the first-month review', 'Manager', 20, 'welcome', 'security'),
    ],
    done: ['contract', 'accounts', 'laptop'],
  }
}
