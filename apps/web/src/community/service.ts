import {
  parsePublicCity,
  postId,
  removalKey,
  parseCityPost,
  type CityPost,
  type PublicCity,
} from '@marketverse/shared'

export type Target = { origin: string | null; namespace: string }
type Method = 'GET' | 'POST' | 'DELETE'
const fail = () => new Error('社区返回内容异常，未载入作品。')
async function request(
  url: string,
  target?: Target,
  method: Method = 'GET',
  body?: CityPost,
  token?: string,
) {
  const r = await fetch('/api/community/' + url, {
    method,
    mode: 'same-origin',
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      'X-MarketVerse': '1',
      ...(target && { 'X-MarketVerse-Community': target.namespace }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error('没有连接到社区，请稍后重试。')
  })
  if (!r.ok)
    throw new Error(
      (
        {
          400: '快照格式无效。',
          401: '撤回凭据无效。',
          403: '无权撤回，请核对撤回码。',
          404: '作品已撤回或不存在，请刷新展馆。',
          409: '社区地址已更改，请刷新后重新核对。',
          429: '操作过于频繁，请稍后重试。',
          503: '社区未就绪，请检查本机配置或稍后重试。',
          507: '当前展馆已满。',
        } as Record<number, string>
      )[r.status] ?? '社区服务暂不可用，请核对设置。',
    )
  const value: unknown = await r.json()
  if (!value || typeof value !== 'object') throw fail()
  return value as Record<string, unknown>
}

export async function settings(): Promise<Target> {
  const { origin, namespace } = await request('config')
  if (
    (origin !== null &&
      (typeof origin !== 'string' ||
        !/^https?:\/\//.test(origin) ||
        new URL(origin).origin !== origin)) ||
    typeof namespace !== 'string' ||
    !postId.test(namespace)
  )
    throw fail()
  return { origin, namespace }
}
export async function list(target: Target, before?: string) {
  if (before && !postId.test(before)) throw fail()
  const { cities, more } = await request(
    'cities?limit=24' + (before ? '&before=' + before : ''),
    target,
  )
  if (typeof more !== 'boolean' || !Array.isArray(cities) || cities.length > 24) throw fail()
  const page = cities.map((entry) => {
    const city = parsePublicCity(entry)
    if (!city) throw fail()
    return city
  })
  if (new Set(page.map((i) => i.id)).size !== page.length || (more && !page.length)) throw fail()
  return { cities: page, more }
}
export async function detail(target: Target, id: string) {
  if (!postId.test(id)) throw fail()
  const city = parsePublicCity((await request('cities/' + id, target)).city)
  if (!city || city.id !== id) throw fail()
  return city
}
export async function publish(target: Target, raw: CityPost) {
  const safe = parseCityPost(raw)
  if (!safe) throw fail()
  const value = await request('cities', target, 'POST', safe)
  const city = parsePublicCity(value.city)
  if (
    !city ||
    typeof value.token !== 'string' ||
    !removalKey.test(value.token) ||
    JSON.stringify(safe) !== JSON.stringify(city.post)
  )
    throw fail()
  const key = keyOf(target, city)
  let saved = false
  try {
    localStorage.setItem(key, value.token)
    saved = localStorage.getItem(key) === value.token
  } catch {
    /* Present the recovery code instead. */
  }
  return { city, token: value.token, saved }
}
function keyOf(t: Target, c: PublicCity) {
  return 'marketverse-remove:' + t.namespace + ':' + c.id
}
export function own(t: Target, c: PublicCity) {
  try {
    const token = localStorage.getItem(keyOf(t, c))
    if (token && removalKey.test(token)) return token
  } catch {
    /* Allow manual recovery */
  }
}
export async function withdraw(t: Target, city: PublicCity, token: string) {
  if (!removalKey.test(token) || !postId.test(city.id))
    throw new Error('请核对这幅作品的 64 位撤回码。')
  if ((await request('cities/' + city.id, t, 'DELETE', undefined, token)).removed !== true)
    throw fail()
  try {
    localStorage.removeItem(keyOf(t, city))
  } catch {
    /* Server withdrawal has already succeeded. */
  }
}
