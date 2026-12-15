<script setup lang="ts">
const props = defineProps<{
  projectId: string
  typeId?: string
}>()

const route = useRoute()
const toast = useToast()
const store = useStudioStore()

const allNodes = computed(() => store.nodesOf(props.projectId))
const scopeNodes = computed(() => props.typeId
  ? allNodes.value.filter(node => node.typeId === props.typeId)
  : allNodes.value
)

const search = ref('')
const typeFilter = ref('all')

const typeFilterItems = computed(() => [
  { label: '全部类型', value: 'all' },
  ...store.nodeTypes.map(type => ({ label: type.name, value: type.id }))
])

const typeSelectItems = computed(() => store.nodeTypes.map(type => ({
  label: type.name,
  value: type.id
})))

const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return scopeNodes.value.filter((node) => {
    if (!props.typeId && typeFilter.value !== 'all' && node.typeId !== typeFilter.value) {
      return false
    }
    const typeName = store.nodeTypeById(node.typeId)?.name ?? ''
    if (keyword && !`${node.name} ${node.summary} ${typeName}`.toLowerCase().includes(keyword)) {
      return false
    }
    return true
  })
})

const stats = computed(() => {
  const nodes = scopeNodes.value
  return [
    {
      label: '节点',
      value: String(nodes.length),
      hint: props.typeId ? '当前类型下的全部节点' : '所有类型共用同一种模型',
      icon: 'i-lucide-shapes'
    },
    {
      label: '正典',
      value: String(nodes.filter(node => node.status === '正典').length),
      hint: '已确认的节点',
      icon: 'i-lucide-check-check'
    },
    {
      label: '提议',
      value: String(nodes.filter(node => node.status === '提议').length),
      hint: '等待审批',
      icon: 'i-lucide-stamp'
    },
    {
      label: '关系',
      value: String(nodes.reduce((total, node) => total + node.relations.length, 0)),
      hint: '指向其它节点的断言',
      icon: 'i-lucide-link'
    }
  ]
})

const queryNodeId = typeof route.query.node === 'string' ? route.query.node : null
const initialNode = queryNodeId ? store.nodeById(queryNodeId) : undefined
const initialNodeMatches = initialNode
  && initialNode.projectId === props.projectId
  && (!props.typeId || initialNode.typeId === props.typeId)

const selectedId = ref<string | null>(initialNodeMatches ? initialNode.id : null)
const detailOpen = ref(Boolean(selectedId.value))

const selected = computed(() => {
  const node = selectedId.value ? store.nodeById(selectedId.value) : null
  return node && node.projectId === props.projectId ? node : null
})

const nodeOpen = ref(false)
const deleteOpen = ref(false)

const nodeForm = reactive({
  typeId: '',
  name: '',
  scope: '',
  summary: ''
})

function typeName(typeId: string) {
  return store.nodeTypeById(typeId)?.name ?? '未分类'
}

function typeColor(typeId: string) {
  return store.nodeTypeById(typeId)?.color ?? 'neutral'
}

function typeIcon(typeId: string) {
  return store.nodeTypeById(typeId)?.icon ?? 'i-lucide-shapes'
}

function openNode(id: string) {
  selectedId.value = id
  detailOpen.value = true
}

function openCreateNode() {
  if (!store.nodeTypes.length) {
    toast.add({
      title: '请先创建节点类型',
      description: '在侧边栏「节点」右侧的 + 可以新建类型。',
      color: 'warning'
    })
    return
  }
  nodeForm.typeId = props.typeId && store.nodeTypeById(props.typeId)
    ? props.typeId
    : store.nodeTypes[0]?.id ?? ''
  nodeForm.name = ''
  nodeForm.scope = ''
  nodeForm.summary = ''
  nodeOpen.value = true
}

function createNode() {
  if (!nodeForm.typeId) {
    toast.add({ title: '请先创建节点类型', color: 'warning' })
    return
  }
  if (!nodeForm.name.trim()) {
    toast.add({ title: '请填写节点名称', color: 'warning' })
    return
  }
  const created = store.addNode({
    projectId: props.projectId,
    typeId: nodeForm.typeId,
    name: nodeForm.name,
    scope: nodeForm.scope,
    summary: nodeForm.summary
  })
  nodeOpen.value = false
  search.value = ''
  if (!props.typeId) {
    typeFilter.value = 'all'
  }
  toast.add({
    title: '节点已创建',
    description: '当前为演示数据，刷新页面后会重置。',
    color: 'success'
  })
  openNode(created.id)
}

function confirmRemove() {
  if (!selected.value) {
    return
  }
  const name = selected.value.name
  store.removeNode(selected.value.id)
  deleteOpen.value = false
  detailOpen.value = false
  selectedId.value = null
  toast.add({ title: `已移除节点「${name}」`, color: 'success' })
}

watch(() => props.typeId, () => {
  search.value = ''
  typeFilter.value = 'all'
  selectedId.value = null
  detailOpen.value = false
})
</script>

<template>
  <div>
    <section class="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
        v-if="!typeId"
        v-model="typeFilter"
        :items="typeFilterItems"
        class="w-40"
      />
      <div class="flex items-center gap-3 sm:ml-auto">
        <span class="text-xs text-dimmed">{{ filtered.length }} 个节点</span>
        <UButton
          icon="i-lucide-plus"
          label="新建节点"
          @click="openCreateNode"
        />
      </div>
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
        <div class="flex items-start gap-2.5">
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
            <UIcon
              :name="typeIcon(node.typeId)"
              class="size-4.5"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span class="truncate font-serif text-base font-semibold text-highlighted">{{ node.name }}</span>
              <UBadge
                :color="node.status === '正典' ? 'success' : 'warning'"
                variant="subtle"
                size="xs"
                class="ml-auto shrink-0"
              >
                {{ node.status }}
              </UBadge>
            </span>
            <span class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-dimmed">
              <UBadge
                :color="typeColor(node.typeId)"
                variant="subtle"
                size="xs"
              >
                {{ typeName(node.typeId) }}
              </UBadge>
              <span>v{{ node.version }}</span>
              <span>· {{ node.scope }}</span>
            </span>
          </span>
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
          name="i-lucide-shapes"
          class="size-6"
        />
      </div>
      <p class="mt-4 text-sm font-medium text-highlighted">
        没有匹配的节点
      </p>
      <p class="mt-1 text-xs text-muted">
        可以更换筛选条件，或新建一个节点。
      </p>
      <UButton
        class="mt-4"
        icon="i-lucide-plus"
        label="新建节点"
        @click="openCreateNode"
      />
    </div>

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
      </template>
      <template
        v-if="selected"
        #footer
      >
        <div class="flex w-full items-center justify-between gap-2">
          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            label="移除节点"
            @click="deleteOpen = true"
          />
        </div>
      </template>
    </USlideover>

    <UModal
      v-model:open="nodeOpen"
      title="新建节点"
      description="节点是同一种模型，类型只决定显示标签；字段、状态与关系由节点自己携带。"
    >
      <template #body>
        <div class="space-y-4">
          <UFormField
            label="类型"
            required
          >
            <USelect
              v-model="nodeForm.typeId"
              :items="typeSelectItems"
              placeholder="选择类型"
              class="w-full"
              :disabled="Boolean(typeId)"
            />
          </UFormField>

          <UFormField
            label="名称"
            required
          >
            <UInput
              v-model="nodeForm.name"
              placeholder="例如：潮汐律、渡灯术、找回兄长"
              class="w-full"
            />
          </UFormField>

          <UFormField label="作用域">
            <UInput
              v-model="nodeForm.scope"
              placeholder="例如：全书、第一卷"
              class="w-full"
            />
          </UFormField>

          <UFormField label="摘要">
            <UTextarea
              v-model="nodeForm.summary"
              :rows="3"
              placeholder="这个节点是什么？"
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
            @click="nodeOpen = false"
          />
          <UButton
            icon="i-lucide-plus"
            label="创建节点"
            @click="createNode"
          />
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="deleteOpen"
      title="移除节点"
      :description="selected ? `确定移除「${selected.name}」？指向它的关系也会被清理。` : '确定移除这个节点？'"
    >
      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="deleteOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            label="移除"
            @click="confirmRemove"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
