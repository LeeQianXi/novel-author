<!-- 编辑和提交工单。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { GoalVo } from '~/types/vo'

const props = defineProps<{
  /** 项目ID。 */
  novelId: string
  /** 工单。 */
  goal?: GoalVo | null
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

/** 章节下拉选项。 */
interface ChapterSelectItem {
  /** 展示名称。 */
  label: string
  /** 章节 ID 字符串。 */
  value: string
}

const searchTerm = ref('')
const debouncedSearch = ref('')

watchDebounced(searchTerm, (value) => {
  debouncedSearch.value = value.trim()
}, { debounce: 250 })

const {
  data: chapterOptionsData,
  error: chapterOptionsQueryError,
  refresh: refreshChapterOptions,
  isLoading: chapterOptionsLoading
} = useChapterOptionsQuery(
  () => props.novelId,
  () => debouncedSearch.value,
  () => open.value
)

/** 无关联章节选项值；Combobox 不允许使用空字符串作为选项值。 */
const NO_CHAPTER_VALUE = '__none__'

const selectedChapterItem = ref<ChapterSelectItem | null>(null)

const chapterOptions = computed(() => {
  const options = new Map<string, ChapterSelectItem>()
  options.set(NO_CHAPTER_VALUE, { label: '无关联章节', value: NO_CHAPTER_VALUE })
  if (selectedChapterItem.value) {
    options.set(selectedChapterItem.value.value, selectedChapterItem.value)
  }
  for (const option of chapterOptionsData.value) {
    options.set(option.id, {
      label: `${option.volumeTitle} · ${option.title}`,
      value: option.id
    })
  }
  return [...options.values()]
})

watch([() => goalForm.chapterId, chapterOptionsData], ([value, options]) => {
  if (!value || value === NO_CHAPTER_VALUE) {
    selectedChapterItem.value = null
    return
  }
  const matched = options.find(option => option.id === value)
  if (matched) {
    selectedChapterItem.value = {
      label: `${matched.volumeTitle} · ${matched.title}`,
      value: matched.id
    }
  } else if (selectedChapterItem.value?.value !== value) {
    selectedChapterItem.value = {
      label: `章节 #${value}`,
      value
    }
  }
})

const chapterOptionsError = computed(() => (
  chapterOptionsQueryError.value ? getErrorMessage(chapterOptionsQueryError.value, '加载章节选项失败') : ''
))

/** resetForm。 */
function resetForm() {
  selectedChapterItem.value = null
  goalForm.title = ''
  goalForm.description = ''
  goalForm.chapterId = NO_CHAPTER_VALUE
}

/** 加载form。
 * @param goal - 工单
 */
function loadForm(goal: GoalVo) {
  goalForm.title = goal.title
  goalForm.description = goal.description
  if (goal.chapterId) {
    selectedChapterItem.value = {
      label: goal.chapterTitle ?? `章节 #${goal.chapterId}`,
      value: String(goal.chapterId)
    }
    goalForm.chapterId = String(goal.chapterId)
  } else {
    selectedChapterItem.value = null
    goalForm.chapterId = NO_CHAPTER_VALUE
  }
}

watch(open, (isOpen) => {
  if (!isOpen) {
    searchTerm.value = ''
    debouncedSearch.value = ''
    return
  }
  if (props.goal) {
    loadForm(props.goal)
  } else {
    resetForm()
  }
}, { immediate: true })

const { mutateAsync: saveGoalMutation, isLoading: saving } = useMutation({
  mutation: async (payload: CreateGoalDto) => toGoalVo(props.goal
    ? await $fetch<GoalDto>(`/api/novels/${props.novelId}/goals/${props.goal.id}`, { method: 'PATCH', body: payload })
    : await $fetch<GoalDto>(`/api/novels/${props.novelId}/goals`, { method: 'POST', body: payload })),
  onSuccess: async () => {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.goals(props.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.queues(props.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.queues() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 保存工单。 */
async function saveGoal(event: FormSubmitEvent<GoalSchema>) {
  const payload: CreateGoalDto = {
    title: event.data.title,
    description: event.data.description,
    chapterId: event.data.chapterId && event.data.chapterId !== NO_CHAPTER_VALUE ? Number(event.data.chapterId) : null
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
            v-model:search-term="searchTerm"
            :items="chapterOptions"
            value-key="value"
            label-key="label"
            ignore-filter
            :loading="chapterOptionsLoading"
            :virtualize="true"
            :search-input="{ placeholder: '搜索章节标题' }"
            placeholder="选择章节"
            class="w-full"
          />
          <InlineError
            v-if="chapterOptionsError"
            class="mt-2"
            title="加载章节选项失败"
            :message="chapterOptionsError"
            @retry="refreshChapterOptions"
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
