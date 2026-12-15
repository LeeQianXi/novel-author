<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { CoverKey, Project, ProjectStatus } from '~/types/studio'
import { useNovelQuery } from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { PROJECT_STATUS_META } from '~/utils/studio'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
await novelQuery.refresh()
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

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
  if (project.value?.genre && !genres.includes(project.value.genre)) {
    genres.unshift(project.value.genre)
  }
  return genres.map(genre => ({ label: genre, value: genre }))
})

const statusItems = computed(() => (Object.entries(PROJECT_STATUS_META) as [ProjectStatus, { label: string }][])
  .map(([value, meta]) => ({ label: meta.label, value })))

const coverItems: { label: string, value: CoverKey }[] = [
  { label: '琥珀', value: 'amber' },
  { label: '青玉', value: 'jade' },
  { label: '靛蓝', value: 'indigo' },
  { label: '玫红', value: 'rose' }
]

function loadSettings(project: Project) {
  settingsForm.title = project.title
  settingsForm.genre = project.genre
  settingsForm.premise = project.premise
  settingsForm.status = project.status
  settingsForm.cover = project.cover
  settingsForm.targetWords = String(project.targetWords)
}

watch(project, (value) => {
  if (value) {
    loadSettings(value)
  }
}, { immediate: true })

async function saveSettings() {
  if (!project.value) {
    return
  }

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
    const updated = await $fetch<Project>(`/api/novels/${projectId.value}`, {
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
      queryCache.invalidateQueries({ key: queryKeys.novel(projectId.value), exact: true }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
    toast.add({ title: '小说设置已保存', color: 'success' })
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

useHead({
  title: () => project.value ? `${project.value.title} · 小说设置` : '小说设置'
})
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-settings-panel"
  >
    <template #header>
      <UDashboardNavbar title="小说设置" />
    </template>

    <template #body>
      <div class="max-w-3xl">
        <UPageCard>
          <template #header>
            <h2 class="text-base font-semibold text-highlighted">
              基本信息
            </h2>
          </template>

          <template #body>
            <div class="space-y-4">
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

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField label="封面色">
                  <USelect
                    v-model="settingsForm.cover"
                    :items="coverItems"
                    class="w-full"
                  />
                </UFormField>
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
              </div>

              <UFormField label="一句话简介">
                <UTextarea
                  v-model="settingsForm.premise"
                  :rows="4"
                  placeholder="这部作品想讲一个怎样的故事？"
                  class="w-full"
                />
              </UFormField>
            </div>
          </template>

          <template #footer>
            <div class="flex w-full items-center justify-end">
              <UButton
                icon="i-lucide-check"
                label="保存设置"
                :loading="saving"
                @click="saveSettings"
              />
            </div>
          </template>
        </UPageCard>
      </div>
    </template>
  </UDashboardPanel>
</template>
