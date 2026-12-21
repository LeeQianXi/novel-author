<!-- 编辑作品设置。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { z } from 'zod'
import type { CoverKey, Project, ProjectGenre, ProjectStatus } from '~/types/studio'
import { COVER_KEYS, PROJECT_GENRES, PROJECT_STATUSES } from '~/types/enums'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { COVER_LABEL, PROJECT_GENRE_LABELS, PROJECT_STATUS_META } from '~/utils/studio'

const props = defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 项目。 */
  project: Project
}>()

const open = defineModel<boolean>('open', { required: true })

const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const settingsForm = reactive<{
  /** 标题。 */
  title: string
  /** 题材。 */
  genre: ProjectGenre
  /** 前情提要。 */
  premise: string
  /** 状态。 */
  status: ProjectStatus
  /** 封面。 */
  cover: CoverKey
  /** target字数。 */
  targetWords: number
}>({
  title: '',
  genre: PROJECT_GENRES[0],
  premise: '',
  status: 'draft',
  cover: 'amber',
  targetWords: 0
})

const settingsSchema = z.object({
  title: z.string().trim().min(1, '请填写作品名称'),
  genre: z.enum(PROJECT_GENRES, '请选择作品类型'),
  premise: z.string(),
  status: z.enum(PROJECT_STATUSES, '作品状态无效'),
  cover: z.enum(COVER_KEYS, '封面色无效'),
  targetWords: z.number('目标字数必须大于 0').positive('目标字数必须大于 0')
})

const genreItems = computed(() => PROJECT_GENRES.map(genre => ({ label: PROJECT_GENRE_LABELS[genre], value: genre })))

const statusItems = computed(() => (Object.entries(PROJECT_STATUS_META) as [ProjectStatus, { label: string }][])
  .map(([value, meta]) => ({ label: meta.label, value })))

const coverItems = computed(() => (Object.entries(COVER_LABEL) as [CoverKey, string][])
  .map(([value, label]) => ({ label, value })))

/** 加载form。 */
function loadForm() {
  settingsForm.title = props.project.title
  settingsForm.genre = props.project.genre
  settingsForm.premise = props.project.premise
  settingsForm.status = props.project.status
  settingsForm.cover = props.project.cover
  settingsForm.targetWords = props.project.targetWords
}

watch(open, (isOpen) => {
  if (isOpen) {
    loadForm()
  }
}, { immediate: true })

const { mutateAsync: saveSettingsMutation, isLoading: saving } = useMutation({
  mutation: (payload: {
    /** 标题。 */
    title: string
    /** 题材。 */
    genre: ProjectGenre
    /** 前情提要。 */
    premise: string
    /** 状态。 */
    status: ProjectStatus
    /** 封面。 */
    cover: CoverKey
    /** target字数。 */
    targetWords: number
  }) => $fetch<Project>(`/api/novels/${props.projectId}`, {
    method: 'PATCH',
    body: payload
  }),
  /** 处理on 是否成功。
   * @param updated - 更新时间
   */
  async onSuccess(updated) {
    novelStore.upsert(updated)
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.novels() }),
      queryCache.invalidateQueries({ key: queryKeys.novel(props.projectId), exact: true }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 保存settings。 */
async function saveSettings() {
  const payload = {
    title: settingsForm.title.trim(),
    genre: settingsForm.genre,
    premise: settingsForm.premise.trim(),
    status: settingsForm.status,
    cover: settingsForm.cover,
    targetWords: Math.round(settingsForm.targetWords)
  }
  try {
    await saveSettingsMutation(payload)
    toast.add({ title: '作品设置已保存', color: 'success' })
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存作品设置失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    title="编辑作品设置"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <UForm
        id="novel-settings-form"
        :schema="settingsSchema"
        :state="settingsForm"
        class="space-y-6"
        @submit="saveSettings"
      >
        <section class="space-y-4">
          <h2 class="text-sm font-semibold text-highlighted">
            基本信息
          </h2>

          <UFormField
            label="作品名称"
            name="title"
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
              name="genre"
              required
            >
              <USelect
                v-model="settingsForm.genre"
                :items="genreItems"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="状态"
              name="status"
            >
              <USelect
                v-model="settingsForm.status"
                :items="statusItems"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField
            label="一句话简介"
            name="premise"
          >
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
              name="targetWords"
              required
            >
              <UInput
                v-model="settingsForm.targetWords"
                type="number"
                min="1"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="封面色"
              name="cover"
            >
              <USelect
                v-model="settingsForm.cover"
                :items="coverItems"
                class="w-full"
              />
            </UFormField>
          </div>
        </section>
      </UForm>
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
          type="submit"
          form="novel-settings-form"
          icon="i-lucide-check"
          label="保存设置"
          :loading="saving"
          :disabled="saving"
        />
      </div>
    </template>
  </USlideover>
</template>
