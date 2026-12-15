<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Level } from '~/types/studio'
import { queryKeys } from '~/utils/queryKeys'

const props = defineProps<{
  projectId: string
  levels: Level[]
  level?: Level | null
}>()

const open = defineModel<boolean>('open', { required: true })

const toast = useToast()
const queryCache = useQueryCache()

const levelForm = reactive({
  name: '',
  level: '0',
  description: ''
})

function nextLevel() {
  return Math.max(-1, ...props.levels.map(level => level.level)) + 1
}

function resetForm() {
  levelForm.name = ''
  levelForm.level = String(nextLevel())
  levelForm.description = ''
}

function loadForm(level: Level) {
  levelForm.name = level.name
  levelForm.level = String(level.level)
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

async function saveLevel() {
  const name = levelForm.name.trim()
  const numericLevel = Number(levelForm.level)

  if (!name) {
    toast.add({ title: '请填写层级名称', color: 'warning' })
    return
  }
  if (!Number.isInteger(numericLevel) || numericLevel < 0) {
    toast.add({ title: '层级值必须是非负整数', color: 'warning' })
    return
  }
  if (props.levels.some(level => level.level === numericLevel && level.id !== props.level?.id)) {
    toast.add({ title: '同一部小说下层级已存在', color: 'warning' })
    return
  }

  const payload = {
    name,
    level: numericLevel,
    description: levelForm.description.trim() || null
  }

  try {
    if (props.level) {
      await $fetch(`/api/levels/${props.level.id}`, {
        method: 'PATCH',
        body: payload
      })
      toast.add({ title: `已更新层级「${name}」`, color: 'success' })
    } else {
      await $fetch('/api/levels', {
        method: 'POST',
        body: { projectId: props.projectId, ...payload }
      })
      toast.add({ title: `已添加层级「${name}」`, color: 'success' })
    }
    await queryCache.invalidateQueries({ key: queryKeys.levels(props.projectId) })
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存层级失败',
      description: error instanceof Error ? error.message : '请稍后重试',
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
      <div class="space-y-4">
        <UFormField
          label="名称"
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
          required
        >
          <UInput
            v-model="levelForm.level"
            type="number"
            min="0"
            class="w-full"
          />
        </UFormField>

        <UFormField label="说明">
          <UTextarea
            v-model="levelForm.description"
            :rows="2"
            placeholder="这个层级包含什么内容？"
            class="w-full"
          />
        </UFormField>
      </div>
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
          icon="i-lucide-check"
          :label="level ? '保存' : '创建层级'"
          @click="saveLevel"
        />
      </div>
    </template>
  </USlideover>
</template>
