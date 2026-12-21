/** 注册动作并按任务身份限定工具可见范围与执行权限。 */
import type { ZodType } from 'zod'
import { TOOLSET_KEYS } from '#shared/types/enums'
import type { ToolsetKey } from '#shared/types/enums'
import { getNovelDisabledActionNames } from './repository/toolsetRepository.ts'

/** 动作执行时由服务端注入的处理范围。 */
export interface ActionContext {
  /** 小说ID。 */
  novelId: string
  /** Agent 身份。 */
  identity: AgentIdentity
  /** 任务ID。 */
  taskId: string | null
  /** 工单ID。 */
  goalId: number | null
  /** 审批ID。 */
  approvalId: string | null
  /** 当前处理对象绑定章节的 ID；由服务端注入。 */
  currentChapterId: string | null
  /** 当前处理对象绑定章节的版本标识；由服务端注入并在章节读取、保存后更新。 */
  currentChapterRevision: string | null
}

/** 根据动作上下文解析输入校验结构。 */
export type ActionInputSchemaResolver<Input = unknown> = (
  context: ActionContext
) => ZodType<Input> | Promise<ZodType<Input>>

/** 动作输入校验结构，可为静态 schema 或按上下文动态组装。 */
export type ActionInputSchema<Input = unknown> = ZodType<Input> | ActionInputSchemaResolver<Input>

/** 动作的名称、输入结构、身份权限和执行函数。 */
export interface ActionDefinition<Input = unknown> {
  /** 名称。 */
  name: string
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 输入校验结构。 */
  inputSchema: ActionInputSchema<Input>
  /** 允许的身份列表。 */
  allowedIdentities: readonly AgentIdentity[]
  /** 所属工具集分组。 */
  toolset: ToolsetKey
  /** 是否为必需工具；必需工具不能被作品级工具集开关停用。 */
  required?: boolean
  /** 结束任务。 */
  endsTask?: boolean
  /** 执行动作。 */
  execute: (input: Input, context: ActionContext) => Promise<unknown> | unknown
}

/** 已解析输入结构的动作定义。 */
export interface ResolvedActionDefinition<Input = unknown> extends Omit<ActionDefinition<Input>, 'inputSchema'> {
  /** 已解析的输入校验结构。 */
  inputSchema: ZodType<Input>
}

/** 动作执行成功的数据或失败原因。 */
export type ActionExecutionResult = { ok: true, data: unknown } | { ok: false, error: string }

/** 当前任务可见的动作及其执行入口。 */
export interface ScopedActions {
  /** 动作集合。 */
  readonly actions: readonly ResolvedActionDefinition<unknown>[]
  /** 执行动作。 */
  execute: (name: string, input: unknown) => Promise<ActionExecutionResult>
}

const RESERVED_INPUT_KEYS = [
  'novelId',
  'identity',
  'role',
  'goalId',
  'taskId',
  'approvalId',
  'currentChapterId',
  'currentChapterRevision'
]

/** Action Service的管理与执行逻辑。 */
export class ActionService {
  /** 动作集合。 */
  private actions = new Map<string, ActionDefinition<unknown>>()

  /** 注册动作并校验名称、描述、身份白名单与重复名称。
   * @param definition - 动作定义
   */
  register<Input>(definition: ActionDefinition<Input>) {
    if (!/^[a-z][a-z0-9_]*$/.test(definition.name)) {
      throw new Error(`action 名称必须为小写蛇形：${definition.name}`)
    }
    if (!definition.title.trim() || !definition.description.trim()) {
      throw new Error(`action 必须声明 title 与 description：${definition.name}`)
    }
    if (!definition.allowedIdentities.length) {
      throw new Error(`action 必须声明 allowedIdentities：${definition.name}`)
    }
    const invalidIdentity = definition.allowedIdentities.find(identity => !AGENT_IDENTITIES.includes(identity))
    if (invalidIdentity) {
      throw new Error(`action 声明了未知身份：${definition.name} (${invalidIdentity})`)
    }
    if (!TOOLSET_KEYS.includes(definition.toolset)) {
      throw new Error(`action 声明了未知工具集：${definition.name} (${definition.toolset})`)
    }
    if (this.actions.has(definition.name)) {
      throw new Error(`action 已注册：${definition.name}`)
    }
    this.actions.set(definition.name, definition as ActionDefinition<unknown>)
    return this
  }

  /** 返回全部已注册动作（按注册顺序）。
   */
  listActions(): readonly ActionDefinition<unknown>[] {
    return [...this.actions.values()]
  }

  /** 根据任务身份筛选可用动作并解析输入结构。
   * @param context - 上下文
   */
  async forContext(context: ActionContext): Promise<ScopedActions> {
    // 工具声明和执行入口使用同一份身份筛选、作品级开关与输入结构解析结果；固定标识由服务端通过上下文注入。
    const scopedContext = { ...context }
    const disabledActions = new Set((await getNovelDisabledActionNames(scopedContext.novelId)) ?? [])
    const actions = await Promise.all(
      [...this.actions.values()]
        .filter(action => action.allowedIdentities.includes(scopedContext.identity)
          && (action.required || !disabledActions.has(action.name)))
        .map(async (action): Promise<ResolvedActionDefinition<unknown>> => ({
          ...action,
          inputSchema: typeof action.inputSchema === 'function'
            ? await action.inputSchema(scopedContext)
            : action.inputSchema
        }))
    )
    const byName = new Map(actions.map(action => [action.name, action]))
    let finished = false
    // 串行执行同一任务的动作，避免完成任务与后续写入并发发生。
    let pending = Promise.resolve()
    return {
      actions,
      execute: (name, input) => {
        const operation = pending.then(async (): Promise<ActionExecutionResult> => {
          if (finished) return { ok: false, error: '当前处理已结束' }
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
    action: ResolvedActionDefinition<unknown> | undefined,
    input: unknown,
    context: ActionContext
  ): Promise<ActionExecutionResult> {
    // 未注册与当前 identity 无权限时返回完全相同的结果。
    if (!action || !action.allowedIdentities.includes(context.identity)) {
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

registerPoolActions()
registerGoalActions()
registerNovelReadActions()
registerNodeActions()
registerNovelSearchActions()
registerWorkflowActions()
