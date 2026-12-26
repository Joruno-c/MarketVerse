import { defineConfig } from '@playwright/test'
import config from './playwright.config'

// A dedicated explicit run. Never write provider payloads into retained traces.
export default defineConfig(config, {
  testMatch: '**/kraken.public.ts',
  use: { trace: 'off', screenshot: 'off', video: 'off' },
})
