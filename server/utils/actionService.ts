/** 注册动作并按任务角色限定工具可见范围与执行权限。 */
import type { ZodType } from 'zod'
import type { RoleName } from '~/types/studio'

/** 动作执行时由服务端注入的任务范围。 */
export interface ActionContext {
  /** 小说ID。 */
  novelId: string
  /** 成员ID。 */
  memberId: string
  /** 角色。 */
  role: RoleName
  /** 任务ID。 */
  taskId: string | null
  /** 工单ID。 */
  goalId: number | null
}

/** 动作的名称、输入结构、角色权限和执行函数。 */
export interface ActionDefinition<Input = unknown> {
  /** 名称。 */
  name: string
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 输入校验结构。 */
  inputSchema: ZodType<Input>
  /** 允许的角色列表。 */
  allowedRoles: readonly RoleName[]
  /** 结束任务。 */
  endsTask?: boolean
  /** 执行动作。 */
  execute: (input: Input, context: ActionContext) => Promise<unknown> | unknown
}

/** 动作执行成功的数据或失败原因。 */
export type ActionExecutionResult = { ok: true, data: unknown } | { ok: false, error: string }

/** 当前任务可见的动作及其执行入口。 */
export interface ScopedActions {
  /** 动作集合。 */
  readonly actions: readonly ActionDefinition<unknown>[]
  /** 执行动作。 */
  execute: (name: string, input: unknown) => Promise<ActionExecutionResult>
}

const RESERVED_INPUT_KEYS = ['novelId', 'projectId', 'role']

/** Action Service的管理与执行逻辑。 */
export class ActionService {
  /** 动作集合。 */
  private actions = new Map<string, ActionDefinition<unknown>>()

  /** 注册动作并拒绝重复名称。
   * @param definition - 动作定义
   */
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

  /** 根据任务角色筛选可用动作。
   * @param context - 上下文
   */
  forContext(context: ActionContext): ScopedActions {
    // 工具列表和执行入口使用同一份角色筛选结果。
    const scopedContext = { ...context }
    const actions = [...this.actions.values()].filter(action => (
      scopedContext.goalId !== null
      && scopedContext.taskId !== null
      && action.allowedRoles.includes(scopedContext.role)
    ))
    const byName = new Map(actions.map(action => [action.name, action]))
    let finished = false
    // 串行执行同一任务的动作，避免完成任务与后续写入并发发生。
    let pending = Promise.resolve()
    return {
      actions,
      execute: (name, input) => {
        const operation = pending.then(async (): Promise<ActionExecutionResult> => {
          if (finished) return { ok: false, error: '任务已结束' }
          const action = byName.get(name)
          const result = await this.execute(action, input, scopedContext)
          // 完成动作成功后，本次任务的动作范围立即关闭。
          if (result.ok && action?.endsTask) finished = true
          return result
        })
        pending = operation.then(() => undefined, () => undefined)
        return operation
      }
    }
  }

  /** 执行已校验的动作。
   * @param action - 动作
   * @param input - 输入
   * @param context - 上下文
   */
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

/** action Service。 */
export const actionService = new ActionService()
