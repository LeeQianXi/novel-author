/** 管理整个工作台的全局设置。 */
import type { ProjectGenre, WorkspaceSettings } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

const SETTING_ID = 'default'

/** 全局设置的数据库记录。 */
interface WorkspaceSettingRow {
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

const WORKSPACE_SETTING_SELECT = `
  select default_genre as "defaultGenre", default_target_words as "defaultTargetWords",
    task_refresh_seconds as "taskRefreshSeconds",
    embedding_provider_model as "embeddingProviderModel",
    updated_at as "updatedAt"
  from workspace_setting
  where id = $1
`

/** 将数据库记录转换为全局设置。
 * @param row - 数据库记录
 */
function toWorkspaceSettings(row: WorkspaceSettingRow): WorkspaceSettings {
  return {
    defaultGenre: row.defaultGenre as ProjectGenre,
    defaultTargetWords: row.defaultTargetWords,
    taskRefreshSeconds: row.taskRefreshSeconds,
    embeddingProviderModel: row.embeddingProviderModel,
    updatedAt: row.updatedAt.toISOString()
  }
}

/** 确保全局设置单行记录存在。 */
async function ensureWorkspaceSetting() {
  await pool.query(
    `insert into workspace_setting (id) values ($1) on conflict (id) do nothing`,
    [SETTING_ID]
  )
}

/** 读取工作台全局设置。 */
export async function getWorkspaceSettings(): Promise<WorkspaceSettings> {
  await ensureWorkspaceSetting()
  const result = await pool.query<WorkspaceSettingRow>(
    WORKSPACE_SETTING_SELECT,
    [SETTING_ID]
  )
  const row = result.rows[0]
  if (!row) {
    throw new Error('工作台设置读取失败')
  }
  return toWorkspaceSettings(row)
}

/** 更新工作台全局设置。
 * @param input - 更新内容
 */
export async function updateWorkspaceSettings(input: {
  /** 新建作品默认题材。 */
  defaultGenre?: ProjectGenre
  /** 新建作品默认目标字数。 */
  defaultTargetWords?: number
  /** 任务与审批页刷新间隔（秒）。 */
  taskRefreshSeconds?: number
  /** 工作台级向量化模型全局 ID；null 表示清除配置。 */
  embeddingProviderModel?: string | null
}): Promise<WorkspaceSettings> {
  await ensureWorkspaceSetting()
  const assignments: string[] = []
  const values: unknown[] = [SETTING_ID]
  /** 追加一个更新字段。 */
  function assign(column: string, value: unknown) {
    values.push(value)
    assignments.push(`${column} = $${values.length}`)
  }
  if (input.defaultGenre !== undefined) assign('default_genre', input.defaultGenre)
  if (input.defaultTargetWords !== undefined) assign('default_target_words', input.defaultTargetWords)
  if (input.taskRefreshSeconds !== undefined) assign('task_refresh_seconds', input.taskRefreshSeconds)
  if (input.embeddingProviderModel !== undefined) assign('embedding_provider_model', input.embeddingProviderModel)
  if (!assignments.length) return getWorkspaceSettings()
  assignments.push('updated_at = now()')
  const result = await pool.query<WorkspaceSettingRow>(
    `update workspace_setting
     set ${assignments.join(', ')}
     where id = $1
     returning default_genre as "defaultGenre", default_target_words as "defaultTargetWords",
       task_refresh_seconds as "taskRefreshSeconds",
       embedding_provider_model as "embeddingProviderModel",
       updated_at as "updatedAt"`,
    values
  )
  const row = result.rows[0]
  if (!row) {
    throw new Error('工作台设置更新失败')
  }
  return toWorkspaceSettings(row)
}
