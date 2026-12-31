<script setup>
import { computed, ref, shallowRef, useId, watch } from 'vue'
import { runFlow, SCENARIOS } from './core'
import './feature.css'

const id = useId()
const scenario = ref('normal')
const run = ref(0)
const flow = shallowRef(null)
const index = ref(0)

const step = computed(() => flow.value?.steps[index.value])
const isLast = computed(() => index.value === flow.value?.steps.length - 1)

watch(
  [scenario, run],
  async (_now, _before, onCleanup) => {
    let current = true
    onCleanup(() => (current = false))
    const next = await runFlow(scenario.value)
    if (!current) return
    flow.value = next
    index.value = 0
  },
  { immediate: true },
)
</script>

<template>
  <div class="siw">
    <div class="siw-bar">
      <label :for="id">What happens</label>
      <select :id="id" v-model="scenario">
        <option v-for="{ value, label } in SCENARIOS" :key="value" :value="value">{{ label }}</option>
      </select>
      <button type="button" @click="run++">New values</button>
    </div>

    <template v-if="step">
      <ol class="siw-steps">
        <li v-for="({ title }, i) in flow.steps" :key="title">
          <button type="button" :aria-current="i === index ? 'step' : undefined" @click="index = i">{{ title }}</button>
        </li>
      </ol>

      <div aria-live="polite">
        <h3>{{ index + 1 }}. {{ step.title }}</h3>
        <p>{{ step.why }}</p>
        <pre>{{ step.detail }}</pre>
        <ul v-if="step.checks.length > 0" class="siw-checks">
          <li v-for="{ label, ok } in step.checks" :key="label" :class="ok ? 'siw-ok' : 'siw-bad'">
            <strong>{{ ok ? 'Pass' : 'Fail' }}</strong> {{ label }}
          </li>
        </ul>
        <p v-if="isLast" class="siw-outcome" :class="flow.signedIn ? 'siw-ok' : 'siw-bad'">
          <strong>{{ flow.signedIn ? 'Signed in' : 'Sign-in stopped' }}</strong> {{ flow.outcome }}
        </p>
      </div>

      <div class="siw-nav">
        <button type="button" :disabled="index === 0" @click="index--">Back</button>
        <button type="button" :disabled="isLast" @click="index++">Next</button>
      </div>
    </template>
  </div>
</template>
