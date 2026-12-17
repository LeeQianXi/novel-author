import type { UIMessage } from 'ai'
import { pool } from '../../database/client.ts'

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

export async function getMemberInbox(projectId: string, memberId: string): Promise<UIMessage[]> {
  const result = await pool.query<{ messages: UIMessage[] }>(
    `select c.messages from conversation c join novel n on n.id = c.novel_id
     where n.external_id = $1 and c.member_id = $2 and c.task_id is null limit 1`,
    [projectId, memberId]
  )
  return result.rows[0]?.messages ?? []
}

export async function saveMemberInbox(projectId: string, memberId: string, messages: UIMessage[]) {
  await pool.query(
    `insert into conversation (novel_id, member_id, messages)
     select id, $2, $3::jsonb from novel where external_id = $1
     on conflict (novel_id, member_id) where task_id is null
     do update set messages = excluded.messages, updated_at = now()`,
    [projectId, memberId, JSON.stringify(messages)]
  )
}
