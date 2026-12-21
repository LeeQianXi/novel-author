/** 管理整个工作台的全局设置。 */
import { eq, sql } from 'drizzle-orm'
import { db } from '../../database/client.ts'
import { workspaceSetting } from '../../database/schema.ts'
import { publishRealtimeEvent } from '../realtime.ts'

const SETTING_ID = 'default'

/** 全局设置的数据库记录。 */
interface WorkspaceSettingRecord {
  /** 新建作品默认题材。 */
  defaultGenre: string
  /** 新建作品默认目标字数。 */
  defaultTargetWords: number
  /** 任务与审批页刷新间隔（秒）。 */
  taskRefreshSeconds: number
  /** 工作台级向量化模型全局 ID。 */
  embeddingProviderModel: string | null
  /** 更新时间。 */
  updatedAt: Date
}

const WORKSPACE_SETTING_SELECT = {
  defaultGenre: workspaceSetting.defaultGenre,
  defaultTargetWords: workspaceSetting.defaultTargetWords,
  taskRefreshSeconds: workspaceSetting.taskRefreshSeconds,
  embeddingProviderModel: workspaceSetting.embeddingProviderModel,
  updatedAt: workspaceSetting.updatedAt
}

/** 将数据库记录转换为全局设置。
 * @param row - 数据库记录
 */
function toWorkspaceSettings(row: WorkspaceSettingRecord): WorkspaceSettingsDto {
  return {
    defaultGenre: row.defaultGenre,
    defaultTargetWords: row.defaultTargetWords,
    taskRefreshSeconds: row.taskRefreshSeconds,
    embeddingProviderModel: row.embeddingProviderModel,
    updatedAt: row.updatedAt.toISOString()
  }
}

/** 确保全局设置单行记录存在。 */
async function ensureWorkspaceSetting() {
  await db.insert(workspaceSetting)
    .values({ id: SETTING_ID })
    .onConflictDoNothing()
}

/** 读取工作台全局设置。 */
export async function getWorkspaceSettings(): Promise<WorkspaceSettingsDto> {
  await ensureWorkspaceSetting()
  const rows = await db.select(WORKSPACE_SETTING_SELECT)
    .from(workspaceSetting)
    .where(eq(workspaceSetting.id, SETTING_ID))
    .limit(1)
  const row = rows[0]
  if (!row) {
    throw new Error('工作台设置读取失败')
  }
  return toWorkspaceSettings(row)
}

/** 更新工作台全局设置。
 * @param input - 更新内容
 */
export async function updateWorkspaceSettings(input: UpdateWorkspaceSettingsDto): Promise<WorkspaceSettingsDto> {
  const hasUpdates = input.defaultGenre !== undefined
    || input.defaultTargetWords !== undefined
    || input.taskRefreshSeconds !== undefined
    || input.embeddingProviderModel !== undefined
  if (!hasUpdates) return getWorkspaceSettings()
  await ensureWorkspaceSetting()
  const rows = await db.update(workspaceSetting)
    .set({
      ...(input.defaultGenre !== undefined ? { defaultGenre: input.defaultGenre } : {}),
      ...(input.defaultTargetWords !== undefined ? { defaultTargetWords: input.defaultTargetWords } : {}),
      ...(input.taskRefreshSeconds !== undefined ? { taskRefreshSeconds: input.taskRefreshSeconds } : {}),
      ...(input.embeddingProviderModel !== undefined
        ? { embeddingProviderModel: input.embeddingProviderModel }
        : {}),
      updatedAt: sql`now()`
    })
    .where(eq(workspaceSetting.id, SETTING_ID))
    .returning(WORKSPACE_SETTING_SELECT)
  const row = rows[0]
  if (!row) {
    throw new Error('工作台设置更新失败')
  }
  await publishRealtimeEvent({ type: 'settings.changed', action: 'updated' })
  return toWorkspaceSettings(row)
}
