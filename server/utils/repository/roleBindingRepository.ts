/** 管理角色与模型的配置关系。 */
import type { PoolClient } from 'pg'
import type { RoleBinding, RoleName } from '~/types/studio.ts'
import { EMBEDDING_ROLE } from '~/types/enums.ts'
import { pool } from '../../database/client.ts'
import { modelGlobalId, resolveModelRef } from '../modelCatalog.ts'

/** 角色模型配置的数据库记录。 */
interface RoleBindingRow {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 角色。 */
  role: string
  /** 主用供应方ID。 */
  primaryProviderId: string
  /** 主用模型ID。 */
  primaryModelId: string
  /** 备用供应方ID。 */
  backupProviderId: string | null
  /** 备用模型ID。 */
  backupModelId: string | null
  /** 输出。 */
  output: string
  /** 权限范围。 */
  permission: string
}

/** 角色绑定的主用与备用模型引用。 */
export interface RoleBindingModelRefs {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 角色。 */
  role: RoleName
  /** 主用供应方ID。 */
  primaryProviderId: string
  /** 主用模型ID。 */
  primaryModelId: string
  /** 备用供应方ID。 */
  backupProviderId: string | null
  /** 备用模型ID。 */
  backupModelId: string | null
  /** 输出。 */
  output: string
  /** 权限范围。 */
  permission: string
}

const ROLE_BINDING_SELECT = `
  select rb.id, n.external_id as "projectId", rb.role,
    rb.primary_provider_id as "primaryProviderId", rb.primary_model_id as "primaryModelId",
    rb.backup_provider_id as "backupProviderId", rb.backup_model_id as "backupModelId",
    rb.output, rb.permission
  from role_binding rb
  join novel n on n.id = rb.novel_id
`

const DEFAULT_ROLE_DEFINITIONS = [
  { role: 'lead_editor', output: '锚点、大纲或 patch 提议', permission: '不改正文' },
  { role: 'author', output: '章节草稿', permission: '只写草稿' },
  { role: 'continuity_reviewer', output: '带证据的 issue 列表', permission: '只读' },
  { role: 'state_extractor', output: '状态 / 关系 change 提议', permission: '只提议' },
  { role: 'style_editor', output: '修订稿', permission: '只写草稿 / 修订稿' },
  { role: EMBEDDING_ROLE, output: '文本向量', permission: '只读' },
  { role: 'worldbuilding_manager', output: '世界观节点与关系维护', permission: '只写设定草稿' }
] as const

/** 转换为角色绑定。
 * @param row - 数据库记录
 */
function toRoleBinding(row: RoleBindingRow): RoleBinding {
  return {
    id: row.id,
    projectId: row.projectId,
    role: row.role as RoleName,
    primary: modelGlobalId(row.primaryProviderId, row.primaryModelId),
    backup: row.backupProviderId && row.backupModelId
      ? modelGlobalId(row.backupProviderId, row.backupModelId)
      : '',
    output: row.output,
    permission: row.permission
  }
}

/** 列出角色 绑定列表。 */
export async function listRoleBindings(): Promise<RoleBinding[]> {
  await ensureDefaultRoleBindings()
  const result = await pool.query<RoleBindingRow>(
    `${ROLE_BINDING_SELECT} order by rb.novel_id, rb.id`
  )
  return result.rows.map(toRoleBinding)
}

/** 获取角色绑定。
 * @param id - ID
 */
export async function getRoleBinding(id: string): Promise<RoleBinding | null> {
  const result = await pool.query<RoleBindingRow>(
    `${ROLE_BINDING_SELECT} where rb.id = $1 limit 1`,
    [id]
  )
  return result.rows[0] ? toRoleBinding(result.rows[0]) : null
}

/** 获取角色 绑定 Refs。
 * @param id - ID
 */
export async function getRoleBindingRefs(id: string): Promise<RoleBindingModelRefs | null> {
  const result = await pool.query<RoleBindingRow>(
    `${ROLE_BINDING_SELECT} where rb.id = $1 limit 1`,
    [id]
  )
  const row = result.rows[0]
  if (!row) {
    return null
  }
  return {
    id: row.id,
    projectId: row.projectId,
    role: row.role as RoleName,
    primaryProviderId: row.primaryProviderId,
    primaryModelId: row.primaryModelId,
    backupProviderId: row.backupProviderId,
    backupModelId: row.backupModelId,
    output: row.output,
    permission: row.permission
  }
}

/** 获取角色 绑定 By 项目 角色。
 * @param projectId - 项目 ID
 * @param role - 角色
 */
export async function getRoleBindingByProjectRole(
  projectId: string,
  role: RoleName
): Promise<RoleBindingModelRefs | null> {
  const result = await pool.query<RoleBindingRow>(
    `${ROLE_BINDING_SELECT} where n.external_id = $1 and rb.role = $2 limit 1`,
    [projectId, role]
  )
  const row = result.rows[0]
  if (!row) {
    return null
  }
  return {
    id: row.id,
    projectId: row.projectId,
    role: row.role as RoleName,
    primaryProviderId: row.primaryProviderId,
    primaryModelId: row.primaryModelId,
    backupProviderId: row.backupProviderId,
    backupModelId: row.backupModelId,
    output: row.output,
    permission: row.permission
  }
}

/** 更新角色绑定。
 * @param id - ID
 * @param patch - 更新内容
 */
export async function updateRoleBinding(
  id: string,
  patch: { primary?: string, backup?: string }
): Promise<RoleBinding | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const current = await getRoleBindingRefs(id)
    if (!current) {
      await client.query('rollback')
      return null
    }
    let primaryProviderId = current.primaryProviderId
    let primaryModelId = current.primaryModelId
    if (patch.primary !== undefined) {
      if (!patch.primary) {
        throw new Error('主模型不能为空')
      }
      const primary = resolveModelRef(patch.primary)
      primaryProviderId = primary.providerId
      primaryModelId = primary.modelId
    }

    let backupProviderId = current.backupProviderId
    let backupModelId = current.backupModelId
    if (patch.backup !== undefined) {
      if (patch.backup) {
        const backup = resolveModelRef(patch.backup)
        backupProviderId = backup.providerId
        backupModelId = backup.modelId
      } else {
        backupProviderId = null
        backupModelId = null
      }
    } else if (current.role === EMBEDDING_ROLE && patch.primary !== undefined) {
      backupProviderId = primaryProviderId
      backupModelId = primaryModelId
    }

    await client.query(
      `update role_binding
       set primary_provider_id = $2, primary_model_id = $3,
           backup_provider_id = $4, backup_model_id = $5, updated_at = now()
       where id = $1`,
      [id, primaryProviderId, primaryModelId, backupProviderId, backupModelId]
    )
    await client.query('commit')
    return getRoleBinding(id)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 处理ensure 默认 角色 绑定列表 For 小说。
 * @param client - client
 * @param novelId - 小说 ID
 * @param externalId - 对外ID
 */
async function ensureDefaultRoleBindingsForNovel(
  client: PoolClient,
  novelId: number,
  externalId: string
): Promise<void> {
  const existing = await client.query<{ role: string }>(
    'select role from role_binding where novel_id = $1',
    [novelId]
  )
  const existingRoles = new Set(existing.rows.map(row => row.role))
  const missing = DEFAULT_ROLE_DEFINITIONS.filter(binding => !existingRoles.has(binding.role))
  if (!missing.length) {
    return
  }
  const models = await client.query<{ providerId: string, modelId: string, caps: string[] }>(
    `select pm.provider_id as "providerId", pm.model_id as "modelId", pm.caps
     from provider_model pm
     join provider p on p.id = pm.provider_id
     order by case p.id
       when 'openai' then 0 when 'anthropic' then 1 when 'ollama' then 2
       when 'openrouter' then 3 when 'bge-api' then 4 else 10 end,
       p.created_at, pm.name, pm.model_id`
  )
  const chatModels = models.rows.filter(model =>
    !(Array.isArray(model.caps) && model.caps.includes('Embedding'))
  )
  const embeddingModels = models.rows.filter(model =>
    Array.isArray(model.caps) && model.caps.includes('Embedding')
  )

  for (const binding of missing) {
    const candidates = binding.role === EMBEDDING_ROLE ? embeddingModels : chatModels
    const primary = candidates[0]
    if (!primary) {
      continue
    }
    const backup = binding.role === EMBEDDING_ROLE
      ? primary
      : candidates[1] ?? primary
    await client.query(
      `insert into role_binding
         (id, novel_id, role, primary_provider_id, primary_model_id,
          backup_provider_id, backup_model_id, output, permission)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        `rb-${externalId}-${DEFAULT_ROLE_DEFINITIONS.findIndex(item => item.role === binding.role) + 1}`,
        novelId,
        binding.role,
        primary.providerId,
        primary.modelId,
        backup?.providerId ?? null,
        backup?.modelId ?? null,
        binding.output,
        binding.permission
      ]
    )
  }
}

/** 创建默认 角色 绑定列表。
 * @param client - client
 * @param novelId - 小说 ID
 * @param externalId - 对外ID
 */
export async function createDefaultRoleBindings(
  client: PoolClient,
  novelId: number,
  externalId: string
): Promise<void> {
  await ensureDefaultRoleBindingsForNovel(client, novelId, externalId)
}

/** ensure默认角色绑定列表。 */
export async function ensureDefaultRoleBindings(): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const projects = await client.query<{ id: number, externalId: string }>(
      'select id, external_id as "externalId" from novel order by id'
    )
    for (const project of projects.rows) {
      await ensureDefaultRoleBindingsForNovel(client, project.id, project.externalId)
    }
    await client.query('commit')
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
