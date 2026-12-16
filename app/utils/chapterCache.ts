import type { ChapterPage } from '~/types/studio'

const DATABASE_NAME = 'novel-author-chapter-cache'
const DATABASE_VERSION = 2
const PAGE_STORE = 'chapter-pages'
const CACHE_TTL = 5 * 60 * 1000

let databasePromise: Promise<IDBDatabase | null> | null = null

function openDatabase() {
  if (!import.meta.client || typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase | null>((resolve) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(PAGE_STORE)) {
          database.createObjectStore(PAGE_STORE)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    })
  }
  return databasePromise
}

function pageKey(projectId: string, volumeId: string, page: number, pageSize: number) {
  return `${projectId}:${volumeId}:${page}:${pageSize}`
}

export async function readChapterPageCache(
  projectId: string,
  volumeId: string,
  page: number,
  pageSize: number
): Promise<ChapterPage | null> {
  const database = await openDatabase()
  if (!database || !database.objectStoreNames.contains(PAGE_STORE)) {
    return null
  }
  return new Promise((resolve) => {
    const request = database.transaction(PAGE_STORE, 'readonly').objectStore(PAGE_STORE).get(pageKey(projectId, volumeId, page, pageSize))
    request.onsuccess = () => {
      const result = request.result as { data?: ChapterPage, cachedAt?: number } | undefined
      if (!result?.data || !result.cachedAt || Date.now() - result.cachedAt > CACHE_TTL) {
        resolve(null)
        return
      }
      resolve(result.data)
    }
    request.onerror = () => resolve(null)
  })
}

export async function writeChapterPageCache(
  projectId: string,
  volumeId: string,
  page: number,
  pageSize: number,
  data: ChapterPage
) {
  const database = await openDatabase()
  if (!database || !database.objectStoreNames.contains(PAGE_STORE)) {
    return
  }
  await new Promise<void>((resolve) => {
    const transaction = database.transaction(PAGE_STORE, 'readwrite')
    transaction.objectStore(PAGE_STORE).put(
      { data, cachedAt: Date.now() },
      pageKey(projectId, volumeId, page, pageSize)
    )
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => resolve()
    transaction.onabort = () => resolve()
  })
}

export async function clearChapterPageCache(projectId: string, volumeId?: string) {
  const database = await openDatabase()
  if (!database || !database.objectStoreNames.contains(PAGE_STORE)) {
    return
  }
  const prefix = volumeId ? `${projectId}:${volumeId}:` : `${projectId}:`
  await new Promise<void>((resolve) => {
    const transaction = database.transaction(PAGE_STORE, 'readwrite')
    const store = transaction.objectStore(PAGE_STORE)
    const request = store.openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) {
        return
      }
      if (String(cursor.key).startsWith(prefix)) {
        cursor.delete()
      }
      cursor.continue()
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => resolve()
    transaction.onabort = () => resolve()
  })
}
