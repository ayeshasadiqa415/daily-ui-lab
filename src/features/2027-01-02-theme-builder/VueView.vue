<script setup>
import { computed, ref, shallowRef, useId } from 'vue'
import { buildTheme, cssVars, normalizeHex, RADII, toCss } from './core'
import { readLogo } from './logo'
import './feature.css'

const START = '#3b5bdb'

const id = useId()
const name = ref('Your brand')
const color = ref(START)
const theme = shallowRef(buildTheme(START))
const radius = ref(8)
const logo = shallowRef(null)
const logoError = ref('')
const copyStatus = ref('')

const hex = computed(() => normalizeHex(color.value))
const css = computed(() => toCss(theme.value, radius.value))
const previews = computed(() => [
  { label: 'Light preview', palette: theme.value.light },
  { label: 'Dark preview', palette: theme.value.dark },
])

function changeColor(value) {
  color.value = value
  copyStatus.value = ''
  // While the value is incomplete, the last working theme stays on screen.
  theme.value = buildTheme(value) ?? theme.value
}

async function chooseLogo(event) {
  const [file] = event.target.files
  logoError.value = ''
  logo.value = null
  if (!file) return
  try {
    logo.value = await readLogo(file)
  } catch (error) {
    logoError.value = error.message
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(css.value)
    copyStatus.value = 'Copied.'
  } catch {
    copyStatus.value = 'Copying is blocked here. Select the CSS below instead.'
  }
}
</script>

<template>
  <div class="tb">
    <div class="tb-fields">
      <label>Brand name<input v-model="name" /></label>
      <label>
        Corners
        <select v-model="radius">
          <option v-for="{ label, value } in RADII" :key="value" :value="value">{{ label }}</option>
        </select>
      </label>
      <div class="tb-field">
        <label :for="`${id}-color`">Brand colour</label>
        <div class="tb-color">
          <input type="color" aria-label="Pick a brand colour" :value="hex ?? START" @input="changeColor($event.target.value)" />
          <input
            :id="`${id}-color`"
            :value="color"
            spellcheck="false"
            :aria-invalid="!hex"
            @input="changeColor($event.target.value)"
          />
        </div>
        <small v-if="!hex" class="tb-error">Use a hex colour, such as {{ START }}.</small>
      </div>
      <div class="tb-field">
        <label :for="`${id}-logo`">Logo (optional)</label>
        <input :id="`${id}-logo`" type="file" accept="image/*" @change="chooseLogo" />
        <small v-if="logoError" class="tb-error" role="alert">{{ logoError }}</small>
        <button v-if="logo?.color && logo.color !== hex" type="button" @click="changeColor(logo.color)">
          Use logo colour {{ logo.color }}
        </button>
      </div>
    </div>

    <section
      v-for="{ label, palette } in previews"
      :key="label"
      class="tb-preview"
      :aria-label="label"
      :style="cssVars(palette, radius)"
    >
      <div class="tb-card">
        <img v-if="logo" :src="logo.url" :alt="name" />
        <strong v-else>{{ name }}</strong>
        <p>Your invoice is ready. <a href="#preview" @click.prevent>View details</a></p>
        <small>Due in 14 days</small>
        <button type="button">Pay now</button>
      </div>
    </section>
    <div aria-live="polite"><p v-for="note in theme.notes" :key="note">{{ note }}</p></div>

    <div class="tb-copy">
      <button type="button" @click="copy">Copy CSS</button>
      <span role="status">{{ copyStatus }}</span>
    </div>
    <pre tabindex="0" aria-label="Theme CSS">{{ css }}</pre>
  </div>
</template>
