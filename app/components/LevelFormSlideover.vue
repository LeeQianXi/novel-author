<!-- 编辑设定层级。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { LevelVo } from '~/types/vo'

const props = defineProps<{
  /** 项目ID。 */
  novelId: string
  /** 层级列表。 */
  levels: LevelVo[]
  /** 层级。 */
  level?: LevelVo | null
}>()

const open = defineModel<boolean>('open', { required: true })

const toast = useToast()
const queryCache = useQueryCache()

const levelSchema = z.object({
  name: z.string().trim().min(1, '请填写层级名称'),
  level: z.number('层级值必须是非负整数').int('层级值必须是非负整数').min(0, '层级值必须是非负整数'),
  description: z.string().trim()
}).superRefine((value, ctx) => {
  if (props.levels.some(level => level.level === value.level && level.id !== props.level?.id)) {
    ctx.addIssue({ code: 'custom', message: '同一部小说下层级已存在', path: ['level'] })
  }
})
type LevelSchema = z.output<typeof levelSchema>
const levelForm = reactive<Partial<LevelSchema>>({
  name: '',
  level: 0,
  description: ''
})

/** 下一个层级。 */
function nextLevel() {
  return Math.max(-1, ...props.levels.map(level => level.level)) + 1
}

/** resetForm。 */
function resetForm() {
  levelForm.name = ''
  levelForm.level = nextLevel()
  levelForm.description = ''
}

/** 加载form。
 * @param level - 层级
 */
function loadForm(level: LevelVo) {
  levelForm.name = level.name
  levelForm.level = level.level
  levelForm.description = level.description ?? ''
}

watch(open, (isOpen) => {
  if (!isOpen) {
    return
  }
  if (props.level) {
    loadForm(props.level)
  } else {
    resetForm()
  }
}, { immediate: true })

/** 层级 Payload的数据结构。 */
interface LevelPayload {
  /** 名称。 */
  name: string
  /** 层级。 */
  level: number
  /** 描述。 */
  description: string | null
}

const { mutateAsync: saveLevelMutation, isLoading: saving } = useMutation({
  mutation: async (payload: LevelPayload) => toLevelVo(props.level
    ? await $fetch<LevelDto>(`/api/novels/${props.novelId}/levels/${props.level.id}`, { method: 'PATCH', body: payload })
    : await $fetch<LevelDto>(`/api/novels/${props.novelId}/levels`, { method: 'POST', body: payload })),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.levels(props.novelId) })
})

/** 保存层级。 */
async function saveLevel(event: FormSubmitEvent<LevelSchema>) {
  const payload: LevelPayload = {
    ...event.data,
    description: event.data.description || null
  }

  try {
    await saveLevelMutation(payload)
    toast.add({
      title: props.level ? `已更新层级「${payload.name}」` : `已添加层级「${payload.name}」`,
      color: 'success'
    })
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存层级失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="level ? '编辑层级' : '新建层级'"
  >
    <template #body>
      <UForm
        id="level-form"
        :schema="levelSchema"
        :state="levelForm"
        class="space-y-4"
        @submit="saveLevel"
      >
        <UFormField
          label="名称"
          name="name"
          required
        >
          <UInput
            v-model="levelForm.name"
            placeholder="例如：细节层"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="层级值"
          name="level"
          required
        >
          <UInput
            v-model="levelForm.level"
            type="number"
            min="0"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="说明"
          name="description"
        >
          <UTextarea
            v-model="levelForm.description"
            :rows="2"
            placeholder="这个层级包含什么内容？"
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
          form="level-form"
          icon="i-lucide-check"
          :label="level ? '保存' : '创建层级'"
          :loading="saving"
          :disabled="saving"
        />
      </div>
    </template>
  </USlideover>
</template>
