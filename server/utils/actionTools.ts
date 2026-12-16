import { tool } from 'ai'
import type { ActionContext, ActionDefinition } from './actionService'
import { getActionService } from './actionRegistry'

export function buildActionTools(
  actions: readonly ActionDefinition<unknown>[],
  context: ActionContext
) {
  const actionService = getActionService()
  return Object.fromEntries(
    actions.map(action => [
      action.name,
      tool({
        description: action.description,
        inputSchema: action.inputSchema,
        execute: async (input: unknown) => actionService.execute(action.name, input, context)
      })
    ])
  )
}
