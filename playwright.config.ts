import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

// pnpm test:e2e 使用独立端口，避免与用户正在浏览的 5173 服务混用。
// 默认使用软件渲染。Windows 上可设置 MARKETVERSE_GPU=1 请求 D3D11 加速。
const baseURL = 'http://127.0.0.1:5176'
const integrated = process.env.MARKETVERSE_GPU === 'integrated'
const channel =
  process.platform !== 'win32'
    ? undefined
    : existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
      ? 'chrome'
      : existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
        ? 'msedge'
        : undefined

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    channel,
    viewport: { width: 1600, height: 960 },
    locale: 'zh-CN',
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      args:
        process.platform === 'win32' && (process.env.MARKETVERSE_GPU === '1' || integrated)
          ? [
              '--enable-gpu',
              '--use-angle=d3d11',
              integrated ? '--force_low_power_gpu' : '--force_high_performance_gpu',
            ]
          : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js apps/web --host 127.0.0.1 --port 5176 --strictPort',
    url: baseURL,
    env: { MARKETVERSE_TEST: '1' },
    timeout: 90_000,
  },
})
