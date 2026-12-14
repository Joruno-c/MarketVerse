import { defineConfig } from '@playwright/test'
import browserConfig from './playwright.config'

// Benchmark the built application on request, without starting Vite.
const preview = process.env.MARKETVERSE_BENCH_PREVIEW === '1'
export default defineConfig(preview ? { ...browserConfig, webServer: undefined } : browserConfig, {
  testMatch: '**/*.bench.ts',
  use: {
    ...(preview && { baseURL: 'http://127.0.0.1:5173' }),
    viewport: { width: 1280, height: 720 },
    trace: 'off',
  },
})
