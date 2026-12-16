import type { ZodType } from 'zod'
import type { RoleName } from '../../app/types/studio'

export interface ActionContext {
  /** 服务端按当前会话注入，模型输入只包含动作参数。 */
  novelId: string
  memberId: string
  role: RoleName
}

export interface ActionDefinition<Input = unknown> {
  name: string
  title: string
  description: string
  inputSchema: ZodType<Input>
  allowedRoles: readonly RoleName[]
  execute: (input: Input, context: ActionContext) => Promise<unknown> | unknown
}

export type ActionExecutionResult = { ok: true, data: unknown } | { ok: false, error: string }

const RESERVED_INPUT_KEYS = ['novelId', 'projectId', 'role']

export class ActionService {
  private actions = new Map<string, ActionDefinition<unknown>>()

  register<Input>(definition: ActionDefinition<Input>) {
    if (!definition.allowedRoles.length) {
      throw new Error(`action 必须声明 allowedRoles：${definition.name}`)
    }
    this.actions.set(definition.name, definition as ActionDefinition<unknown>)
    return this
  }

  availableTo(role: RoleName) {
    return [...this.actions.values()].filter(action => action.allowedRoles.includes(role))
  }

  async execute(
    name: string,
    input: unknown,
    context: ActionContext
  ): Promise<ActionExecutionResult> {
    const action = this.actions.get(name)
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
