/** 读写作品级工具集开关配置；配置保存在 novel.meta.toolsets 中。 */
import { eq } from 'drizzle-orm'
import { db } from '../../database/client.ts'
import { novel } from '../../database/schema.ts'
import { getCachedQuasiStatic, invalidateQuasiStatic } from '../quasiStaticCache.ts'

const TOOLSET_CACHE = 'novel-toolsets'

/** 判断值是否为普通对象。 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** 从 novel.meta 中读取被停用的动作名称，忽略缺失或非法值。 */
export function readDisabledActions(meta: unknown): string[] {
  if (!isRecord(meta)) return []
  const toolsets = meta.toolsets
  if (!isRecord(toolsets)) return []
  const disabled = toolsets.disabledActions
  if (!Array.isArray(disabled)) return []
  return [...new Set(
    disabled.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
  )]
}

/** 读取作品已停用的工具名称；作品不存在时返回 null。 */
export async function getNovelDisabledActionNames(novelId: string): Promise<string[] | null> {
  return getCachedQuasiStatic(TOOLSET_CACHE, novelId, async () => {
    const [row] = await db.select({ meta: novel.meta }).from(novel)
      .where(eq(novel.externalId, novelId))
      .limit(1)
    return row ? readDisabledActions(row.meta) : null
  })
}

/** 在作品行锁内按变更项更新停用工具列表，返回更新后的停用列表；作品不存在时返回 null。 */
export async function applyNovelToolsetChanges(
  novelId: string,
  changes: Array<{ name: string, enabled: boolean }>
): Promise<string[] | null> {
  const disabled = await db.transaction(async (tx) => {
    const [row] = await tx.select({ id: novel.id, meta: novel.meta }).from(novel)
      .where(eq(novel.externalId, novelId))
      .for('update')
    if (!row) {
      return null
    }
    const meta = isRecord(row.meta) ? row.meta : {}
    const toolsets = isRecord(meta.toolsets) ? meta.toolsets : {}
    const nextDisabled = new Set(readDisabledActions(meta))
    for (const change of changes) {
      if (change.enabled) {
        nextDisabled.delete(change.name)
      } else {
        nextDisabled.add(change.name)
      }
    }
    const sorted = [...nextDisabled].sort()
    await tx.update(novel).set({
      meta: {
        ...meta,
        toolsets: {
          ...toolsets,
          disabledActions: sorted
        }
      }
    }).where(eq(novel.id, row.id))
    return sorted
  })
  if (disabled !== null) {
    invalidateQuasiStatic(TOOLSET_CACHE, novelId)
  }
  return disabled
}

/** 失效作品工具集配置缓存。 */
export function invalidateNovelToolsetCache(novelId: string): void {
  invalidateQuasiStatic(TOOLSET_CACHE, novelId)
}
