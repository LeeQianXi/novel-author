/** 读取调度成员关联的任务对话。 */
import type { SchedulingConversation } from '../../app/types/scheduling'
import { getConversationMessages, getMemberInbox } from './repository/conversationRepository.ts'
import { getSchedulingMemberDetail } from './repository/schedulingRepository.ts'
import { findActiveTaskForRole } from './repository/taskRepository.ts'

/** 获取conversation For 成员。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 */
export async function getConversationForMember(
  projectId: string,
  memberId: string
): Promise<SchedulingConversation | null> {
  const member = await getSchedulingMemberDetail(projectId, memberId)
  if (!member) {
    return null
  }
  const task = await findActiveTaskForRole(projectId, member.role)
  if (!task) {
    return {
      taskId: null,
      taskTitle: null,
      goalId: null,
      messages: await getMemberInbox(projectId, memberId)
    }
  }
  return {
    taskId: task.id,
    taskTitle: task.title,
    goalId: task.goalId ?? null,
    messages: await getConversationMessages(task.id)
  }
}
