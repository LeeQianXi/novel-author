<!-- 配置作品级工具集开关，控制该作品 Agent 可用工具。 -->
<script setup lang="ts">
import type { ToolsetGroupVo, ToolsetToolVo } from '~/types/vo'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const { data: novel } = useNovelQuery(novelId)
const {
  data: toolsets,
  error: toolsetsQueryError,
  refresh: refreshToolsets
} = useNovelToolsetsQuery(novelId)
const loadError = computed(() => (
  toolsetsQueryError.value
    ? getErrorMessage(toolsetsQueryError.value, '加载工具集配置失败')
    : ''
))
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)

useHead({
  title: () => project.value ? `${project.value.title} · 工具集` : '工具集'
})

const { mutateAsync: updateToolsetsMutation, isLoading: saving } = useMutation({
  mutation: async (changes: Array<{ name: string, enabled: boolean }>) => toNovelToolsetsVo(
    await $fetch<NovelToolsetsDto>(`/api/novels/${novelId.value}/toolsets`, {
      method: 'PATCH',
      body: { changes }
    })
  )
})

/** 返回分组内可停用的工具。 */
function optionalTools(group: ToolsetGroupVo) {
  return group.tools.filter(tool => !tool.required)
}

/** 判断分组内的可选工具是否全部启用。 */
function isGroupEnabled(group: ToolsetGroupVo) {
  return optionalTools(group).every(tool => tool.enabled)
}

/** 判断分组是否部分启用。 */
function isGroupPartial(group: ToolsetGroupVo) {
  const optional = optionalTools(group)
  return optional.some(tool => tool.enabled) && optional.some(tool => !tool.enabled)
}

/** 组合工具允许的 Agent 身份展示文案。 */
function toolIdentityLabel(tool: ToolsetToolVo) {
  return tool.allowedIdentities.map(identity => IDENTITY_LABELS[identity]).join(' / ')
}

/** 将工具状态变更写入缓存。 */
function applyToolChanges(changes: Array<{ name: string, enabled: boolean }>) {
  queryCache.setQueryData<NovelToolsetsVo>(
    queryKeys.toolsets(novelId.value),
    current => ({
      novelId: current?.novelId ?? novelId.value,
      groups: (current?.groups ?? []).map(group => ({
        ...group,
        tools: group.tools.map((tool) => {
          const change = changes.find(item => item.name === tool.name)
          return change ? { ...tool, enabled: change.enabled } : tool
        })
      }))
    })
  )
}

/** 提交工具开关变更并回滚失败请求。 */
async function submitChanges(changes: Array<{ name: string, enabled: boolean }>) {
  if (!changes.length || saving.value) {
    return
  }
  const previous = queryCache.getQueryData<NovelToolsetsVo>(queryKeys.toolsets(novelId.value))
  applyToolChanges(changes)
  try {
    const updated = await updateToolsetsMutation(changes)
    queryCache.setQueryData<NovelToolsetsVo>(queryKeys.toolsets(novelId.value), updated)
  } catch (error) {
    if (previous) {
      queryCache.setQueryData<NovelToolsetsVo>(queryKeys.toolsets(novelId.value), previous)
    } else {
      await queryCache.invalidateQueries({ key: queryKeys.toolsets(novelId.value) })
    }
    toast.add({
      title: '更新工具集失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

/** 切换单个工具。
 * @param tool - 工具
 * @param enabled - 是否启用
 */
async function toggleTool(tool: ToolsetToolVo, enabled: boolean) {
  if (tool.required) {
    return
  }
  await submitChanges([{ name: tool.name, enabled }])
}

/** 批量切换分组内全部可选工具。
 * @param group - 工具分组
 * @param enabled - 是否启用
 */
async function toggleGroup(group: ToolsetGroupVo, enabled: boolean) {
  const changes = optionalTools(group)
    .filter(tool => tool.enabled !== enabled)
    .map(tool => ({ name: tool.name, enabled }))
  await submitChanges(changes)
}
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-toolsets-panel"
  >
    <template #header>
      <UDashboardNavbar title="工具集">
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
              作品工具集开关
            </h2>
            <p class="page-intro__lead">
              这里的开关只对当前作品生效，控制该作品 Agent 可以看到和调用的工具。
            </p>
            <p class="page-intro__hint">
              停用的工具不会出现在该作品的工具列表中，也无法被调用；完成目标、任务和审批所需的必需工具始终启用。分组开关可一键启停组内全部可选工具。
            </p>
          </div>
        </section>

        <section>
          <div class="section-head">
            <h2 class="section-title">
              工具分组
            </h2>
            <UBadge
              v-if="saving"
              color="info"
              variant="subtle"
              size="xs"
            >
              保存中
            </UBadge>
          </div>

          <InlineError
            v-if="loadError"
            title="加载工具集配置失败"
            :message="loadError"
            @retry="refreshToolsets()"
          />

          <div
            v-else-if="toolsets.groups.length"
            class="divide-y divide-default border-y border-default"
          >
            <section
              v-for="group in toolsets.groups"
              :key="group.key"
              class="py-5"
            >
              <div class="flex items-start gap-3">
                <UIcon
                  :name="group.icon"
                  class="mt-0.5 size-5 shrink-0 text-muted"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-sm font-semibold text-highlighted">
                      {{ group.title }}
                    </h3>
                    <UBadge
                      v-if="isGroupPartial(group)"
                      color="warning"
                      variant="subtle"
                      size="xs"
                    >
                      部分启用
                    </UBadge>
                    <UBadge
                      v-else-if="!optionalTools(group).length"
                      color="primary"
                      variant="subtle"
                      size="xs"
                    >
                      必需
                    </UBadge>
                    <UBadge
                      v-else-if="!isGroupEnabled(group)"
                      color="neutral"
                      variant="subtle"
                      size="xs"
                    >
                      全部停用
                    </UBadge>
                  </div>
                  <p class="mt-1 text-xs leading-5 text-muted">
                    {{ group.description }}
                  </p>
                </div>
                <USwitch
                  :model-value="isGroupEnabled(group)"
                  :disabled="saving || !optionalTools(group).length"
                  :aria-label="`${isGroupEnabled(group) ? '停用' : '启用'}${group.title}分组全部可选工具`"
                  @update:model-value="toggleGroup(group, $event)"
                />
              </div>

              <div class="mt-4 divide-y divide-default border-t border-default">
                <article
                  v-for="tool in group.tools"
                  :key="tool.name"
                  class="flex items-start gap-3 py-3 pl-4 sm:pl-8"
                >
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <h4 class="text-sm font-medium text-highlighted">
                        {{ tool.title }}
                      </h4>
                      <code class="text-xs text-muted">{{ tool.name }}</code>
                      <UBadge
                        v-if="tool.required"
                        color="primary"
                        variant="subtle"
                        size="xs"
                      >
                        必需
                      </UBadge>
                      <UBadge
                        v-else-if="!tool.enabled"
                        color="warning"
                        variant="subtle"
                        size="xs"
                      >
                        已停用
                      </UBadge>
                      <UBadge
                        color="neutral"
                        variant="outline"
                        size="xs"
                      >
                        {{ toolIdentityLabel(tool) }}
                      </UBadge>
                    </div>
                    <p class="mt-1 text-xs leading-5 text-muted">
                      {{ tool.description }}
                    </p>
                  </div>
                  <USwitch
                    :model-value="tool.enabled"
                    :disabled="saving || tool.required"
                    :aria-label="`${tool.enabled ? '停用' : '启用'}工具 ${tool.title}`"
                    @update:model-value="toggleTool(tool, $event)"
                  />
                </article>
              </div>
            </section>
          </div>

          <UEmpty
            v-else
            icon="i-lucide-wrench"
            title="暂无可用工具"
            description="当前没有已注册的工具集。"
            variant="naked"
          />
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
