/** 按任务或成员保存和读取对话。 */
import type { UIMessage } from 'ai'
import { pool } from '../../database/client.ts'

/** 获取conversation 消息列表。
 * @param taskId - 任务 ID
 */
export async function getConversationMessages(taskId: string): Promise<UIMessage[]> {
  const result = await pool.query<{ messages: UIMessage[] }>(
    `select messages
     from conversation
     where task_id = $1
     limit 1`,
    [taskId]
  )
  return result.rows[0]?.messages ?? []
}

/** 保存conversation 消息列表。
 * @param taskId - 任务 ID
 * @param messages - 消息列表
 */
export async function saveConversationMessages(
  taskId: string,
  messages: UIMessage[]
): Promise<boolean> {
  const result = await pool.query(
    `insert into conversation (task_id, novel_id, goal_id, member_id, messages)
     select t.id, t.novel_id, t.goal_id, t.role, $2::jsonb
     from task t
     where t.id = $1
     on conflict (task_id)
     do update set messages = excluded.messages, updated_at = now()`,
    [taskId, JSON.stringify(messages)]
  )
  return Boolean(result.rowCount)
}

/** 获取成员 Inbox。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 */
export async function getMemberInbox(projectId: string, memberId: string): Promise<UIMessage[]> {
  const result = await pool.query<{ messages: UIMessage[] }>(
    `select c.messages from conversation c join novel n on n.id = c.novel_id
     where n.external_id = $1 and c.member_id = $2 and c.task_id is null limit 1`,
    [projectId, memberId]
  )
  return result.rows[0]?.messages ?? []
}

/** 保存成员 Inbox。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 * @param messages - 消息列表
 */
export async function saveMemberInbox(projectId: string, memberId: string, messages: UIMessage[]) {
  await pool.query(
    `insert into conversation (novel_id, member_id, messages)
     select id, $2, $3::jsonb from novel where external_id = $1
     on conflict (novel_id, member_id) where task_id is null
     do update set messages = excluded.messages, updated_at = now()`,
    [projectId, memberId, JSON.stringify(messages)]
  )
}
