/** 管理全局模型池条目。 */
import { randomUUID } from 'node:crypto'
import { createError } from 'h3'
import type { AgentIdentity, ModelPoolEntry } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'
import { getModel } from '../modelCatalog.ts'

/** 模型池查询返回的数据库记录。 */
interface ModelPoolRow {
  /** ID。 */
  id: string
  /** 角色。 */
  role: string
  /** 模型全局 ID。 */
  providerModel: string
  /** 模型名称。 */
  modelName: string
  /** 供应方名称。 */
  providerName: string
  /** 副本数。 */
  scale: number
}

const MODEL_POOL_SELECT = `
  select mp.id, mp.role, mp.provider_model as "providerModel",
    pm.name as "modelName", p.name as "providerName", mp.scale
  from model_pool mp
  join provider_model pm on pm.provider_id || ':' || pm.model_id = mp.provider_model
  join provider p on p.id = pm.provider_id
`

const MODEL_POOL_ORDER = `
  order by case mp.role when 'planner' then 0 when 'worker' then 1 when 'checker' then 2 else 10 end,
    case p.id when 'openai' then 0 when 'anthropic' then 1 when 'ollama' then 2
      when 'openrouter' then 3 when 'bge-api' then 4 else 10 end,
    pm.name, mp.id
`

/** 转换为模型池条目。
 * @param row - 数据库记录
 */
function toModelPoolEntry(row: ModelPoolRow): ModelPoolEntry {
  return {
    id: row.id,
    role: row.role as AgentIdentity,
    providerModel: row.providerModel,
    modelName: row.modelName,
    providerName: row.providerName,
    scale: row.scale
  }
}

/** 列出模型池条目。
 * @param role - 可选角色过滤
 */
export async function listModelPool(role?: AgentIdentity): Promise<ModelPoolEntry[]> {
  if (role) {
    const result = await pool.query<ModelPoolRow>(
      `${MODEL_POOL_SELECT} where mp.role = $1 ${MODEL_POOL_ORDER}`,
      [role]
    )
    return result.rows.map(toModelPoolEntry)
  }
  const result = await pool.query<ModelPoolRow>(`${MODEL_POOL_SELECT} ${MODEL_POOL_ORDER}`)
  return result.rows.map(toModelPoolEntry)
}

/** 获取模型池条目。
 * @param id - ID
 */
async function getModelPoolEntry(id: string): Promise<ModelPoolEntry | null> {
  const result = await pool.query<ModelPoolRow>(
    `${MODEL_POOL_SELECT} where mp.id = $1 limit 1`,
    [id]
  )
  return result.rows[0] ? toModelPoolEntry(result.rows[0]) : null
}

/** 创建模型池条目。
 * @param input - 输入
 */
export async function createModelPoolEntry(input: {
  /** Agent 角色。 */
  role: AgentIdentity
  /** 模型全局 ID。 */
  providerModel: string
  /** 副本数。 */
  scale: number
}): Promise<ModelPoolEntry> {
  const model = await getModel(input.providerModel)
  if (!model) {
    throw createError({ statusCode: 400, statusMessage: '模型不存在' })
  }
  if (model.caps.includes('Embedding')) {
    throw createError({ statusCode: 400, statusMessage: '模型池只能选择对话模型' })
  }
  const id = `pool-${randomUUID()}`
  try {
    await pool.query(
      `insert into model_pool (id, role, provider_model, scale)
       values ($1, $2, $3, $4)`,
      [id, input.role, input.providerModel, input.scale]
    )
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
      throw createError({ statusCode: 409, statusMessage: '该角色已配置此模型' })
    }
    throw error
  }
  const created = await getModelPoolEntry(id)
  if (!created) {
    throw new Error('模型池条目创建失败')
  }
  return created
}

/** 更新模型池条目的副本数。
 * @param id - ID
 * @param input - 输入
 */
export async function updateModelPoolEntry(
  id: string,
  input: { scale: number }
): Promise<boolean> {
  const result = await pool.query(
    `update model_pool set scale = $2, updated_at = now() where id = $1`,
    [id, input.scale]
  )
  return Boolean(result.rowCount)
}

/** 删除模型池条目。
 * @param id - ID
 */
export async function deleteModelPoolEntry(id: string): Promise<boolean> {
  const result = await pool.query('delete from model_pool where id = $1', [id])
  return Boolean(result.rowCount)
}
