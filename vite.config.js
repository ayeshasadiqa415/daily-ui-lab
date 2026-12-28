import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative URLs let the build run from any path, including GitHub Pages.
  base: './',
  plugins: [react(), vue()],
  test: { environment: 'jsdom' },
})
