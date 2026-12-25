import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const port = process.env.STUDIO_TEST_PORT ?? '4111'
const baseURL = `http://127.0.0.1:${port}`
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    locale: 'en-US',
    channel: process.env.STUDIO_BROWSER ?? (existsSync(edge) ? 'msedge' : undefined),
  },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
})
