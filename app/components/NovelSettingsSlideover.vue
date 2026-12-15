<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { CoverKey, Project, ProjectStatus } from '~/types/studio'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { COVER_LABEL, PROJECT_STATUS_META } from '~/utils/studio'

const props = defineProps<{
  projectId: string
  project: Project
}>()

const open = defineModel<boolean>('open', { required: true })

const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const saving = ref(false)

const settingsForm = reactive<{
  title: string
  genre: string
  premise: string
  status: ProjectStatus
  cover: CoverKey
  targetWords: string
}>({
  title: '',
  genre: '',
  premise: '',
  status: 'draft',
  cover: 'amber',
  targetWords: ''
})

const genreItems = computed(() => {
  const genres = ['东方悬疑', '东方奇幻', '悬疑推理', '公路奇幻', '都市', '科幻', '历史']
  if (props.project.genre && !genres.includes(props.project.genre)) {
    genres.unshift(props.project.genre)
  }
  return genres.map(genre => ({ label: genre, value: genre }))
})

const statusItems = computed(() => (Object.entries(PROJECT_STATUS_META) as [ProjectStatus, { label: string }][])
  .map(([value, meta]) => ({ label: meta.label, value })))

const coverItems = computed(() => (Object.entries(COVER_LABEL) as [CoverKey, string][])
  .map(([value, label]) => ({ label, value })))

function loadForm() {
  settingsForm.title = props.project.title
  settingsForm.genre = props.project.genre
  settingsForm.premise = props.project.premise
  settingsForm.status = props.project.status
  settingsForm.cover = props.project.cover
  settingsForm.targetWords = String(props.project.targetWords)
}

watch(open, (isOpen) => {
  if (isOpen) {
    loadForm()
  }
}, { immediate: true })

async function saveSettings() {
  const title = settingsForm.title.trim()
  const genre = settingsForm.genre.trim()
  const targetWords = Number(settingsForm.targetWords)

  if (!title) {
    toast.add({ title: '请填写作品名称', color: 'warning' })
    return
  }
  if (!genre) {
    toast.add({ title: '请选择作品类型', color: 'warning' })
    return
  }
  if (!Number.isFinite(targetWords) || targetWords <= 0) {
    toast.add({ title: '目标字数必须大于 0', color: 'warning' })
    return
  }
  saving.value = true
  try {
    const updated = await $fetch<Project>(`/api/novels/${props.projectId}`, {
      method: 'PATCH',
      body: {
        title,
        genre,
        premise: settingsForm.premise.trim(),
        status: settingsForm.status,
        cover: settingsForm.cover,
        targetWords: Math.round(targetWords)
      }
    })
    novelStore.upsert(updated)
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.novels() }),
      queryCache.invalidateQueries({ key: queryKeys.novel(props.projectId), exact: true }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
    toast.add({ title: '小说设置已保存', color: 'success' })
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存小说设置失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    title="编辑小说设置"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <div class="space-y-6">
        <section class="space-y-4">
          <h2 class="text-sm font-semibold text-highlighted">
            基本信息
          </h2>

          <UFormField
            label="作品名称"
            required
          >
            <UInput
              v-model="settingsForm.title"
              placeholder="例如：长夜渡灯"
              class="w-full"
            />
          </UFormField>

          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField
              label="类型"
              required
            >
              <USelect
                v-model="settingsForm.genre"
                :items="genreItems"
                class="w-full"
              />
            </UFormField>
            <UFormField label="状态">
              <USelect
                v-model="settingsForm.status"
                :items="statusItems"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField label="一句话简介">
            <UTextarea
              v-model="settingsForm.premise"
              :rows="3"
              placeholder="这部作品想讲一个怎样的故事？"
              class="w-full"
            />
          </UFormField>
        </section>

        <section class="space-y-4 border-t border-default pt-6">
          <h2 class="text-sm font-semibold text-highlighted">
            目标与外观
          </h2>

          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField
              label="目标字数"
              required
            >
              <UInput
                v-model="settingsForm.targetWords"
                type="number"
                min="1"
                class="w-full"
              />
            </UFormField>
            <UFormField label="封面色">
              <USelect
                v-model="settingsForm.cover"
                :items="coverItems"
                class="w-full"
              />
            </UFormField>
          </div>
        </section>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="取消"
          :disabled="saving"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-check"
          label="保存设置"
          :loading="saving"
          @click="saveSettings"
        />
      </div>
    </template>
  </USlideover>
</template>
