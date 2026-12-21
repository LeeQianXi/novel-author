<!-- 编辑和提交工单。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ChapterVo, GoalVo } from '~/types/vo'

const props = defineProps<{
  /** 项目ID。 */
  novelId: string
  /** 工单。 */
  goal?: GoalVo | null
  /** 章节列表。 */
  chapters: ChapterVo[]
}>()

const open = defineModel<boolean>('open', { required: true })

const toast = useToast()
const queryCache = useQueryCache()

const goalSchema = z.object({
  title: z.string().trim().min(1, '请填写目标标题').max(200, '目标标题过长'),
  description: z.string().trim().min(1, '请填写目标描述'),
  chapterId: z.string()
})
type GoalSchema = z.output<typeof goalSchema>
const goalForm = reactive<Partial<GoalSchema>>({
  title: '',
  description: '',
  chapterId: ''
})

const chapterOptions = computed(() => [
  { label: '无关联章节', value: '' },
  ...props.chapters.map(chapter => ({
    label: `${chapter.volumeTitle} · ${chapter.title}`,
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
function loadForm(goal: GoalVo) {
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
  mutation: async (payload: GoalPayload) => toGoalVo(props.goal
    ? await $fetch<GoalDto>(`/api/novels/${props.novelId}/goals/${props.goal.id}`, { method: 'PATCH', body: payload })
    : await $fetch<GoalDto>(`/api/novels/${props.novelId}/goals`, { method: 'POST', body: payload })),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.goals(props.novelId) })
})

/** 保存工单。 */
async function saveGoal(event: FormSubmitEvent<GoalSchema>) {
  const payload: GoalPayload = {
    title: event.data.title,
    description: event.data.description,
    chapterId: event.data.chapterId ? Number(event.data.chapterId) : null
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
      description: getErrorMessage(error, '请稍后重试'),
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
