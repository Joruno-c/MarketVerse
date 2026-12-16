import { exhibit, publicHeaders, type ExhibitDatabase } from './exhibit'

// tools/exhibit.mjs embeds only the public gallery and its local assets.
declare const GALLERY_FILES: Record<string, [string, string]>
export default {
  async fetch(req: Request, env: { DB: ExhibitDatabase }) {
    const url = new URL(req.url)
    if (url.pathname.startsWith('/api/community/cities')) return exhibit(req, env.DB)
    if (
      (req.method !== 'GET' && req.method !== 'HEAD') ||
      !Object.hasOwn(GALLERY_FILES, url.pathname)
    )
      return new Response('页面不存在', { status: 404, headers: publicHeaders })
    const [mime, content] = GALLERY_FILES[url.pathname]
    return new Response(req.method === 'HEAD' ? null : content, {
      headers: {
        ...publicHeaders,
        'Content-Type': mime + '; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    })
  },
}
