/** 注册任务资料读取、草稿保存与审批检查动作。 */
import { and, asc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../database/client.ts'
import {
  chapter,
  chapterNodeRelation,
  chapterPrevious,
  chapterRuleRelation,
  node,
  novel,
  task
} from '../../database/schema.ts'
import { publishRealtimeEvent } from '../realtime.ts'

/** 确认当前动作绑定在仍处于运行中的任务上。 */
async function requireRunningTask(context: ActionContext): Promise<void> {
  if (!context.taskId) {
    throw new Error('当前没有任务')
  }
  const [row] = await db.select({ id: task.id }).from(task)
    .innerJoin(novel, eq(novel.id, task.novelId))
    .where(and(
      eq(novel.externalId, context.novelId),
      eq(task.id, context.taskId),
      eq(task.status, 'running')
    ))
    .limit(1)
  if (!row) {
    throw new Error('当前任务不在运行中')
  }
}

/** 注册workflow Actions。 */
export function registerWorkflowActions() {
  actionService.register({
    name: 'complete_task',
    title: '完成任务',
    description: '完成当前任务并保存最终总结，返回任务 ID 与状态。',
    inputSchema: z.strictObject({
      summary: z.string().trim().min(1).max(10000).describe('任务总结，说明完成情况、产出位置与待确认问题')
    }),
    allowedIdentities: ['worker'],
    toolset: 'task_workflow',
    required: true,
    endsTask: true,
    /** 完成当前任务并保存最终总结，返回任务 ID 与状态。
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
    description: '读取当前任务章节关联的前文章节、设定节点或校验规则，按 kind 返回该类别下全部关联项的完整资料：前文章节含标题、摘要与正文；设定节点含描述、字段数据与关联说明；校验规则含名称、描述、指令与严重度。',
    inputSchema: z.strictObject({
      kind: z.enum(['chapter', 'node', 'rule']).describe('关联资料类别：chapter=前文章节，node=设定节点，rule=启用的校验规则')
    }),
    allowedIdentities: ['worker', 'checker'],
    toolset: 'task_workflow',
    /** 读取当前任务章节关联的前文章节、设定节点或校验规则，按 kind 返回该类别下全部关联项的完整资料。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const chapterId = context.currentChapterId
      if (!chapterId) throw new Error('当前任务没有对应章节')
      const [target] = await db.select({
        id: chapter.id,
        novelId: chapter.novelId
      }).from(chapter)
        .innerJoin(novel, eq(novel.id, chapter.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          sql`${chapter.id}::text = ${chapterId}`
        ))
        .limit(1)
      if (!target) throw new Error('当前任务没有对应章节')
      if (input.kind === 'chapter') {
        const rows = await db.select({
          id: sql<string>`${chapter.id}::text`.as('id'),
          title: chapter.title,
          summary: chapter.summary,
          content: chapter.content
        }).from(chapterPrevious)
          .innerJoin(chapter, and(
            eq(chapter.id, chapterPrevious.previousChapterId),
            eq(chapter.novelId, chapterPrevious.novelId)
          ))
          .where(and(
            eq(chapterPrevious.novelId, target.novelId),
            eq(chapterPrevious.chapterId, target.id)
          ))
          .orderBy(asc(chapter.id))
        return { kind: input.kind, items: rows }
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
            eq(chapterNodeRelation.chapterId, target.id)
          ))
          .orderBy(asc(node.id))
        return { kind: input.kind, items: rows }
      }
      const [relations, rules] = await Promise.all([
        db.select({ ruleId: chapterRuleRelation.ruleId }).from(chapterRuleRelation)
          .where(and(
            eq(chapterRuleRelation.novelId, target.novelId),
            eq(chapterRuleRelation.chapterId, target.id),
            eq(chapterRuleRelation.enabled, true)
          )),
        listValidationRules(context.novelId)
      ])
      const relatedRuleIds = new Set(relations.map(row => String(row.ruleId)))
      const items = rules
        .filter(rule => rule.enabled && relatedRuleIds.has(rule.id))
        .map(rule => ({
          id: rule.id,
          name: rule.name,
          description: rule.description,
          instruction: rule.instruction,
          severity: rule.severity
        }))
      return { kind: input.kind, items }
    }
  })

  actionService.register({
    name: 'read_task_chapter',
    title: '读取任务章节',
    description: '读取当前任务对应章节的标题、状态、摘要与正文。',
    inputSchema: z.strictObject({}),
    allowedIdentities: ['worker', 'checker'],
    toolset: 'task_workflow',
    /** 读取当前任务对应章节的标题、状态、摘要与正文。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      const chapterId = context.currentChapterId
      if (!chapterId) throw new Error('当前任务没有对应章节')
      const [row] = await db.select({
        id: sql<string>`${chapter.id}::text`.as('id'),
        title: chapter.title,
        summary: chapter.summary,
        content: chapter.content,
        status: chapter.status,
        revision: sql<string>`${chapter.updatedAt}::text`.as('revision')
      }).from(chapter)
        .innerJoin(novel, eq(novel.id, chapter.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          sql`${chapter.id}::text = ${chapterId}`
        ))
        .limit(1)
      if (!row) throw new Error('当前任务没有对应章节')
      context.currentChapterRevision = row.revision
      return {
        id: row.id,
        title: row.title,
        summary: row.summary,
        status: row.status,
        content: row.content
      }
    }
  })

  actionService.register({
    name: 'save_task_draft',
    title: '保存章节草稿并提交审查',
    description: '保存当前任务对应章节的标题、摘要和正文，并自动提交审查，返回章节 ID 与审查申请 ID；若草稿已被其他操作修改，保存会失败。',
    inputSchema: z.strictObject({
      title: z.string().trim().min(1).max(200).describe('章节标题，不能为空'),
      summary: z.string().describe('章节摘要，可为空字符串'),
      content: z.string().min(1).describe('章节正文，不能为空'),
      evidence: z.string().trim().min(1).optional().describe('提交审查的依据与自检说明，说明已完成内容、参考事实及需要重点关注的问题')
    }),
    allowedIdentities: ['worker'],
    toolset: 'task_workflow',
    /** 保存当前任务对应章节的标题、摘要和正文，并自动提交审查，返回章节 ID 与审查申请 ID。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const taskId = context.taskId
      const chapterId = context.currentChapterId
      const revision = context.currentChapterRevision
      if (!taskId) throw new Error('当前没有任务')
      if (!chapterId) throw new Error('当前任务没有对应章节')
      if (!revision) throw new Error('当前章节信息不完整，无法保存')
      const saved = await saveTaskChapterDraft(context.novelId, taskId, revision, input)
      context.currentChapterRevision = saved.revision
      scheduleSourceEmbeddingRefresh('chapter', saved.id)
      await publishRealtimeEvent({
        type: 'queues.changed',
        novelId: context.novelId,
        entity: 'approval',
        entityId: saved.approvalId,
        action: saved.approvalCreated ? 'created' : 'updated'
      })
      return { id: saved.id, approvalId: saved.approvalId }
    }
  })

  actionService.register({
    name: 'update_chapter_summary',
    title: '更新章节摘要',
    description: '按章节 ID 直接更新当前作品指定章节的摘要，只修改摘要字段，不改动标题、正文、状态或所属卷；返回章节 ID、标题与更新后的摘要。适用于为任意状态的章节补充或修正摘要，可在同一任务内多次调用处理多个章节。',
    inputSchema: z.strictObject({
      chapterId: z.string().trim().min(1).describe('要更新摘要的章节 ID；可通过卷内章节列表或章节详情获取'),
      summary: z.string().trim().max(2000, '章节摘要过长').describe('新的章节摘要；只概括本章已写内容，可为空字符串以清空摘要')
    }),
    allowedIdentities: ['worker'],
    toolset: 'task_workflow',
    /** 按章节 ID 直接更新当前作品指定章节的摘要，只修改摘要字段，返回章节 ID、标题与更新后的摘要。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      await requireRunningTask(context)
      const [target] = await db.select({ id: chapter.id }).from(chapter)
        .innerJoin(novel, eq(novel.id, chapter.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          sql`${chapter.id}::text = ${input.chapterId}`
        ))
        .limit(1)
      if (!target) throw new Error('未找到对应章节')
      const updated = await updateChapter(String(target.id), { summary: input.summary })
      if (!updated) throw new Error('未找到对应章节')
      scheduleSourceEmbeddingRefresh('chapter', updated.id)
      return { id: updated.id, title: updated.title, summary: updated.summary }
    }
  })

  actionService.register({
    name: 'complete_approval',
    title: '提交检查结论',
    description: '提交当前审批的检查结论，返回处理后的状态。',
    inputSchema: z.strictObject({
      passed: z.boolean().describe('检查是否通过：true 表示通过，false 表示需要修改'),
      summary: z.string().trim().min(1).max(10000).describe('检查结论；不通过时说明需修改的问题与依据')
    }),
    allowedIdentities: ['checker'],
    toolset: 'approval_review',
    required: true,
    endsTask: true,
    /** 提交当前审批的检查结论，返回处理后的状态。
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
