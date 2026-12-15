<script setup lang="ts">
import type { NodeVariant } from '~/types/studio'

const route = useRoute()
const toast = useToast()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))
const objects = computed(() => store.nodesOf(projectId.value).filter(node => node.kind === 'object'))

useHead({ title: () => project.value ? `${project.value.title} · 设定与人物` : '设定与人物' })

const search = ref('')
const variantFilter = ref('all')

const variantItems = computed(() => [
  { label: '全部类型', value: 'all' },
  ...[...new Set(objects.value.map(node => node.variant))].map(variant => ({
    label: variant,
    value: variant
  }))
])

const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return objects.value.filter((node) => {
    if (variantFilter.value !== 'all' && node.variant !== variantFilter.value) {
      return false
    }
    if (keyword && !`${node.name} ${node.summary} ${node.variant}`.toLowerCase().includes(keyword)) {
      return false
    }
    return true
  })
})

const stats = computed(() => [
  {
    label: '设定对象',
    value: String(objects.value.length),
    hint: '统一对象图，随剧情改版',
    icon: 'i-lucide-shapes'
  },
  {
    label: '人物',
    value: String(objects.value.filter(node => node.variant === '人物').length),
    hint: '静态卡与动态状态分离',
    icon: 'i-lucide-user-round'
  },
  {
    label: '地点与路线',
    value: String(objects.value.filter(node => node.variant === '地点' || node.variant === '区域' || node.variant === '路线').length),
    hint: '几何数据存于对象属性',
    icon: 'i-lucide-map-pin'
  },
  {
    label: '待审提议',
    value: String(objects.value.filter(node => node.status === '提议').length),
    hint: '审批后进入正典',
    icon: 'i-lucide-stamp'
  }
])

const queryNodeId = typeof route.query.node === 'string' ? route.query.node : null
const initialNode = queryNodeId ? store.nodeById(queryNodeId) : undefined
const selectedId = ref<string | null>(
  initialNode && initialNode.projectId === projectId.value ? initialNode.id : null
)
const detailOpen = ref(Boolean(selectedId.value))
const selected = computed(() => {
  const node = selectedId.value ? store.nodeById(selectedId.value) : null
  return node && node.projectId === projectId.value ? node : null
})

const variantIcon: Partial<Record<NodeVariant, string>> = {
  人物: 'i-lucide-user-round',
  地点: 'i-lucide-map-pin',
  区域: 'i-lucide-map',
  路线: 'i-lucide-route',
  组织: 'i-lucide-building-2',
  物品: 'i-lucide-package',
  规则: 'i-lucide-scroll-text',
  概念: 'i-lucide-lightbulb'
}

function openNode(id: string) {
  selectedId.value = id
  detailOpen.value = true
}

function isMapVariant(variant: NodeVariant) {
  return variant === '地点' || variant === '区域' || variant === '路线'
}

function newPlaceholder() {
  toast.add({
    title: '新建设定尚未接入',
    description: '页面骨架阶段：后续将支持创建人物、地点与规则，并提交变更提议。',
    color: 'info'
  })
}
</script>

<template>
  <div
    v-if="project"
    class="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8"
  >
    <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.18em] text-dimmed">
          WORLD &amp; CHARACTERS
        </p>
        <h1 class="mt-2 font-serif text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
          设定与人物
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
          人物、地点、组织与规则都是统一对象的不同变体；静态设定与动态状态分离，变化通过变更提议进入正典。
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap gap-2">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-network"
          label="正典图谱"
          :to="`/projects/${project.id}/canon`"
        />
        <UButton
          icon="i-lucide-plus"
          label="新建设定"
          @click="newPlaceholder"
        />
      </div>
    </div>

    <section class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard
        v-for="stat in stats"
        :key="stat.label"
        :label="stat.label"
        :value="stat.value"
        :hint="stat.hint"
        :icon="stat.icon"
      />
    </section>

    <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="搜索名称、类型或摘要"
        class="w-full sm:max-w-xs"
      />
      <USelect
        v-model="variantFilter"
        :items="variantItems"
        class="w-36"
      />
      <span class="text-xs text-dimmed sm:ml-auto">{{ filtered.length }} 个对象</span>
    </div>

    <div
      v-if="filtered.length"
      class="mt-4 grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <button
        v-for="node in filtered"
        :key="node.id"
        type="button"
        class="group flex h-full flex-col rounded-2xl border border-default bg-default p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
        @click="openNode(node.id)"
      >
        <div class="flex items-center gap-2.5">
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
            <UIcon
              :name="variantIcon[node.variant] ?? 'i-lucide-box'"
              class="size-4.5"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-serif text-base font-semibold text-highlighted">{{ node.name }}</span>
            <span class="block text-[11px] text-dimmed">{{ node.variant }} · v{{ node.version }} · {{ node.scope }}</span>
          </span>
          <UBadge
            :color="node.status === '正典' ? 'success' : 'warning'"
            variant="subtle"
            size="xs"
          >
            {{ node.status }}
          </UBadge>
        </div>

        <p class="mt-3 line-clamp-2 text-sm leading-6 text-muted">
          {{ node.summary }}
        </p>

        <dl
          v-if="node.stateFields?.length"
          class="mt-3 space-y-1.5 border-t border-default pt-3"
        >
          <div
            v-for="field in node.stateFields.slice(0, 3)"
            :key="field.label"
            class="flex items-start gap-2 text-xs"
          >
            <dt class="w-16 shrink-0 text-dimmed">
              {{ field.label }}
            </dt>
            <dd class="line-clamp-2 text-default">
              {{ field.value }}
            </dd>
          </div>
        </dl>

        <div class="mt-auto flex items-center gap-1.5 pt-3 text-[11px] text-dimmed">
          <UIcon
            name="i-lucide-link"
            class="size-3.5"
          />
          {{ node.relations.length }} 条关系
          <span
            v-if="node.evidence.length"
            class="ml-auto flex items-center gap-1"
          >
            <UIcon
              name="i-lucide-quote"
              class="size-3.5"
            />
            {{ node.evidence.length }} 处证据
          </span>
        </div>
      </button>
    </div>

    <div
      v-else
      class="mt-4 rounded-2xl border border-dashed border-default px-6 py-16 text-center"
    >
      <div class="mx-auto grid size-12 place-items-center rounded-full bg-elevated text-dimmed">
        <UIcon
          name="i-lucide-search-x"
          class="size-6"
        />
      </div>
      <p class="mt-4 text-sm font-medium text-highlighted">
        没有匹配的设定对象
      </p>
      <p class="mt-1 text-xs text-muted">
        试试更换关键词或类型筛选。
      </p>
    </div>

    <USlideover
      v-model:open="detailOpen"
      :title="selected?.name ?? '对象详情'"
      :description="selected?.summary"
    >
      <template #body>
        <CanonNodeDetail
          v-if="selected"
          :node="selected"
        />
      </template>
      <template
        v-if="selected && isMapVariant(selected.variant)"
        #footer
      >
        <div class="flex w-full justify-end">
          <UButton
            :to="{ path: `/projects/${project.id}/map`, query: { node: selected.id } }"
            color="neutral"
            variant="outline"
            icon="i-lucide-map"
            label="在地图中查看"
          />
        </div>
      </template>
    </USlideover>
  </div>
</template>
