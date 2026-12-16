import type { RoleName, Task } from '../../app/types/studio'

interface PushTaskInput {
  projectId: string
  title: string
  role: RoleName
  model: string
  summary?: string
}

const tasksByProject = new Map<string, Task[]>()
let taskSequence = 0

function formatTime(date = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
}

export async function listProjectTasks(projectId: string): Promise<Task[]> {
  return (tasksByProject.get(projectId) ?? []).map(task => ({ ...task }))
}

export async function findActiveTaskForRole(
  projectId: string,
  role: RoleName
): Promise<Task | null> {
  const task = (tasksByProject.get(projectId) ?? []).find(item => (
    item.role === role && (item.status === 'queued' || item.status === 'running')
  ))
  return task ? { ...task } : null
}

export async function findProjectTask(
  projectId: string,
  taskId: string
): Promise<Task | null> {
  const task = (tasksByProject.get(projectId) ?? []).find(item => item.id === taskId)
  return task ? { ...task } : null
}

export async function pushProjectTask(input: PushTaskInput): Promise<Task> {
  taskSequence += 1
  const task: Task = {
    id: `task-${Date.now()}-${taskSequence}`,
    projectId: input.projectId,
    title: input.title,
    role: input.role,
    model: input.model,
    status: 'queued',
    updatedAt: formatTime(),
    summary: input.summary ?? ''
  }
  const tasks = tasksByProject.get(input.projectId) ?? []
  tasks.unshift(task)
  tasksByProject.set(input.projectId, tasks)
  return { ...task }
}
