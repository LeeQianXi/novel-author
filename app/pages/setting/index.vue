<!-- 配置工作台全局默认值与本地外观偏好。 -->
<script setup lang="ts">
import { DEFAULT_NOVEL_GENRE, NOVEL_GENRE_MAX_LENGTH } from '#shared/constants'

useHead({ title: '工作台设置 · 通用' })

const toast = useToast()
const queryCache = useQueryCache()

const settingsQuery = useWorkspaceSettingsQuery()
await settingsQuery.refresh()
const { data: settings } = settingsQuery

const form = reactive({
  defaultGenre: DEFAULT_NOVEL_GENRE,
  defaultTargetWords: '200000',
  taskRefreshSeconds: '5'
})

watch(settings, (value) => {
  form.defaultGenre = value.defaultGenre
  form.defaultTargetWords = String(value.defaultTargetWords)
  form.taskRefreshSeconds = String(value.taskRefreshSeconds)
}, { immediate: true })

const defaultGenreValid = computed(() => {
  const value = form.defaultGenre.trim()
  return value.length > 0 && value.length <= NOVEL_GENRE_MAX_LENGTH
})
const targetWordsNumber = computed(() => Number(form.defaultTargetWords))
const refreshSecondsNumber = computed(() => Number(form.taskRefreshSeconds))
const targetWordsValid = computed(() => (
  Number.isInteger(targetWordsNumber.value)
  && targetWordsNumber.value > 0
  && targetWordsNumber.value <= 10000000
))
const refreshSecondsValid = computed(() => (
  Number.isInteger(refreshSecondsNumber.value)
  && refreshSecondsNumber.value >= 1
  && refreshSecondsNumber.value <= 60
))
const formValid = computed(() => defaultGenreValid.value && targetWordsValid.value && refreshSecondsValid.value)

const { mutateAsync: saveSettingsMutation, isLoading: saving } = useMutation({
  mutation: (body: {
    /** 新建作品默认题材。 */
    defaultGenre: string
    /** 新建作品默认目标字数。 */
    defaultTargetWords: number
    /** 任务与审批页刷新间隔（秒）。 */
    taskRefreshSeconds: number
  }) => $fetch<WorkspaceSettingsDto>('/api/settings', {
    method: 'PATCH',
    body
  }),
  async onSuccess() {
    await queryCache.invalidateQueries({ key: queryKeys.settings() })
  }
})

/** 保存工作台默认设置。 */
async function saveSettings() {
  if (!formValid.value) {
    toast.add({
      title: '请检查设置项',
      description: '题材不能为空且不超过 50 字，目标字数需为正整数，刷新间隔需为 1–60 之间的整数',
      color: 'warning'
    })
    return
  }
  try {
    await saveSettingsMutation({
      defaultGenre: form.defaultGenre.trim(),
      defaultTargetWords: targetWordsNumber.value,
      taskRefreshSeconds: refreshSecondsNumber.value
    })
    toast.add({
      title: '工作台设置已保存',
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '保存工作台设置失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}
</script>

<template>
  <div class="page-stack">
    <section>
      <div class="section-head">
        <h2 class="section-title">
          工作台默认值
        </h2>
      </div>
      <p class="setting-lead">
        保存于服务端工作区设置，新建作品时会作为默认值填入，之后仍可在创建时单独调整。
      </p>

      <form
        class="setting-form"
        @submit.prevent="saveSettings"
      >
        <div class="setting-row">
          <div class="setting-row__label">
            <label class="setting-row__title">新建作品默认题材</label>
            <p class="setting-row__hint">
              新建作品表单中「类型」的初始值，可自由填写任意题材
            </p>
          </div>
          <div class="setting-row__control">
            <UInput
              v-model="form.defaultGenre"
              :maxlength="NOVEL_GENRE_MAX_LENGTH"
              placeholder="例如：东方悬疑"
              class="w-full"
              :color="defaultGenreValid ? undefined : 'error'"
            />
            <p
              v-if="!defaultGenreValid"
              class="setting-row__error"
            >
              请输入不超过 50 字的题材
            </p>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-row__label">
            <label class="setting-row__title">新建作品默认目标字数</label>
            <p class="setting-row__hint">
              正整数，最大 10,000,000
            </p>
          </div>
          <div class="setting-row__control">
            <UInput
              v-model="form.defaultTargetWords"
              type="number"
              min="1"
              max="10000000"
              step="1"
              class="w-full"
              :color="targetWordsValid ? undefined : 'error'"
            />
            <p
              v-if="!targetWordsValid"
              class="setting-row__error"
            >
              请输入大于 0 的整数
            </p>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-row__label">
            <label class="setting-row__title">任务与审批刷新间隔</label>
            <p class="setting-row__hint">
              任务与审批页轮询队列的间隔，1–60 秒
            </p>
          </div>
          <div class="setting-row__control">
            <UInput
              v-model="form.taskRefreshSeconds"
              type="number"
              min="1"
              max="60"
              step="1"
              class="w-full"
              :color="refreshSecondsValid ? undefined : 'error'"
            />
            <p
              v-if="!refreshSecondsValid"
              class="setting-row__error"
            >
              请输入 1–60 之间的整数
            </p>
          </div>
        </div>

        <div class="setting-actions">
          <UButton
            type="submit"
            icon="i-lucide-check"
            label="保存设置"
            :loading="saving"
            :disabled="saving || !formValid"
          />
        </div>
      </form>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">
          外观
        </h2>
      </div>
      <p class="setting-lead">
        主题颜色仅保存在当前浏览器，不写入服务端工作台设置。
      </p>

      <div class="setting-row">
        <div class="setting-row__label">
          <label class="setting-row__title">颜色模式</label>
          <p class="setting-row__hint">
            跟随系统、浅色或深色主题
          </p>
        </div>
        <UColorModeSelect class="w-full" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.setting-lead {
  margin-bottom: 0.75rem;
  font-size: 0.85rem;
  line-height: 1.75;
  color: var(--ui-text-muted);
}

.setting-form {
  display: grid;
}

.setting-row {
  display: grid;
  gap: 0.75rem;
  padding: 1rem 0;
  border-top: 1px solid var(--ui-border-muted);
}

@media (min-width: 640px) {
  .setting-row {
    grid-template-columns: minmax(0, 1fr) minmax(12rem, 18rem);
    align-items: start;
    gap: 1.5rem;
  }
}

.setting-row__label {
  min-width: 0;
}

.setting-row__title {
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--ui-text-highlighted);
}

.setting-row__hint {
  margin-top: 0.2rem;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--ui-text-dimmed);
}

.setting-row__control {
  min-width: 0;
}

.setting-row__error {
  margin-top: 0.35rem;
  font-size: 0.75rem;
  color: var(--ui-error);
}

.setting-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 1rem;
  border-top: 1px solid var(--ui-border-muted);
}
</style>
