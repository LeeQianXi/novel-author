<!-- 管理作品设置。 -->
<script setup lang="ts">
import { z } from 'zod'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const { data: novel } = useNovelQuery(novelId)
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)
const editOpen = ref(false)

const removeOpen = ref(false)
const removeSchema = z.object({
  confirm: z.string()
}).superRefine((value, ctx) => {
  if (value.confirm !== project.value?.title) {
    ctx.addIssue({ code: 'custom', message: '输入的作品名称不匹配', path: ['confirm'] })
  }
})
type RemoveSchema = z.output<typeof removeSchema>
const removeForm = reactive<Partial<RemoveSchema>>({
  confirm: ''
})

const { mutateAsync: removeNovelMutation, isLoading: removing } = useMutation({
  mutation: () => $fetch<OkDto>(`/api/novels/${novelId.value}`, { method: 'DELETE' }),
  /** 处理作品删除成功后的缓存与状态清理。 */
  async onSuccess() {
    novelStore.removeNovel(novelId.value)
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.novels() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() }),
      queryCache.invalidateQueries({ key: queryKeys.queues() }),
      queryCache.invalidateQueries({ key: queryKeys.queues(novelId.value) })
    ])
  }
})

/** 打开删除作品确认。 */
function openRemove() {
  removeForm.confirm = ''
  removeOpen.value = true
}

/** 删除当前作品并返回工作台。 */
async function removeNovel() {
  const title = project.value?.title ?? ''
  try {
    await removeNovelMutation()
    removeOpen.value = false
    toast.add({
      title: `已删除作品「${title}」`,
      color: 'success'
    })
    await router.push('/')
    void queryCache.invalidateQueries({ key: queryKeys.novel(novelId.value), exact: true })
  } catch (error) {
    toast.add({
      title: '删除作品失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

useHead({
  title: () => project.value ? `${project.value.title} · 作品设置` : '作品设置'
})
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-settings-panel"
  >
    <template #header>
      <UDashboardNavbar title="作品设置">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="page-stack">
        <section class="page-intro">
          <div class="page-intro__body">
            <h2 class="page-intro__title">
              设置说明
            </h2>
            <p class="page-intro__lead">
              这里展示作品当前的完整设置。点击「编辑设置」可以修改基本信息、写作目标和封面。
            </p>
            <p class="page-intro__hint">
              修改后会同步到工作台、作品概览和侧边栏；卷的管理请前往章节目录页的「管理卷」。
            </p>
          </div>
        </section>

        <section>
          <div class="section-head">
            <h2 class="section-title settings-detail__title">
              作品详情
            </h2>
            <UButton
              icon="i-lucide-pencil"
              label="编辑设置"
              @click="editOpen = true"
            />
          </div>

          <div class="settings-detail">
            <dl class="detail-grid">
              <div class="detail-item">
                <dt class="detail-term">
                  作品名称
                </dt>
                <dd class="detail-value detail-value--strong">
                  {{ project.title }}
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  类型
                </dt>
                <dd class="detail-value">
                  {{ project.genre }}
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  状态
                </dt>
                <dd class="detail-badge">
                  <UBadge
                    :color="NOVEL_STATUS_META[project.status].color"
                    variant="subtle"
                    size="sm"
                  >
                    {{ NOVEL_STATUS_META[project.status].label }}
                  </UBadge>
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  目标字数
                </dt>
                <dd class="detail-value">
                  {{ formatWordCount(project.targetWords) }}
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  封面色
                </dt>
                <dd class="detail-cover">
                  <span
                    class="detail-swatch"
                    :class="NOVEL_COVER_CLASS[project.cover]"
                  />
                  {{ NOVEL_COVER_LABEL[project.cover] }}
                </dd>
              </div>
              <div class="detail-item detail-item--wide">
                <dt class="detail-term">
                  一句话简介
                </dt>
                <dd class="detail-value detail-value--preline">
                  {{ project.premise || '—' }}
                </dd>
              </div>
            </dl>

            <BookCover
              :project="project"
              size="lg"
              class="settings-cover"
            />
          </div>
        </section>

        <section class="danger-zone">
          <div class="section-head">
            <h2 class="section-title settings-detail__title">
              危险操作
            </h2>
          </div>
          <div class="danger-zone__row">
            <div class="danger-zone__text">
              <p class="danger-zone__title">
                删除作品
              </p>
              <p class="danger-zone__desc">
                将永久删除「{{ project.title }}」及其卷、章节、世界观节点、校验规则、工单任务、审批记录和向量索引，无法恢复。
              </p>
            </div>
            <UButton
              color="error"
              variant="soft"
              icon="i-lucide-trash-2"
              label="删除作品"
              @click="openRemove"
            />
          </div>
        </section>
      </div>

      <NovelSettingsSlideover
        v-model:open="editOpen"
        :novel-id="novelId"
        :project="project"
      />

      <UModal
        v-model:open="removeOpen"
        title="删除作品"
      >
        <template #body>
          <UForm
            id="novel-remove-form"
            :schema="removeSchema"
            :state="removeForm"
            class="modal-body"
            @submit="removeNovel"
          >
            <p>
              删除「{{ project.title }}」后，该作品下的卷、章节、世界观节点、校验规则、工单任务、审批记录和向量索引都会一并删除，且不可恢复。
            </p>
            <UFormField
              :label="`请输入「${project.title}」以确认`"
              name="confirm"
            >
              <UInput
                v-model="removeForm.confirm"
                :placeholder="project.title"
                class="w-full"
              />
            </UFormField>
          </UForm>
        </template>
        <template #footer>
          <div class="modal-actions">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="removing"
              @click="removeOpen = false"
            />
            <UButton
              type="submit"
              form="novel-remove-form"
              color="error"
              icon="i-lucide-trash-2"
              label="删除作品"
              :loading="removing"
              :disabled="removing"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>

<style scoped>
.settings-detail__title {
  font-size: 1.25rem;
}

.settings-detail {
  display: grid;
  gap: 2rem;
}

@media (min-width: 1024px) {
  .settings-detail {
    grid-template-columns: minmax(0, 3fr) minmax(16rem, 1fr);
    align-items: start;
  }
}

.detail-grid {
  display: grid;
  gap: 1rem 1.5rem;
}

@media (min-width: 640px) {
  .detail-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.detail-item--wide {
  grid-column: 1 / -1;
}

.detail-term {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.detail-value,
.detail-badge,
.detail-cover {
  margin-top: 0.3rem;
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--ui-text);
}

.detail-value--strong {
  font-weight: 500;
  color: var(--ui-text-highlighted);
  overflow-wrap: anywhere;
}

.detail-value--preline {
  white-space: pre-line;
}

.detail-cover {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.detail-swatch {
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
  border-radius: 0.3rem;
}

.settings-cover {
  width: 10.5rem;
  max-width: 100%;
  justify-self: start;
}

.danger-zone {
  padding-top: 1.5rem;
  border-top: 1px solid var(--ui-border);
}

.danger-zone__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.danger-zone__text {
  display: grid;
  gap: 0.3rem;
  max-width: 42rem;
}

.danger-zone__title {
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--ui-text-highlighted);
}

.danger-zone__desc {
  font-size: 0.825rem;
  line-height: 1.75;
  color: var(--ui-text-muted);
}
</style>
