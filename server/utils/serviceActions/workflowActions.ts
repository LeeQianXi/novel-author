/** 注册任务资料读取、草稿保存与完成动作。 */
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { pool } from '../../database/client.ts'
import { actionService } from '../actionService.ts'
import { scheduleSourceEmbeddingRefresh } from '../embeddingService.ts'
import { completeApprovalReview } from '../repository/approvalRepository.ts'
import { saveTaskChapterDraft } from '../repository/worksRepository.ts'
import { completeTask } from '../repository/taskRepository.ts'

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
      const result = await pool.query(
        `insert into approval (id, novel_id, task_id, kind, title, description, source, risk, evidence, diff, status)
         select $1, t.novel_id, t.id, 'chapter_submit', c.title, '章节草稿审查', t.id, 'medium', $4,
           jsonb_build_array(jsonb_build_object('label', 'chapterId', 'value', c.id::text),
                             jsonb_build_object('label', 'revision', 'value', c.updated_at::text)),
           'queued'
         from task t join novel n on n.id = t.novel_id
         join goal g on g.novel_id = t.novel_id and g.id = t.goal_id
         join chapter c on c.novel_id = g.novel_id and c.id = g.chapter_id
         where n.external_id = $2 and t.id = $3
           and t.status = 'running' and c.status = 'draft' and c.updated_at::text = $5
           and not exists (select 1 from approval a where a.novel_id = t.novel_id
             and a.task_id = t.id and a.kind = 'chapter_submit'
             and a.status in ('queued', 'running', 'pending'))`,
        [id, context.novelId, context.taskId, input.evidence, input.revision]
      )
      if (!result.rowCount) throw new Error('草稿版本已变化、任务不可提交或已有待审查申请')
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
      const chapter = await pool.query<{ id: number, novelId: number }>(
        `select c.id, c.novel_id as "novelId"
         from task t join novel n on n.id = t.novel_id
         join goal g on g.novel_id = t.novel_id and g.id = t.goal_id
         join chapter c on c.novel_id = g.novel_id and c.id = g.chapter_id
         where n.external_id = $1 and t.id = $2`,
        [context.novelId, context.taskId]
      )
      const target = chapter.rows[0]
      if (!target) throw new Error('当前任务未绑定章节')
      if (input.kind === 'chapter') {
        const result = await pool.query(
          `select c.id::text as id, c.title, c.summary
           from chapter_previous p join chapter c on c.id = p.previous_chapter_id and c.novel_id = p.novel_id
           where p.novel_id = $1 and p.chapter_id = $2 and ($3::text is null or c.id::text = $3)
           order by c.id`,
          [target.novelId, target.id, input.id ?? null]
        )
        return { items: input.id ? result.rows : result.rows.map(({ id, title }) => ({ id, title })) }
      }
      if (input.kind === 'node') {
        const result = await pool.query(
          `select n.id::text as id, n.name, n.description, n.data, r.relation, r.note
           from chapter_node_relation r join node n on n.id = r.node_id and n.novel_id = r.novel_id
           where r.novel_id = $1 and r.chapter_id = $2 and ($3::text is null or n.id::text = $3)
           order by n.id`,
          [target.novelId, target.id, input.id ?? null]
        )
        return { items: input.id ? result.rows : result.rows.map(({ id, name }) => ({ id, name })) }
      }
      const result = await pool.query(
        `select r.id::text as id, r.name, r.instruction, r.severity
         from chapter_rule_relation cr join validation_rule r on r.id = cr.rule_id and r.novel_id = cr.novel_id
         where cr.novel_id = $1 and cr.chapter_id = $2 and cr.enabled and r.enabled
           and ($3::text is null or r.id::text = $3) order by r.id`,
        [target.novelId, target.id, input.id ?? null]
      )
      return { items: input.id ? result.rows : result.rows.map(({ id, name }) => ({ id, name })) }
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
      const result = await pool.query(
        `select c.id::text as id, c.title, c.summary, c.content, c.status,
                c.updated_at::text as revision
         from task t join goal g on g.novel_id = t.novel_id and g.id = t.goal_id
         join chapter c on c.novel_id = g.novel_id and c.id = g.chapter_id
         join novel n on n.id = t.novel_id
         where n.external_id = $1 and t.id = $2`,
        [context.novelId, context.taskId]
      )
      if (!result.rows[0]) throw new Error('当前任务未绑定章节')
      return result.rows[0]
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
      const result = await pool.query(
        `insert into approval (id, novel_id, task_id, kind, title, description, source, risk, evidence, diff, status)
         select $1, t.novel_id, t.id, $4, $5, $6, t.id, 'medium', $7, $8::jsonb, 'queued'
         from task t join novel n on n.id = t.novel_id
         where n.external_id = $2 and t.id = $3 and t.status in ('queued', 'running')`,
        [id, context.novelId, context.taskId, input.kind,
          input.title, input.description, input.evidence, JSON.stringify(input.changes)]
      )
      if (!result.rowCount) throw new Error('任务不可提交提议')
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
      return completeApprovalReview({
        projectId: context.novelId,
        approvalId: context.approvalId,
        passed: input.passed,
        summary: input.summary
      })
    }
  })
}
