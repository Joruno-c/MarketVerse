import { defineConfig } from 'vitest/config'

// pnpm test 先收集以下单元测试，再运行 Node.js 打包测试。浏览器用例由 Playwright 执行。
export default defineConfig({
  test: { include: ['packages/**/*.test.ts', 'apps/**/*.test.ts'] },
})
