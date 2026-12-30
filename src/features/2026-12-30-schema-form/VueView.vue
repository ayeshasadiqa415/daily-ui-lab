<script setup>
import { computed, ref, shallowRef, useId } from 'vue'
import { parseSchema, SAMPLE, toOutput, validate, visibleFields } from './core'
import './feature.css'

const id = useId()
const schema = ref(SAMPLE)
const schemaError = ref(null)
const fields = shallowRef(parseSchema(SAMPLE).fields)
const values = ref({})
const touched = ref(new Set())
const output = ref(null)

const visible = computed(() => visibleFields(fields.value, values.value))
const errors = computed(() => validate(fields.value, values.value))
const shownError = (field) => (touched.value.has(field.name) ? errors.value.get(field.name) : undefined)
const textOf = (field) => (typeof values.value[field.name] === 'string' ? values.value[field.name] : '')

function editSchema(event) {
  schema.value = event.target.value
  const result = parseSchema(schema.value)
  schemaError.value = result.error
  // While the schema is broken, the last working form stays on screen.
  if (result.fields) {
    fields.value = result.fields
    output.value = null
  }
}

function change(field, value) {
  values.value = { ...values.value, [field.name]: value }
  output.value = null
}

function submit() {
  fields.value.forEach((field) => touched.value.add(field.name))
  output.value = errors.value.size === 0 ? JSON.stringify(toOutput(fields.value, values.value), null, 2) : null
  const [firstInvalid] = errors.value.keys()
  if (firstInvalid !== undefined) document.getElementById(`${id}-${firstInvalid}`)?.focus()
}

const inputAttrs = (field) => ({
  id: `${id}-${field.name}`,
  'aria-invalid': Boolean(shownError(field)),
  'aria-required': field.required || field.mustBeTrue,
  'aria-describedby': `${id}-${field.name}-note`,
})
</script>

<template>
  <div class="sf">
    <div class="sf-field">
      <label :for="`${id}schema`">JSON schema</label>
      <textarea
        :id="`${id}schema`"
        rows="10"
        spellcheck="false"
        :value="schema"
        :aria-invalid="schemaError !== null"
        :aria-describedby="`${id}schema-note`"
        @input="editSchema"
      />
      <small :id="`${id}schema-note`" :class="{ 'sf-error': schemaError }" aria-live="polite">
        {{ schemaError ?? 'Edit it and the form below follows.' }}
      </small>
    </div>

    <form novalidate @submit.prevent="submit">
      <div v-for="field in visible" :key="field.name" class="sf-field" :class="{ 'sf-check': field.kind === 'checkbox' }">
        <label :for="`${id}-${field.name}`">
          {{ field.label }}<span v-if="!field.required && field.kind !== 'checkbox'"> (optional)</span>
        </label>
        <select
          v-if="field.kind === 'select'"
          v-bind="inputAttrs(field)"
          :value="textOf(field)"
          @change="change(field, $event.target.value)"
          @blur="touched.add(field.name)"
        >
          <option value="">Choose…</option>
          <option v-for="option in field.options" :key="option">{{ option }}</option>
        </select>
        <input
          v-else-if="field.kind === 'checkbox'"
          v-bind="inputAttrs(field)"
          type="checkbox"
          :checked="values[field.name] === true"
          @change="change(field, $event.target.checked)"
          @blur="touched.add(field.name)"
        />
        <input
          v-else
          v-bind="inputAttrs(field)"
          :type="field.kind === 'number' ? 'text' : field.kind"
          :inputmode="field.kind === 'number' ? 'decimal' : undefined"
          :value="textOf(field)"
          @input="change(field, $event.target.value)"
          @blur="touched.add(field.name)"
        />
        <small :id="`${id}-${field.name}-note`" :class="{ 'sf-error': shownError(field) }">
          {{ shownError(field) ?? field.hint }}
        </small>
      </div>
      <button type="submit" class="sf-submit">Submit</button>
    </form>

    <div aria-live="polite">
      <template v-if="output !== null">
        <h3>Output</h3>
        <pre>{{ output }}</pre>
      </template>
    </div>
  </div>
</template>
