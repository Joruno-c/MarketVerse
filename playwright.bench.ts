import { defineConfig } from '@playwright/test'
import browserConfig from './playwright.config'

// pnpm benchmark 使用 1280 × 720 视口。默认沿用 5176 测试服务。
// 若要测量已构建的版本，先运行 pnpm preview，再将 MARKETVERSE_BENCH_PREVIEW 设为 1。
const preview = process.env.MARKETVERSE_BENCH_PREVIEW === '1'
export default defineConfig(preview ? { ...browserConfig, webServer: undefined } : browserConfig, {
  testMatch: '**/*.bench.ts',
  use: {
    ...(preview && { baseURL: 'http://127.0.0.1:5173' }),
    viewport: { width: 1280, height: 720 },
    trace: 'off',
  },
})
