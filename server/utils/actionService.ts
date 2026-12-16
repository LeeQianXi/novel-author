import type { ZodType } from 'zod'
import type { RoleName } from '../../app/types/studio'

export interface ActionContext {
  projectId: string
  memberId: string
  role: RoleName
}

export interface ActionDefinition<Input = unknown> {
  name: string
  description: string
  inputSchema: ZodType<Input>
  roles?: readonly RoleName[]
  execute: (input: Input, context: ActionContext) => Promise<unknown> | unknown
}

export type ActionExecutionResult = { ok: true, data: unknown } | { ok: false, error: string }

export class ActionService {
  private actions = new Map<string, ActionDefinition<unknown>>()

  register<Input>(definition: ActionDefinition<Input>) {
    this.actions.set(definition.name, definition as ActionDefinition<unknown>)
    return this
  }

  list(context: Pick<ActionContext, 'role'>) {
    return [...this.actions.values()].filter(action => (
      !action.roles || action.roles.includes(context.role)
    ))
  }

  async execute(
    name: string,
    input: unknown,
    context: ActionContext
  ): Promise<ActionExecutionResult> {
    const action = this.actions.get(name)
    if (!action) {
      return { ok: false, error: `未知 action：${name}` }
    }
    if (action.roles && !action.roles.includes(context.role)) {
      return { ok: false, error: `当前成员无权调用 action：${name}` }
    }
    const parsed = action.inputSchema.safeParse(input)
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues
          .map(issue => `${issue.path.join('.') || 'input'}: ${issue.message}`)
          .join('; ')
      }
    }
    try {
      const data = await action.execute(parsed.data, context)
      return { ok: true, data }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'action 执行失败'
      }
    }
  }
}

export const actionService = new ActionService()
