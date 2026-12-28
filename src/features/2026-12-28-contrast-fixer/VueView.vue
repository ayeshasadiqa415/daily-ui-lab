<script setup>
import { computed, reactive, useId } from 'vue'
import { contrast, fixContrast, formatRatio, parseHex, TARGETS } from './core'
import './feature.css'

const id = useId()
const fields = [
  { key: 'text', label: 'Text' },
  { key: 'background', label: 'Background' },
]
const form = reactive({ text: '#ff8a65', background: '#ffffff', target: 4.5 })

const toCss = (rgb) => `rgb(${rgb.map((c) => c * 255).join(' ')})`

const result = computed(() => {
  const text = parseHex(form.text)
  const background = parseHex(form.background)
  if (!text || !background) return null
  return {
    ratio: contrast(text, background),
    fix: fixContrast(text, background, form.target),
    color: toCss(text),
    background: toCss(background),
  }
})
</script>

<template>
  <div class="cf">
    <div class="cf-fields">
      <div v-for="{ key, label } in fields" :key="key" class="cf-field">
        <label :for="`${id}-${key}`">{{ label }}</label>
        <input :id="`${id}-${key}`" v-model="form[key]" spellcheck="false" :aria-invalid="!parseHex(form[key])" />
        <small v-if="!parseHex(form[key])">Use a hex colour, such as #ff8a65.</small>
      </div>
      <label class="cf-field">
        Target
        <select v-model="form.target">
          <option v-for="{ label, value } in TARGETS" :key="value" :value="value">{{ label }}</option>
        </select>
      </label>
    </div>

    <div v-if="result" aria-live="polite">
      <div class="cf-sample" :style="{ color: result.color, background: result.background }">
        <strong>Before</strong> The quick brown fox
        <span>{{ formatRatio(result.ratio) }}</span>
      </div>
      <template v-if="result.fix">
        <div class="cf-sample" :style="{ color: result.fix.color, background: result.background }">
          <strong>After</strong> The quick brown fox
          <span>{{ formatRatio(result.fix.ratio) }}</span>
        </div>
        <p class="cf-verdict">
          <template v-if="result.fix.changed">Use <code>{{ result.fix.color }}</code> instead.</template>
          <template v-else>This pair already passes.</template>
        </p>
      </template>
      <p v-else class="cf-verdict">No text colour reaches this target here. Change the background.</p>
    </div>
  </div>
</template>
