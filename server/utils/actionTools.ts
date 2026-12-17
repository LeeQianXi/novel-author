import { tool } from 'ai'
import type { ScopedActions } from './actionService'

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
