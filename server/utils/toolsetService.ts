/** 汇总和更新作品级工具集开关配置。 */
import type { NovelToolsetsDto, ToolsetGroupDto, UpdateNovelToolsetsDto } from '#shared/types/dto'
import { TOOLSET_GROUP_DEFINITIONS } from '#shared/constants'
import { actionService } from './actionService.ts'
import { applyNovelToolsetChanges, getNovelDisabledActionNames } from './repository/toolsetRepository.ts'
import { publishRealtimeEvent } from './realtime.ts'

/** 读取作品的工具集分组与开关状态。
 * @param novelId - 作品外部 ID
 */
export async function getNovelToolsets(novelId: string): Promise<NovelToolsetsDto> {
  const disabled = await getNovelDisabledActionNames(novelId)
  if (disabled === null) {
    throw createError({ statusCode: 404, message: '作品不存在' })
  }
  const disabledSet = new Set(disabled)
  const groups: ToolsetGroupDto[] = []
  for (const definition of TOOLSET_GROUP_DEFINITIONS) {
    const tools = actionService.listActions()
      .filter(action => action.toolset === definition.key)
      .map((action) => {
        const required = Boolean(action.required)
        return {
          name: action.name,
          title: action.title,
          description: action.description,
          allowedIdentities: [...action.allowedIdentities],
          required,
          enabled: required || !disabledSet.has(action.name)
        }
      })
    if (!tools.length) {
      continue
    }
    groups.push({
      key: definition.key,
      title: definition.title,
      description: definition.description,
      icon: definition.icon,
      tools
    })
  }
  return { novelId, groups }
}

/** 更新作品的工具集开关并发布实时事件。
 * @param novelId - 作品外部 ID
 * @param input - 工具开关变更
 */
export async function updateNovelToolsets(
  novelId: string,
  input: UpdateNovelToolsetsDto
): Promise<NovelToolsetsDto> {
  const actionsByName = new Map(actionService.listActions().map(action => [action.name, action]))
  for (const change of input.changes) {
    const action = actionsByName.get(change.name)
    if (!action) {
      throw createError({ statusCode: 400, message: `未找到工具：${change.name}` })
    }
    if (action.required && !change.enabled) {
      throw createError({ statusCode: 400, message: `必需工具「${action.title}」不能停用` })
    }
  }
  const disabled = await applyNovelToolsetChanges(novelId, input.changes)
  if (disabled === null) {
    throw createError({ statusCode: 404, message: '作品不存在' })
  }
  await publishRealtimeEvent({ type: 'toolsets.changed', novelId, action: 'updated' })
  return getNovelToolsets(novelId)
}
