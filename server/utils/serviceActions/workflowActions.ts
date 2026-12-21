/** 注册任务资料读取、草稿保存与完成动作。 */
import { randomUUID } from 'node:crypto'
import { and, asc, eq, inArray, notExists, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../database/client.ts'
import {
  approval,
  chapter,
  chapterNodeRelation,
  chapterPrevious,
  chapterRuleRelation,
  goal,
  node,
  novel,
  task,
  validationRule
} from '../../database/schema.ts'
import { publishRealtimeEvent } from '../realtime.ts'

/** 注册workflow Actions。 */
export function registerWorkflowActions() {
  actionService.register({
    name: 'request_chapter_review',
    title: '放入审批池',
    description: '为当前任务绑定的已保存草稿创建审查申请并放入审批池。',
    inputSchema: z.strictObject({
      revision: z.string().min(1),
      evidence: z.string().trim().min(1)
    }),
    allowedIdentities: ['worker'],
    /** 为当前任务绑定的已保存草稿创建审查申请并放入审批池。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!context.taskId) throw new Error('当前没有任务')
      const id = `approval-${randomUUID()}`
      const [target] = await db.select({
        novelId: task.novelId,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        revision: sql<string>`${chapter.updatedAt}::text`.as('revision')
      }).from(task)
        .innerJoin(novel, eq(novel.id, task.novelId))
        .innerJoin(goal, and(eq(goal.novelId, task.novelId), eq(goal.id, task.goalId)))
        .innerJoin(chapter, and(eq(chapter.novelId, goal.novelId), eq(chapter.id, goal.chapterId)))
        .where(and(
          eq(novel.externalId, context.novelId),
          eq(task.id, context.taskId),
          eq(task.status, 'running'),
          eq(chapter.status, 'draft'),
          sql`${chapter.updatedAt}::text = ${input.revision}`,
          notExists(db.select({ id: approval.id }).from(approval).where(and(
            eq(approval.novelId, task.novelId),
            eq(approval.taskId, task.id),
            eq(approval.kind, 'chapter_submit'),
            inArray(approval.status, ['queued', 'running', 'pending'])
          )))
        ))
        .limit(1)
      if (!target) throw new Error('草稿版本已变化、任务不可提交或已有待审查申请')
      await db.insert(approval).values({
        id,
        novelId: target.novelId,
        taskId: context.taskId,
        kind: 'chapter_submit',
        title: target.chapterTitle,
        description: '章节草稿审查',
        source: context.taskId,
        risk: 'medium',
        evidence: input.evidence,
        diff: [
          { label: 'chapterId', value: String(target.chapterId) },
          { label: 'revision', value: target.revision }
        ],
        status: 'queued'
      })
      await publishRealtimeEvent({
        type: 'queues.changed',
        novelId: context.novelId,
        entity: 'approval',
        entityId: id,
        action: 'created'
      })
      return { id, status: 'queued' }
    }
  })

  actionService.register({
    name: 'complete_task',
    title: '完成任务',
    description: '将当前运行中的任务标记完成，保存最终交接结果。提交前确保所需草稿或提议已保存。',
    inputSchema: z.strictObject({
      summary: z.string().trim().min(1).max(10000)
    }),
    allowedIdentities: ['worker'],
    endsTask: true,
    /** 将当前运行中的任务标记完成，保存最终交接结果。提交前确保所需草稿或提议已保存。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!context.taskId || !(await completeTask(context.novelId, context.taskId, input.summary))) {
        throw new Error('当前任务不可完成')
      }
      wakeModelPool()
      return { id: context.taskId, status: 'done' }
    }
  })

  actionService.register({
    name: 'read_task_references',
    title: '读取任务关联资料',
    description: '查看当前任务章节关联的前文、设定或规则目录；指定目录中的 ID 后读取详情。',
    inputSchema: z.strictObject({
      kind: z.enum(['chapter', 'node', 'rule']),
      id: z.string().min(1).optional()
    }),
    allowedIdentities: ['worker', 'checker'],
    /** 查看当前任务章节关联的前文、设定或规则目录；指定目录中的 ID 后读取详情。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!context.taskId) throw new Error('当前没有任务')
      const [target] = await db.select({
        id: chapter.id,
        novelId: chapter.novelId
      }).from(task)
        .innerJoin(novel, eq(novel.id, task.novelId))
        .innerJoin(goal, and(eq(goal.novelId, task.novelId), eq(goal.id, task.goalId)))
        .innerJoin(chapter, and(eq(chapter.novelId, goal.novelId), eq(chapter.id, goal.chapterId)))
        .where(and(
          eq(novel.externalId, context.novelId),
          eq(task.id, context.taskId)
        ))
        .limit(1)
      if (!target) throw new Error('当前任务未绑定章节')
      if (input.kind === 'chapter') {
        const rows = await db.select({
          id: sql<string>`${chapter.id}::text`.as('id'),
          title: chapter.title,
          summary: chapter.summary
        }).from(chapterPrevious)
          .innerJoin(chapter, and(
            eq(chapter.id, chapterPrevious.previousChapterId),
            eq(chapter.novelId, chapterPrevious.novelId)
          ))
          .where(and(
            eq(chapterPrevious.novelId, target.novelId),
            eq(chapterPrevious.chapterId, target.id),
            input.id !== undefined ? sql`${chapter.id}::text = ${input.id}` : undefined
          ))
          .orderBy(asc(chapter.id))
        return { items: input.id ? rows : rows.map(({ id, title }) => ({ id, title })) }
      }
      if (input.kind === 'node') {
        const rows = await db.select({
          id: sql<string>`${node.id}::text`.as('id'),
          name: node.name,
          description: node.description,
          data: node.data,
          relation: chapterNodeRelation.relation,
          note: chapterNodeRelation.note
        }).from(chapterNodeRelation)
          .innerJoin(node, and(
            eq(node.id, chapterNodeRelation.nodeId),
            eq(node.novelId, chapterNodeRelation.novelId)
          ))
          .where(and(
            eq(chapterNodeRelation.novelId, target.novelId),
            eq(chapterNodeRelation.chapterId, target.id),
            input.id !== undefined ? sql`${node.id}::text = ${input.id}` : undefined
          ))
          .orderBy(asc(node.id))
        return { items: input.id ? rows : rows.map(({ id, name }) => ({ id, name })) }
      }
      const rows = await db.select({
        id: sql<string>`${validationRule.id}::text`.as('id'),
        name: validationRule.name,
        instruction: validationRule.instruction,
        severity: validationRule.severity
      }).from(chapterRuleRelation)
        .innerJoin(validationRule, and(
          eq(validationRule.id, chapterRuleRelation.ruleId),
          eq(validationRule.novelId, chapterRuleRelation.novelId)
        ))
        .where(and(
          eq(chapterRuleRelation.novelId, target.novelId),
          eq(chapterRuleRelation.chapterId, target.id),
          eq(chapterRuleRelation.enabled, true),
          eq(validationRule.enabled, true),
          input.id !== undefined ? sql`${validationRule.id}::text = ${input.id}` : undefined
        ))
        .orderBy(asc(validationRule.id))
      return { items: input.id ? rows : rows.map(({ id, name }) => ({ id, name })) }
    }
  })

  actionService.register({
    name: 'read_task_chapter',
    title: '读取任务章节',
    description: '读取当前任务绑定的章节正文、摘要和版本。保存草稿前使用返回的 revision。',
    inputSchema: z.strictObject({}),
    allowedIdentities: ['worker', 'checker'],
    /** 读取当前任务绑定的章节正文、摘要和版本。保存草稿前使用返回的 revision。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      if (!context.taskId) throw new Error('当前没有任务')
      const [row] = await db.select({
        id: sql<string>`${chapter.id}::text`.as('id'),
        title: chapter.title,
        summary: chapter.summary,
        content: chapter.content,
        status: chapter.status,
        revision: sql<string>`${chapter.updatedAt}::text`.as('revision')
      }).from(task)
        .innerJoin(goal, and(eq(goal.novelId, task.novelId), eq(goal.id, task.goalId)))
        .innerJoin(chapter, and(eq(chapter.novelId, goal.novelId), eq(chapter.id, goal.chapterId)))
        .innerJoin(novel, eq(novel.id, task.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          eq(task.id, context.taskId)
        ))
        .limit(1)
      if (!row) throw new Error('当前任务未绑定章节')
      return row
    }
  })

  actionService.register({
    name: 'save_task_draft',
    title: '保存章节草稿',
    description: '保存当前任务绑定章节的标题、摘要和正文。使用读取章节时获得的 revision；版本变化后需重新读取。',
    inputSchema: z.strictObject({
      revision: z.string().min(1),
      title: z.string().trim().min(1).max(200),
      summary: z.string(),
      content: z.string().min(1)
    }),
    allowedIdentities: ['worker'],
    /** 保存当前任务绑定章节的标题、摘要和正文。使用读取章节时获得的 revision；版本变化后需重新读取。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!context.taskId) throw new Error('当前没有任务')
      const saved = await saveTaskChapterDraft(context.novelId, context.taskId, input.revision, input)
      scheduleSourceEmbeddingRefresh('chapter', saved.id)
      return saved
    }
  })

  actionService.register({
    name: 'propose_change',
    title: '提交变更提议',
    description: '将有证据的状态或设定变更提议放入审批池。每项包含对象、变更前后值及来源。',
    inputSchema: z.strictObject({
      kind: z.enum(['state_extraction', 'setting_change']).default('setting_change').describe('变更类型'),
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().min(1),
      evidence: z.string().trim().min(1),
      changes: z.array(z.strictObject({
        label: z.string().trim().min(1),
        value: z.string().trim().min(1)
      })).min(1).max(100)
    }),
    allowedIdentities: ['worker'],
    /** 将有证据的状态或设定变更提议放入审批池。每项包含对象、变更前后值及来源。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!context.taskId) throw new Error('当前没有任务')
      const id = `approval-${randomUUID()}`
      const [target] = await db.select({ novelId: task.novelId })
        .from(task)
        .innerJoin(novel, eq(novel.id, task.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          eq(task.id, context.taskId),
          inArray(task.status, ['queued', 'running'])
        ))
        .limit(1)
      if (!target) throw new Error('任务不可提交提议')
      await db.insert(approval).values({
        id,
        novelId: target.novelId,
        taskId: context.taskId,
        kind: input.kind,
        title: input.title,
        description: input.description,
        source: context.taskId,
        risk: 'medium',
        evidence: input.evidence,
        diff: input.changes,
        status: 'queued'
      })
      await publishRealtimeEvent({
        type: 'queues.changed',
        novelId: context.novelId,
        entity: 'approval',
        entityId: id,
        action: 'created'
      })
      return { id, status: 'queued' }
    }
  })

  actionService.register({
    name: 'complete_approval',
    title: '提交检查结论',
    description: '提交当前审批的检查结论：通过则进入用户审批队列，不通过则将对应任务重新放回任务池并附上修改意见。',
    inputSchema: z.strictObject({
      passed: z.boolean().describe('检查是否通过'),
      summary: z.string().trim().min(1).max(10000).describe('检查结论；不通过时说明需修改的问题')
    }),
    allowedIdentities: ['checker'],
    endsTask: true,
    /** 提交当前审批的检查结论并自动处理后续流转。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!context.approvalId) throw new Error('当前没有审批')
      const result = await completeApprovalReview({
        novelId: context.novelId,
        approvalId: context.approvalId,
        passed: input.passed,
        summary: input.summary
      })
      if (!input.passed) {
        wakeModelPool()
      }
      return result
    }
  })
}
