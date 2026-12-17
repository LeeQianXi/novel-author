<!-- 编辑和提交工单。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { Chapter, Goal } from '~/types/studio'
import { queryKeys } from '~/utils/queryKeys'

const props = defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 工单。 */
  goal?: Goal | null
  /** 章节列表。 */
  chapters: Chapter[]
}>()

const open = defineModel<boolean>('open', { required: true })

const toast = useToast()
const queryCache = useQueryCache()

const goalForm = reactive({
  title: '',
  description: '',
  chapterId: ''
})

const goalSchema = z.object({
  title: z.string().trim().min(1, '请填写目标标题').max(200, '目标标题过长'),
  description: z.string().trim().min(1, '请填写目标描述'),
  chapterId: z.string()
})

const chapterOptions = computed(() => [
  { label: '无关联章节', value: '' },
  ...props.chapters.map(chapter => ({
    label: `${chapter.volume} · ${chapter.title}`,
    value: String(chapter.id)
  }))
])

/** resetForm。 */
function resetForm() {
  goalForm.title = ''
  goalForm.description = ''
  goalForm.chapterId = ''
}

/** 加载form。
 * @param goal - 工单
 */
function loadForm(goal: Goal) {
  goalForm.title = goal.title
  goalForm.description = goal.description
  goalForm.chapterId = goal.chapterId ? String(goal.chapterId) : ''
}

watch(open, (isOpen) => {
  if (!isOpen) {
    return
  }
  if (props.goal) {
    loadForm(props.goal)
  } else {
    resetForm()
  }
}, { immediate: true })

/** 工单 Payload的数据结构。 */
interface GoalPayload {
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 章节ID。 */
  chapterId: number | null
}

const { mutateAsync: saveGoalMutation, isLoading: saving } = useMutation({
  mutation: (payload: GoalPayload) => props.goal
    ? $fetch<Goal>(`/api/novels/${props.projectId}/goals/${props.goal.id}`, { method: 'PATCH', body: payload })
    : $fetch<Goal>(`/api/novels/${props.projectId}/goals`, { method: 'POST', body: payload }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.goals(props.projectId) })
})

/** 保存工单。 */
async function saveGoal() {
  const payload: GoalPayload = {
    title: goalForm.title.trim(),
    description: goalForm.description.trim(),
    chapterId: goalForm.chapterId ? Number(goalForm.chapterId) : null
  }
  try {
    await saveGoalMutation(payload)
    toast.add({
      title: props.goal ? `已更新工单「${payload.title}」` : `已提交工单「${payload.title}」`,
      color: 'success'
    })
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存工单失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="goal ? '编辑工单' : '提交工单'"
  >
    <template #body>
      <UForm
        id="goal-form"
        :schema="goalSchema"
        :state="goalForm"
        class="space-y-4"
        @submit="saveGoal"
      >
        <UFormField
          label="标题"
          name="title"
          required
        >
          <UInput
            v-model="goalForm.title"
            placeholder="例如：查清雾港失踪案的真相"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="工单内容"
          name="description"
          required
        >
          <UTextarea
            v-model="goalForm.description"
            :rows="5"
            autoresize
            :maxrows="12"
            placeholder="描述需要完成的工作与验收要求。"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="关联章节"
          name="chapterId"
        >
          <USelectMenu
            v-model="goalForm.chapterId"
            :items="chapterOptions"
            value-key="value"
            label-key="label"
            :virtualize="true"
            :search-input="{ placeholder: '搜索章节' }"
            placeholder="选择章节"
            class="w-full"
          />
        </UFormField>
      </UForm>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="取消"
          @click="open = false"
        />
        <UButton
          type="submit"
          form="goal-form"
          icon="i-lucide-check"
          :label="goal ? '保存' : '提交工单'"
          :loading="saving"
          :disabled="saving"
        />
      </div>
    </template>
  </USlideover>
</template>
