import type { ZodType } from 'zod'
import type { RoleName } from '~/types/studio'

export interface ActionContext {
  novelId: string
  memberId: string
  role: RoleName
  taskId: string | null
  goalId: number | null
}

export interface ActionDefinition<Input = unknown> {
  name: string
  title: string
  description: string
  inputSchema: ZodType<Input>
  allowedRoles: readonly RoleName[]
  endsTask?: boolean
  execute: (input: Input, context: ActionContext) => Promise<unknown> | unknown
}

export type ActionExecutionResult = { ok: true, data: unknown } | { ok: false, error: string }

export interface ScopedActions {
  readonly actions: readonly ActionDefinition<unknown>[]
  execute: (name: string, input: unknown) => Promise<ActionExecutionResult>
}

const RESERVED_INPUT_KEYS = ['novelId', 'projectId', 'role']

export class ActionService {
  private actions = new Map<string, ActionDefinition<unknown>>()

  register<Input>(definition: ActionDefinition<Input>) {
    if (!definition.allowedRoles.length) {
      throw new Error(`action 必须声明 allowedRoles：${definition.name}`)
    }
    if (this.actions.has(definition.name)) {
      throw new Error(`action 已注册：${definition.name}`)
    }
    this.actions.set(definition.name, definition as ActionDefinition<unknown>)
    return this
  }

  forContext(context: ActionContext): ScopedActions {
    const scopedContext = { ...context }
    const actions = [...this.actions.values()].filter(action => (
      scopedContext.goalId !== null
      && scopedContext.taskId !== null
      && action.allowedRoles.includes(scopedContext.role)
    ))
    const byName = new Map(actions.map(action => [action.name, action]))
    let finished = false
    let pending = Promise.resolve()
    return {
      actions,
      execute: (name, input) => {
        const operation = pending.then(async (): Promise<ActionExecutionResult> => {
          if (finished) return { ok: false, error: '任务已结束' }
          const action = byName.get(name)
          const result = await this.execute(action, input, scopedContext)
          if (result.ok && action?.endsTask) finished = true
          return result
        })
        pending = operation.then(() => undefined, () => undefined)
        return operation
      }
    }
  }

  private async execute(
    action: ActionDefinition<unknown> | undefined,
    input: unknown,
    context: ActionContext
  ): Promise<ActionExecutionResult> {
    // 未注册与当前 role 无权限时返回完全相同的结果。
    if (!action || !action.allowedRoles.includes(context.role)) {
      return { ok: false, error: '未找到 action' }
    }
    if (
      input
      && typeof input === 'object'
      && !Array.isArray(input)
      && RESERVED_INPUT_KEYS.some(key => key in input)
    ) {
      return { ok: false, error: 'action 参数无效' }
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
