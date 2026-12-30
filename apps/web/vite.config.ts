import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import { Buffer } from 'node:buffer'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tsImport } from 'tsx/esm/api'
async function localApi(server: ViteDevServer | PreviewServer) {
  const { createLocalApi }: typeof import('../gateway/src/local') = await tsImport(
    '../gateway/src/local.ts',
    import.meta.url,
  )
  const api = createLocalApi()
  server.httpServer?.once('close', api.close)
  server.middlewares.use((req, res, next) => {
    if (req.url?.startsWith('/api/')) void api.handle(req, res)
    else next()
  })
}
export default defineConfig({
  plugins: [
    react(),
    {
      // The one-file demo inlines the same artwork. Serve it as a separate
      // cacheable image in the desktop app, without making JS parse base64.
      name: 'marketverse-brand-sheet',
      enforce: 'pre',
      apply: 'build',
      transform(code, id) {
        if (!id.endsWith('/stockMarks.ts')) return
        const pattern = /'data:image\/webp;base64,([A-Za-z0-9+/=]+)'/
        const data = code.match(pattern)?.[1]
        if (!data) throw Error('楼体标识图集缺失。')
        const ref = this.emitFile({
          type: 'asset',
          name: 'insignia.webp',
          source: Buffer.from(data, 'base64'),
        })
        return { code: code.replace(pattern, 'import.meta.ROLLUP_FILE_URL_' + ref), map: null }
      },
    },
    {
      // Project the checked catalogue into a small eager title index at
      // build time. No hand-written second list of ticker symbols to update.
      name: 'marketverse-study-titles',
      apply: 'build',
      async load(id) {
        if (!id.endsWith('/city-engine/src/studyTitles.ts')) return
        const { studyTitles }: typeof import('../../packages/city-engine/src/studyTitles') =
          await tsImport('../../packages/city-engine/src/studyTitles.ts', import.meta.url)
        return 'export const studyTitles = ' + JSON.stringify(studyTitles)
      },
    },
    {
      name: 'marketverse-light-entry',
      apply: 'build',
      generateBundle(_, bundle) {
        // Inspect the production graph, since a clean dev-server request
        // trace alone does not prove that bundling kept the paths separate.
        const seen = new Set<string>()
        const visit = (file: string) => {
          if (seen.has(file)) return
          seen.add(file)
          const chunk = bundle[file]
          if (chunk?.type !== 'chunk') return
          if (
            chunk.moduleIds.some((id) =>
              /\/node_modules\/(?:three|three-stdlib|@react-three)\//.test(id),
            )
          ) {
            this.error('轻量模式不应静态加载 WebGL 依赖，请检查 ' + file)
          }
          // Reading a price anchor needs local settings only. Constructing
          // the private ledger database can wait for a portfolio feature.
          if (
            chunk.moduleIds.some(
              (id) => id.includes('/node_modules/dexie/') || id.endsWith('/storage/src/index.ts'),
            )
          )
            this.error('普通行情首屏不应初始化个人账本数据库，请检查 ' + file)
          if (chunk.moduleIds.some((id) => id.endsWith('/secondShapes.ts')))
            this.error('普通行情首屏不应载入可选的实景造型，请检查 ' + file)
          if (chunk.moduleIds.some((id) => id.endsWith('/secondSites.ts')))
            this.error('行情首屏不应载入建筑图鉴正文，请检查 ' + file)
          for (const dependency of chunk.imports) visit(dependency)
        }
        for (const chunk of Object.values(bundle)) {
          if (
            chunk.type === 'chunk' &&
            (chunk.isEntry || chunk.facadeModuleId?.endsWith('/LiteCity.tsx'))
          )
            visit(chunk.fileName)
        }
      },
    },
    tailwindcss(),
    { name: 'marketverse-loopback', configureServer: localApi, configurePreviewServer: localApi },
  ],
  // A restored dev cache may contain stale hashes for lazy WebGL imports.
  // Keep test sessions independent from a developer's running Vite instance.
  cacheDir: process.env.MARKETVERSE_TEST === '1' ? 'node_modules/.vite-e2e' : undefined,
  optimizeDeps: {
    force: process.env.MARKETVERSE_TEST === '1',
    include: [
      'recharts',
      '@marketverse/storage > dexie',
      '@marketverse/portfolio-engine > decimal.js',
      '@marketverse/storage > zod',
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    hmr: process.env.MARKETVERSE_TEST === '1' ? false : undefined,
  },
  preview: { host: '127.0.0.1' },
  build: {
    license: true,
    rollupOptions: {
      output: {
        // Keep shared React and CommonJS helpers outside the lazy WebGL
        // dependency graph. Otherwise the entry preloads the entire 3D engine.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.endsWith('/topCompanies.ts')) return 'landmarks'
          if (id.endsWith('/stockMarks.ts')) return 'insignia'
          if (
            id.includes('commonjsHelpers.js') ||
            /\/node_modules\/(?:react|react-dom|scheduler)\//.test(id)
          )
            return 'react-runtime'
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'three-webgl'
          if (
            id.includes('/node_modules/@react-three/') ||
            id.includes('/node_modules/three-stdlib/')
          )
            return 'react-three'
          if (id.includes('/node_modules/dexie/')) return 'storage'
          // Cache the validation and decimal routines independently of the
          // company designs and UI, which change more often.
          if (/\/node_modules\/(?:zod|decimal\.js)\//.test(id)) return 'validation'
          if (id.includes('lightweight-charts')) return 'charts'
        },
      },
    },
  },
})
