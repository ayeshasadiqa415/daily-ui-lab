import { useId, useState, useSyncExternalStore, type FormEvent } from 'react'
import {
  addTask, formatDate, isIsoDate, localToday, newTaskError, OWNERS, removeTask, samplePlan, STATUS_LABELS, toggleTask, viewTasks,
  type Owner, type Plan, type Task, type TaskView,
} from './core'
import { planStore } from './store'
import './feature.css'

const names = (tasks: Task[]): string => tasks.map((t) => t.title).join(', ')

function TaskRow({ task, onToggle, onRemove }: { task: TaskView; onToggle: () => void; onRemove: () => void }) {
  const id = useId()
  const waiting = task.status !== 'done' && task.waitingFor.length > 0
  return (
    <li className="onb-task">
      <input
        id={id}
        type="checkbox"
        checked={task.status === 'done'}
        disabled={waiting}
        aria-describedby={`${id}-info`}
        onChange={onToggle}
      />
      <div>
        <label htmlFor={id}>{task.title}</label>
        <div id={`${id}-info`} className="onb-info">
          <span className={`onb-status onb-${task.status}`}>{STATUS_LABELS[task.status]}</span>
          <span>{task.owner}, due {formatDate(task.due)}</span>
          {waiting && <span>Waiting for: {names(task.waitingFor)}</span>}
          {task.tooEarlyFor.length > 0 && <span className="onb-overdue">Due before a task it needs: {names(task.tooEarlyFor)}</span>}
        </div>
      </div>
      <button type="button" aria-label={`Remove ${task.title}`} onClick={onRemove}>Remove</button>
    </li>
  )
}

function AddTask({ plan, onAdd }: { plan: Plan; onAdd: (plan: Plan, message: string) => void }) {
  const [title, setTitle] = useState('')
  const [owner, setOwner] = useState<Owner>('HR')
  const [offset, setOffset] = useState('0')
  const [needs, setNeeds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const task = {
      title,
      owner,
      offset: offset.trim() === '' ? NaN : Number(offset),
      needs: needs.filter((id) => plan.tasks.some((t) => t.id === id)),
    }
    const problem = newTaskError(task)
    setError(problem)
    if (problem) return
    onAdd(addTask(plan, task, crypto.randomUUID()), `Added ${title.trim()}.`)
    setTitle('')
    setNeeds([])
  }

  return (
    <details>
      <summary>Add a task</summary>
      <form noValidate onSubmit={submit}>
        <label>Task<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="onb-pair">
          <label>
            Owner
            <select value={owner} onChange={(event) => setOwner(event.target.value as Owner)}>
              {OWNERS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label>
            Working days from start
            <input type="number" value={offset} onChange={(event) => setOffset(event.target.value)} />
          </label>
        </div>
        <fieldset>
          <legend>Needs these first</legend>
          {plan.tasks.map((t) => (
            <label key={t.id}>
              <input
                type="checkbox"
                checked={needs.includes(t.id)}
                onChange={() => setNeeds(needs.includes(t.id) ? needs.filter((n) => n !== t.id) : [...needs, t.id])}
              />
              {t.title}
            </label>
          ))}
        </fieldset>
        {error && <p className="onb-overdue" role="alert">{error}</p>}
        <button type="submit">Add task</button>
      </form>
    </details>
  )
}

export default function ReactView() {
  const plan = useSyncExternalStore(planStore.subscribe, planStore.get)
  const [owner, setOwner] = useState<Owner | ''>('')
  const [message, setMessage] = useState('')

  const shown = viewTasks(plan, localToday()).filter((t) => owner === '' || t.owner === owner)

  function update(next: Plan, text = '') {
    planStore.set(next)
    setMessage(text)
  }

  function toggle(id: string) {
    const { plan: next, alsoReopened } = toggleTask(plan, id)
    update(next, alsoReopened.length > 0 ? `Also reopened: ${names(alsoReopened)}.` : '')
  }

  return (
    <div className="onb">
      <div className="onb-pair">
        <label>
          First day
          <input
            type="date"
            value={plan.start}
            onChange={(event) => isIsoDate(event.target.value) && update({ ...plan, start: event.target.value })}
          />
        </label>
        <label>
          Show
          <select value={owner} onChange={(event) => setOwner(event.target.value as Owner | '')}>
            <option value="">Everyone</option>
            {OWNERS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      </div>

      <label className="onb-progress">
        {plan.done.length} of {plan.tasks.length} done
        <progress value={plan.done.length} max={plan.tasks.length || 1} />
      </label>

      {shown.length === 0 ? <p>No tasks here yet.</p> : (
        <ul>
          {shown.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onToggle={() => toggle(task.id)}
              onRemove={() => update(removeTask(plan, task.id), `Removed ${task.title}.`)}
            />
          ))}
        </ul>
      )}
      <p className="onb-message" role="status">{message}</p>

      <AddTask plan={plan} onAdd={update} />
      <button type="button" onClick={() => update(samplePlan(localToday()), 'The sample plan is back.')}>Reset to sample</button>
    </div>
  )
}
