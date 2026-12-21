/** 进程内准静态数据缓存：提供 TTL、并发加载合并与显式失效。 */

const DEFAULT_TTL_MS = 60_000
const MAX_ENTRIES = 500

interface CacheEntry {
  value: unknown
  expiresAt: number
}

const entries = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<unknown>>()

/** 组合缓存键。 */
function cacheKey(namespace: string, key: string): string {
  return `${namespace}:${key}`
}

/** 清理过期条目，并在达到容量上限时淘汰最早插入的条目。 */
function pruneEntries(now: number): void {
  for (const [key, entry] of entries) {
    if (entry.expiresAt <= now) {
      entries.delete(key)
    }
  }
  while (entries.size >= MAX_ENTRIES) {
    const oldestKey = entries.keys().next().value
    if (oldestKey === undefined) {
      break
    }
    entries.delete(oldestKey)
  }
}

/** 读取或加载准静态数据；同一键的并发请求共享同一次加载。
 * @param namespace - 缓存命名空间
 * @param key - 缓存键
 * @param loader - 未命中时的加载函数
 * @param ttlMs - 缓存有效期（毫秒）
 */
export async function getCachedQuasiStatic<T>(
  namespace: string,
  key: string,
  loader: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const fullKey = cacheKey(namespace, key)
  const now = Date.now()
  const cached = entries.get(fullKey)
  if (cached) {
    if (cached.expiresAt > now) {
      return cached.value as T
    }
    entries.delete(fullKey)
  }
  const pending = inflight.get(fullKey)
  if (pending) {
    return pending as Promise<T>
  }
  const loading: Promise<T> = Promise.resolve().then(loader).then((value) => {
    // 加载期间若已显式失效，则不把旧结果回填到新一轮缓存。
    if (inflight.get(fullKey) === loading) {
      const loadedAt = Date.now()
      pruneEntries(loadedAt)
      entries.set(fullKey, { value, expiresAt: loadedAt + ttlMs })
    }
    return value
  }).finally(() => {
    if (inflight.get(fullKey) === loading) {
      inflight.delete(fullKey)
    }
  })
  inflight.set(fullKey, loading)
  return loading
}

/** 失效指定命名空间下的单个键；省略键时失效整个命名空间。
 * @param namespace - 缓存命名空间
 * @param key - 可选的缓存键
 */
export function invalidateQuasiStatic(namespace: string, key?: string): void {
  if (key !== undefined) {
    const fullKey = cacheKey(namespace, key)
    entries.delete(fullKey)
    inflight.delete(fullKey)
    return
  }
  const prefix = `${namespace}:`
  for (const fullKey of entries.keys()) {
    if (fullKey.startsWith(prefix)) {
      entries.delete(fullKey)
    }
  }
  for (const fullKey of inflight.keys()) {
    if (fullKey.startsWith(prefix)) {
      inflight.delete(fullKey)
    }
  }
}
