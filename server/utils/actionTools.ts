/** 将当前任务许可的动作转换为模型工具。 */
import { tool } from 'ai'
import type { ScopedActions } from './actionService'

/** 构建action Tools。
 * @param scope - scope
 */
export function buildActionTools(
  scope: ScopedActions
) {
  return Object.fromEntries(
    scope.actions.map(action => [
      action.name,
      tool({
        description: action.description,
        inputSchema: action.inputSchema,
        execute: async (input: unknown) => scope.execute(action.name, input)
      })
    ])
  )
}
