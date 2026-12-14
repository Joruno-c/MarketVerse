import { homedir } from 'node:os'
import { join } from 'node:path'
import { communityHandler, Failure, type Selection } from './http'
import { CityStore, maxCities } from './store'

export type CommunityOptions = {
  directory?: string
  capacity?: number
  postsPerMinute?: number
  pausePublishing?: boolean
}

export function createCommunity(options: CommunityOptions = {}, select?: Selection) {
  const directory = options.directory ?? join(homedir(), '.marketverse', 'community-local')
  const capacity = options.capacity ?? maxCities
  const perMinute = options.postsPerMinute ?? 30
  if (
    !directory.trim() ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1 ||
    capacity > maxCities ||
    !Number.isSafeInteger(perMinute) ||
    perMinute < 1 ||
    perMinute > 60
  )
    throw new Error('无效的社区配置')
  let pending: Promise<CityStore> | undefined
  let closed = false

  async function storage() {
    if (closed) throw new Error('社区已关闭')
    pending ??= CityStore.open(directory).catch((error) => {
      pending = undefined
      throw error
    })
    const db = await pending
    if (closed) throw new Error('社区已关闭')
    return db
  }
  function close() {
    if (closed) return
    closed = true
    void pending?.then((db) => db.close()).catch(() => {})
  }

  const handle = communityHandler(
    async (action, cancelled) => {
      const db = await storage()
      if (cancelled()) return
      switch (action.kind) {
        case 'list': {
          const result = db.list(action.limit, action.before)
          if (!result) throw new Failure(404, '分页位置已失效，请刷新城市列表。')
          return result
        }
        case 'detail': {
          const city = db.get(action.id)
          if (!city) throw new Failure(404, '未找到该城市，可能已撤回。')
          return { city }
        }
        case 'publish': {
          const result = db.publish(action.post, capacity)
          if (!result) throw new Failure(507, '社区已满，暂时无法发布。')
          return result
        }
        case 'withdraw':
          if (!db.revoke(action.id, action.token))
            throw new Failure(403, '撤回密钥不匹配或城市已撤回。')
          return { removed: true }
      }
    },
    select,
    perMinute,
    options.pausePublishing,
  )
  return { handle, close }
}
