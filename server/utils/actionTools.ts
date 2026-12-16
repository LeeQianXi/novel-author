import { tool } from 'ai'
import { actionService, type ActionContext } from './actionService'

export function buildActionTools(context: ActionContext) {
  return Object.fromEntries(
    actionService.list(context).map(action => [
      action.name,
      tool({
        description: action.description,
        inputSchema: action.inputSchema,
        execute: async (input: unknown) => actionService.execute(action.name, input, context)
      })
    ])
  )
}
