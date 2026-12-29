<script setup>
import { computed, ref, shallowRef, useId } from 'vue'
import { CHOICES, decide, explain, parentOptions, SAMPLE, setParent, setRule } from './core'
import './feature.css'

const id = useId()
const policy = shallowRef(SAMPLE)
const selected = ref({ role: 'contractor', permission: 'report.export' })

const role = computed(() => policy.value.roles.find((r) => r.id === selected.value.role))
const permission = computed(() => policy.value.permissions.find((p) => p.id === selected.value.permission))

const rows = computed(() =>
  policy.value.permissions.map((p) => ({
    ...p,
    cells: policy.value.roles.map((r) => {
      const { allowed, decidedBy } = decide(policy.value, r.id, p.id)
      return { role: r, allowed, own: decidedBy?.id === r.id }
    }),
  })),
)

const ownRule = computed({
  get: () => policy.value.rules[role.value.id]?.[permission.value.id] ?? null,
  set: (effect) => (policy.value = setRule(policy.value, role.value.id, permission.value.id, effect)),
})

const parent = computed({
  get: () => role.value.parent ?? '',
  set: (parentId) => (policy.value = setParent(policy.value, role.value.id, parentId || null)),
})
</script>

<template>
  <div class="rpm">
    <div class="rpm-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Permission</th>
            <th v-for="r in policy.roles" :key="r.id" scope="col">{{ r.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <th scope="row">{{ row.name }}</th>
            <td v-for="cell in row.cells" :key="cell.role.id">
              <button
                type="button"
                class="rpm-cell"
                :class="[cell.allowed ? 'rpm-yes' : 'rpm-no', { 'rpm-own': cell.own }]"
                :aria-pressed="cell.role.id === role.id && row.id === permission.id"
                :aria-label="`${cell.role.name}, ${row.name}: ${cell.allowed ? 'allowed' : 'denied'}`"
                @click="selected = { role: cell.role.id, permission: row.id }"
              >
                {{ cell.allowed ? '✓' : '✕' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="rpm-key">Filled cells are decided by the role’s own rule. Select a cell to see why.</p>

    <h3>{{ role.name }}: {{ permission.name }}</h3>
    <p class="rpm-why" aria-live="polite">{{ explain(policy, role.id, permission.id) }}</p>

    <fieldset>
      <legend>Rule on {{ role.name }}</legend>
      <label v-for="{ label, value } in CHOICES" :key="label">
        <input v-model="ownRule" type="radio" :name="`${id}-rule`" :value="value" />
        {{ label }}
      </label>
    </fieldset>

    <div class="rpm-row">
      <label>
        {{ role.name }} inherits from
        <select v-model="parent">
          <option value="">No role</option>
          <option v-for="r in parentOptions(policy, role.id)" :key="r.id" :value="r.id">{{ r.name }}</option>
        </select>
      </label>
      <button type="button" class="rpm-reset" :disabled="policy === SAMPLE" @click="policy = SAMPLE">Reset roles</button>
    </div>
  </div>
</template>
