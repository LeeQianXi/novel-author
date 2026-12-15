<script setup lang="ts">
import type { CanonLevel, EdgeClass } from '~/types/studio'
import { EDGE_CLASS_META, LEVEL_META, VARIANT_COLOR } from '~/utils/studio'

const route = useRoute()
const toast = useToast()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))
const nodes = computed(() => store.nodesOf(projectId.value))

useHead({ title: () => project.value ? `${project.value.title} · 正典图谱` : '正典图谱' })

const initialNode = typeof route.query.node === 'string' ? store.nodeById(route.query.node) : undefined
const selectedId = ref(initialNode && initialNode.projectId === projectId.value ? initialNode.id : null)
const detailOpen = ref(Boolean(selectedId.value))

const search = ref('')
const variantFilter = ref('all')

const levels: CanonLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4']
const rowWidth: Record<CanonLevel, string> = {
  L0: 'max-w-sm',
  L1: 'max-w-xl',
  L2: 'max-w-2xl',
  L3: 'max-w-3xl',
  L4: 'max-w-4xl'
}

const pyramidBase = computed(() => nodes.value.filter(node => node.kind === 'narrative' || node.level === 'L0'))

const variantItems = computed(() => [
  { label: '全部变体', value: 'all' },
  ...[...new Set(pyramidBase.value.map(node => node.variant))].map(variant => ({
    label: variant,
    value: variant
  }))
])

const filteredNodes = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return pyramidBase.value.filter((node) => {
    if (variantFilter.value !== 'all' && node.variant !== variantFilter.value) {
      return false
    }
    if (keyword && !`${node.name} ${node.summary} ${node.variant}`.toLowerCase().includes(keyword)) {
      return false
    }
    return true
  })
})

const nodesByLevel = computed(() => Object.fromEntries(
  levels.map(level => [level, filteredNodes.value.filter(node => node.level === level)])
) as Record<CanonLevel, typeof filteredNodes.value>)

const selected = computed(() => {
  const node = selectedId.value ? store.nodeById(selectedId.value) : null
  return node && node.projectId === projectId.value ? node : null
})

const stats = computed(() => [
  {
    label: '叙事节点',
    value: String(nodes.value.filter(node => node.kind === 'narrative').length),
    hint: '作品、卷、章、场景、剧情线与事件',
    icon: 'i-lucide-network'
  },
  {
    label: '设定对象',
    value: String(nodes.value.filter(node => node.kind === 'object').length),
    hint: '人物、地点、规则、物品与概念',
    icon: 'i-lucide-shapes'
  },
  {
    label: '待审提议',
    value: String(nodes.value.filter(node => node.status === '提议').length),
    hint: 'AI 只能提议，批准后进入正典',
    icon: 'i-lucide-stamp'
  },
  {
    label: '跳跃边',
    value: String(nodes.value.reduce((total, node) => total + node.relations.filter(relation => relation.edgeClass === 'skip').length, 0)),
    hint: '须带义务、溯源或作者理由',
    icon: 'i-lucide-git-branch'
  }
])

const edgeDotClass: Record<EdgeClass, string> = {
  struct: 'bg-accented',
  mesh: 'bg-info',
  skip: 'bg-warning'
}

const edgeLegend = computed(() => (Object.keys(EDGE_CLASS_META) as EdgeClass[]).map(key => ({
  key,
  label: EDGE_CLASS_META[key].label,
  dotClass: edgeDotClass[key]
})))

function openNode(id: string) {
  selectedId.value = id
  detailOpen.value = true
}

function newPlaceholder() {
  toast.add({
    title: '新建节点尚未接入',
    description: '页面骨架阶段：后续将支持创建节点、提交修订与身份合并。',
    color: 'info'
  })
}
</script>

<template>
  <div
    v-if="project"
    class="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-8"
  >
    <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.18em] text-dimmed">
          CANON GRAPH
        </p>
        <h1 class="mt-2 font-serif text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
          正典图谱
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
          一棵严格的结构树，加上同层的网状关联与跨层跳跃边。每条断言都带证据，AI 只能提出变更。
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap gap-2">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-users"
          label="设定与人物"
          :to="`/projects/${project.id}/world`"
        />
        <UButton
          icon="i-lucide-plus"
          label="新建节点"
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
        placeholder="搜索节点名称、变体或摘要"
        class="w-full sm:max-w-xs"
      />
      <USelect
        v-model="variantFilter"
        :items="variantItems"
        class="w-36"
      />
      <div class="flex flex-wrap items-center gap-3 text-xs text-dimmed sm:ml-auto">
        <span
          v-for="item in edgeLegend"
          :key="item.key"
          class="flex items-center gap-1.5"
        >
          <span
            class="size-1.5 rounded-full"
            :class="item.dotClass"
          />
          {{ item.label }}
        </span>
      </div>
    </div>

    <section class="mt-4 rounded-2xl border border-default bg-default p-4 sm:p-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="font-serif text-lg font-semibold text-highlighted">
            叙事金字塔
          </h2>
          <p class="mt-1 text-xs leading-5 text-muted">
            越往下节点越多、越具体、寿命越短；越往上越少、越抽象、越稳定。
          </p>
        </div>
        <p class="text-[11px] text-dimmed">
          点击节点查看状态、关系与证据
        </p>
      </div>

      <div class="mt-6 flex flex-col items-center gap-4">
        <div
          v-for="level in levels"
          :key="level"
          class="flex w-full flex-col items-center"
        >
          <div class="mb-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs">
            <UBadge
              color="neutral"
              variant="subtle"
              size="xs"
            >
              {{ level }}
            </UBadge>
            <span class="font-medium text-highlighted">
              {{ LEVEL_META[level].label.replace(/^L\d · /, '') }}
            </span>
            <span class="text-dimmed">{{ LEVEL_META[level].timeScale }}</span>
          </div>

          <div
            class="flex w-full flex-wrap justify-center gap-2 rounded-xl border border-dashed border-default bg-elevated/40 p-3"
            :class="rowWidth[level]"
          >
            <button
              v-for="node in nodesByLevel[level]"
              :key="node.id"
              type="button"
              class="group flex max-w-full items-start gap-2 rounded-lg border bg-default px-2.5 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md sm:max-w-72"
              :class="node.status === '提议' ? 'border-warning/50 border-dashed' : 'border-default'"
              @click="openNode(node.id)"
            >
              <span
                class="mt-1.5 size-2 shrink-0 rounded-full"
                :class="node.status === '正典' ? 'bg-success' : 'bg-warning'"
              />
              <span class="min-w-0">
                <span class="flex items-center gap-1.5">
                  <span class="truncate text-sm font-medium text-highlighted">{{ node.name }}</span>
                  <UBadge
                    :color="VARIANT_COLOR[node.variant]"
                    variant="subtle"
                    size="xs"
                  >
                    {{ node.variant }}
                  </UBadge>
                </span>
                <span class="mt-1 block text-[11px] text-dimmed">
                  v{{ node.version }} · {{ node.status }} · {{ node.scope }}
                </span>
              </span>
            </button>

            <p
              v-if="!nodesByLevel[level].length"
              class="py-3 text-center text-xs text-dimmed"
            >
              该层暂无匹配节点
            </p>
          </div>
        </div>
      </div>

      <p class="mt-5 text-center text-[11px] leading-5 text-dimmed">
        人物、地点等设定对象横穿各层，不进入结构树，请在「设定与人物」中查看。
      </p>
    </section>

    <USlideover
      v-model:open="detailOpen"
      :title="selected?.name ?? '节点详情'"
      :description="selected?.summary"
    >
      <template #body>
        <CanonNodeDetail
          v-if="selected"
          :node="selected"
        />
        <p
          v-else
          class="text-sm text-dimmed"
        >
          该节点不存在或已被移除。
        </p>
      </template>
    </USlideover>
  </div>
</template>
