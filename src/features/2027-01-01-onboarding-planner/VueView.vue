<script setup>
import { computed, onScopeDispose, reactive, ref, shallowRef, useId } from 'vue'
import {
  addTask, formatDate, isIsoDate, localToday, newTaskError, OWNERS, removeTask, samplePlan, STATUS_LABELS, toggleTask, viewTasks,
} from './core'
import { planStore } from './store'
import './feature.css'

const id = useId()
const plan = shallowRef(planStore.get())
onScopeDispose(planStore.subscribe(() => (plan.value = planStore.get())))

const owner = ref('')
const message = ref('')
const emptyForm = () => ({ title: '', owner: 'HR', offset: 0, needs: [] })
const form = reactive(emptyForm())
const error = ref(null)

const names = (tasks) => tasks.map((t) => t.title).join(', ')
const isWaiting = (task) => task.status !== 'done' && task.waitingFor.length > 0
const shown = computed(() =>
  viewTasks(plan.value, localToday()).filter((t) => owner.value === '' || t.owner === owner.value),
)

function update(next, text = '') {
  planStore.set(next)
  message.value = text
}

function setStart(event) {
  if (isIsoDate(event.target.value)) update({ ...plan.value, start: event.target.value })
}

function toggle(taskId) {
  const { plan: next, alsoReopened } = toggleTask(plan.value, taskId)
  update(next, alsoReopened.length > 0 ? `Also reopened: ${names(alsoReopened)}.` : '')
}

function submit() {
  // An empty number input gives '', which must not count as day 0.
  const offset = form.offset === '' ? NaN : form.offset
  const needs = form.needs.filter((need) => plan.value.tasks.some((t) => t.id === need))
  const task = { ...form, offset, needs }
  error.value = newTaskError(task)
  if (error.value) return
  update(addTask(plan.value, task, crypto.randomUUID()), `Added ${task.title.trim()}.`)
  Object.assign(form, emptyForm(), { owner: form.owner, offset: form.offset })
}
</script>

<template>
  <div class="onb">
    <div class="onb-pair">
      <label>First day<input type="date" :value="plan.start" @input="setStart" /></label>
      <label>
        Show
        <select v-model="owner">
          <option value="">Everyone</option>
          <option v-for="o in OWNERS" :key="o">{{ o }}</option>
        </select>
      </label>
    </div>

    <label class="onb-progress">
      {{ plan.done.length }} of {{ plan.tasks.length }} done
      <progress :value="plan.done.length" :max="plan.tasks.length || 1" />
    </label>

    <p v-if="shown.length === 0">No tasks here yet.</p>
    <ul v-else>
      <li v-for="task in shown" :key="task.id" class="onb-task">
        <input
          :id="`${id}-${task.id}`"
          type="checkbox"
          :checked="task.status === 'done'"
          :disabled="isWaiting(task)"
          :aria-describedby="`${id}-${task.id}-info`"
          @change="toggle(task.id)"
        />
        <div>
          <label :for="`${id}-${task.id}`">{{ task.title }}</label>
          <div :id="`${id}-${task.id}-info`" class="onb-info">
            <span class="onb-status" :class="`onb-${task.status}`">{{ STATUS_LABELS[task.status] }}</span>
            <span>{{ task.owner }}, due {{ formatDate(task.due) }}</span>
            <span v-if="isWaiting(task)">Waiting for: {{ names(task.waitingFor) }}</span>
            <span v-if="task.tooEarlyFor.length > 0" class="onb-overdue">
              Due before a task it needs: {{ names(task.tooEarlyFor) }}
            </span>
          </div>
        </div>
        <button
          type="button"
          :aria-label="`Remove ${task.title}`"
          @click="update(removeTask(plan, task.id), `Removed ${task.title}.`)"
        >
          Remove
        </button>
      </li>
    </ul>
    <p class="onb-message" role="status">{{ message }}</p>

    <details>
      <summary>Add a task</summary>
      <form novalidate @submit.prevent="submit">
        <label>Task<input v-model="form.title" /></label>
        <div class="onb-pair">
          <label>
            Owner
            <select v-model="form.owner">
              <option v-for="o in OWNERS" :key="o">{{ o }}</option>
            </select>
          </label>
          <label>Working days from start<input v-model="form.offset" type="number" /></label>
        </div>
        <fieldset>
          <legend>Needs these first</legend>
          <label v-for="t in plan.tasks" :key="t.id">
            <input v-model="form.needs" type="checkbox" :value="t.id" />
            {{ t.title }}
          </label>
        </fieldset>
        <p v-if="error" class="onb-overdue" role="alert">{{ error }}</p>
        <button type="submit">Add task</button>
      </form>
    </details>
    <button type="button" @click="update(samplePlan(localToday()), 'The sample plan is back.')">Reset to sample</button>
  </div>
</template>
