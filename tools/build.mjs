import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

await build({
  entryPoints: {
    MarketVerse: 'apps/gateway/src/standalone.ts',
    Feeds: 'apps/gateway/src/verifyFeeds.ts',
    Community: 'apps/gateway/src/community/standalone.ts',
  },
  outdir: 'dist',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  legalComments: 'inline',
})
const notices = await Promise.all(
  [
    'dist/web/.vite/license.md',
    'apps/gateway/node_modules/zod/LICENSE',
    'packages/market-engine/node_modules/hyparquet/LICENSE',
    'packages/market-engine/node_modules/fflate/LICENSE',
    'packages/market-engine/node_modules/opencc-js/LICENSE',
    'packages/market-engine/node_modules/opencc-js/THIRD_PARTY_LICENSES.md',
    'packages/market-engine/node_modules/opencc-js/LICENSES/Apache-2.0.txt',
    'apps/web/node_modules/@fontsource-variable/inter/LICENSE',
    'apps/web/node_modules/@fontsource-variable/space-grotesk/LICENSE',
    'docs/MARKS.md',
  ].map(
    async (file) => file.split('/').slice(-2).join('/') + '\n\n' + (await readFile(file, 'utf8')),
  ),
)
await writeFile('dist/THIRD_PARTY_NOTICES.txt', notices.join('\n\n--------------------\n\n'))
