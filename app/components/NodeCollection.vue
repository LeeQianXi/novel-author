<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { CanonNode, Level, NodeFieldType, NodeType, NodeTypeField } from '~/types/studio'
import { queryKeys } from '~/utils/queryKeys'
import { formatNodeFieldValue } from '~/utils/studio'

const props = defineProps<{
  projectId: string
  typeId?: string
  nodes: CanonNode[]
  nodeTypes: NodeType[]
  levels: Level[]
}>()

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()

const fixedType = computed(() => props.typeId
  ? props.nodeTypes.find(type => type.id === props.typeId)
  : undefined
)
const scopeNodes = computed(() => props.typeId
  ? props.nodes.filter(node => node.nodeTypeId === props.typeId)
  : props.nodes
)

const search = ref('')
const typeFilter = ref('all')
const levelFilter = ref('all')

const typeFilterItems = computed(() => [
  { label: '全部类型', value: 'all' },
  ...props.nodeTypes.map(type => ({ label: type.name, value: type.id }))
])

const typeSelectItems = computed(() => props.nodeTypes.map(type => ({
  label: type.name,
  value: type.id
})))

const levelFilterItems = computed(() => [
  { label: '全部层级', value: 'all' },
  ...props.levels.map(level => ({
    label: `L${level.level} · ${level.name}`,
    value: level.id
  }))
])

const levelSelectItems = computed(() => props.levels.map(level => ({
  label: `L${level.level} · ${level.name}`,
  value: level.id
})))

function nodeTypeById(typeId: string) {
  return props.nodeTypes.find(type => type.id === typeId)
}

function levelById(levelId: string) {
  return props.levels.find(level => level.id === levelId)
}

function searchableData(node: CanonNode) {
  return Object.values(node.data)
    .map(value => typeof value === 'string' ? value : formatNodeFieldValue(value))
    .join(' ')
}

const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return scopeNodes.value.filter((node) => {
    if (!props.typeId && typeFilter.value !== 'all' && node.nodeTypeId !== typeFilter.value) {
      return false
    }
    if (levelFilter.value !== 'all' && node.levelId !== levelFilter.value) {
      return false
    }
    if (keyword) {
      const typeName = nodeTypeById(node.nodeTypeId)?.name ?? ''
      const text = `${node.name} ${node.description ?? ''} ${typeName} ${searchableData(node)}`.toLowerCase()
      if (!text.includes(keyword)) {
        return false
      }
    }
    return true
  })
})

const stats = computed(() => {
  const types = props.typeId
    ? (fixedType.value ? [fixedType.value] : [])
    : props.nodeTypes
  return [
    {
      label: '节点',
      value: String(scopeNodes.value.length),
      icon: 'i-lucide-shapes'
    },
    {
      label: '类型',
      value: String(types.length),
      icon: 'i-lucide-tags'
    },
    {
      label: '字段',
      value: String(types.reduce((total, type) => total + type.fields.length, 0)),
      icon: 'i-lucide-list-tree'
    },
    {
      label: '层级',
      value: String(props.levels.length),
      icon: 'i-lucide-layers'
    }
  ]
})

const queryNodeId = typeof route.query.node === 'string' ? route.query.node : null
const initialNode = queryNodeId ? props.nodes.find(node => node.id === queryNodeId) : undefined
const initialNodeMatches = initialNode
  && initialNode.projectId === props.projectId
  && (!props.typeId || initialNode.nodeTypeId === props.typeId)

const selectedId = ref<string | null>(initialNodeMatches ? initialNode.id : null)
const detailOpen = ref(Boolean(selectedId.value))

const selected = computed(() => {
  const node = selectedId.value ? props.nodes.find(item => item.id === selectedId.value) : null
  return node && node.projectId === props.projectId ? node : null
})

const nodeOpen = ref(false)
const deleteOpen = ref(false)

const nodeForm = reactive<{
  nodeTypeId: string
  levelId: string
  name: string
  description: string
  data: Record<string, unknown>
}>({
  nodeTypeId: '',
  levelId: '',
  name: '',
  description: '',
  data: {}
})

const formType = computed(() => nodeTypeById(nodeForm.nodeTypeId))
const formFields = computed(() => formType.value?.fields ?? [])

function typeName(typeId: string) {
  return nodeTypeById(typeId)?.name ?? '未分类'
}

function typeColor(typeId: string) {
  return nodeTypeById(typeId)?.color ?? 'neutral'
}

function typeIcon(typeId: string) {
  return nodeTypeById(typeId)?.icon ?? 'i-lucide-shapes'
}

function nodeTypeOf(node: CanonNode) {
  return nodeTypeById(node.nodeTypeId)
}

function levelOf(node: CanonNode) {
  return levelById(node.levelId)
}

function nodeFieldRows(node: CanonNode) {
  const fields = nodeTypeOf(node)?.fields ?? []
  const rows = fields
    .map(field => ({
      label: field.label,
      value: formatNodeFieldValue(node.data[field.key])
    }))
    .filter(row => row.value !== '—')
  const definedKeys = new Set(fields.map(field => field.key))
  for (const [key, value] of Object.entries(node.data)) {
    if (!definedKeys.has(key) && value !== undefined && value !== null && value !== '') {
      rows.push({
        label: key,
        value: formatNodeFieldValue(value)
      })
    }
  }
  return rows.slice(0, 3)
}

function openNode(id: string) {
  selectedId.value = id
  detailOpen.value = true
}

function resetNodeData() {
  const fields = nodeTypeById(nodeForm.nodeTypeId)?.fields ?? []
  const data: Record<string, unknown> = {}
  for (const field of fields) {
    if (field.default !== undefined) {
      data[field.key] = field.default
    }
  }
  nodeForm.data = data
}

function openCreateNode() {
  if (!props.nodeTypes.length) {
    toast.add({
      title: '请先创建节点类型',
      color: 'warning'
    })
    return
  }
  if (!props.levels.length) {
    toast.add({
      title: '请先创建层级',
      color: 'warning'
    })
    return
  }
  nodeForm.nodeTypeId = props.typeId && nodeTypeById(props.typeId)
    ? props.typeId
    : props.nodeTypes[0]?.id ?? ''
  nodeForm.levelId = props.levels[0]?.id ?? ''
  nodeForm.name = ''
  nodeForm.description = ''
  resetNodeData()
  nodeOpen.value = true
}

function onTypeChange(value: unknown) {
  nodeForm.nodeTypeId = String(value)
  resetNodeData()
}

function fieldValue(field: NodeTypeField) {
  return nodeForm.data[field.key]
}

function fieldStringValue(field: NodeTypeField) {
  const value = fieldValue(field)
  if (value === undefined || value === null) {
    return ''
  }
  return typeof value === 'string' ? value : String(value)
}

function jsonText(field: NodeTypeField) {
  const value = fieldValue(field)
  if (value === undefined || value === null) {
    return ''
  }
  return typeof value === 'string' ? value : JSON.stringify(value)
}

function setFieldStringValue(field: NodeTypeField, value: unknown) {
  const text = String(value)
  if (text === '') {
    nodeForm.data[field.key] = undefined
    return
  }
  nodeForm.data[field.key] = text
}

function setNumberFieldValue(field: NodeTypeField, value: unknown) {
  const text = String(value)
  if (text === '') {
    nodeForm.data[field.key] = undefined
    return
  }
  const number = Number(text)
  nodeForm.data[field.key] = Number.isFinite(number) ? number : text
}

function setJsonFieldValue(field: NodeTypeField, value: unknown) {
  nodeForm.data[field.key] = String(value)
}

function setBooleanFieldValue(field: NodeTypeField, value: unknown) {
  nodeForm.data[field.key] = Boolean(value)
}

function fieldInputType(field: NodeTypeField) {
  return field.type === 'number' ? 'number' : 'text'
}

const fieldInputPlaceholders: Record<NodeFieldType, string> = {
  string: '输入文本',
  text: '输入内容',
  number: '输入数字',
  boolean: '',
  date: '输入日期时间，例如 2026-12-16T08:00:00Z',
  enum: '选择选项',
  json: '输入 JSON'
}

function prepareNodeData() {
  const data: Record<string, unknown> = {}
  for (const field of formFields.value) {
    const value = nodeForm.data[field.key]
    if (field.type === 'boolean') {
      data[field.key] = Boolean(value)
      continue
    }
    if (value === undefined || value === null || value === '') {
      continue
    }
    if (field.type === 'json') {
      if (typeof value !== 'string') {
        data[field.key] = value
        continue
      }
      try {
        data[field.key] = JSON.parse(value)
      } catch {
        toast.add({ title: `字段「${field.label}」不是合法 JSON`, color: 'warning' })
        return null
      }
      continue
    }
    if (field.type === 'number') {
      const number = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(number)) {
        toast.add({ title: `字段「${field.label}」需要数字`, color: 'warning' })
        return null
      }
      data[field.key] = number
      continue
    }
    if (field.type === 'date' && (typeof value !== 'string' || Number.isNaN(Date.parse(value)))) {
      toast.add({ title: `字段「${field.label}」需要合法的日期时间`, color: 'warning' })
      return null
    }
    data[field.key] = value
  }
  for (const field of formFields.value) {
    const value = data[field.key]
    if (!field.required) {
      continue
    }
    if (value === undefined || value === null || value === '') {
      toast.add({ title: `请填写必填字段「${field.label}」`, color: 'warning' })
      return null
    }
  }
  return data
}

async function createNode() {
  if (!nodeForm.nodeTypeId) {
    toast.add({ title: '请先选择节点类型', color: 'warning' })
    return
  }
  if (!nodeForm.levelId) {
    toast.add({ title: '请先选择层级', color: 'warning' })
    return
  }
  if (!nodeForm.name.trim()) {
    toast.add({ title: '请填写节点名称', color: 'warning' })
    return
  }
  const data = prepareNodeData()
  if (!data) {
    return
  }
  try {
    const created = await $fetch<CanonNode>('/api/nodes', {
      method: 'POST',
      body: {
        projectId: props.projectId,
        nodeTypeId: nodeForm.nodeTypeId,
        levelId: nodeForm.levelId,
        name: nodeForm.name,
        description: nodeForm.description,
        data
      }
    })
    nodeOpen.value = false
    search.value = ''
    if (!props.typeId) {
      typeFilter.value = 'all'
    }
    levelFilter.value = 'all'
    toast.add({
      title: '节点已创建',
      color: 'success'
    })
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.nodes(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
    openNode(created.id)
  } catch (error) {
    toast.add({
      title: '创建节点失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

async function confirmRemove() {
  if (!selected.value) {
    return
  }
  const id = selected.value.id
  const name = selected.value.name
  try {
    await $fetch(`/api/nodes/${id}`, { method: 'DELETE' })
    deleteOpen.value = false
    detailOpen.value = false
    selectedId.value = null
    toast.add({ title: `已移除节点「${name}」`, color: 'success' })
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.nodes(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  } catch (error) {
    toast.add({
      title: '移除节点失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

watch([() => props.projectId, () => props.typeId], () => {
  search.value = ''
  typeFilter.value = 'all'
  levelFilter.value = 'all'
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
        :icon="stat.icon"
      />
    </section>

    <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="搜索名称、说明或字段值"
        class="w-full sm:max-w-xs"
      />
      <USelect
        v-if="!typeId"
        v-model="typeFilter"
        :items="typeFilterItems"
        class="w-40"
      />
      <USelect
        v-model="levelFilter"
        :items="levelFilterItems"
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
              :name="typeIcon(node.nodeTypeId)"
              class="size-4.5"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span class="truncate font-serif text-base font-semibold text-highlighted">{{ node.name }}</span>
              <UBadge
                v-if="levelOf(node)"
                color="neutral"
                variant="subtle"
                size="xs"
                class="ml-auto shrink-0"
              >
                {{ levelOf(node)?.name }} · L{{ levelOf(node)?.level }}
              </UBadge>
            </span>
            <span class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-dimmed">
              <UBadge
                :color="typeColor(node.nodeTypeId)"
                variant="subtle"
                size="xs"
              >
                {{ typeName(node.nodeTypeId) }}
              </UBadge>
            </span>
          </span>
        </div>

        <p
          v-if="node.description"
          class="mt-3 line-clamp-2 text-sm leading-6 text-muted"
        >
          {{ node.description }}
        </p>

        <dl
          v-if="nodeFieldRows(node).length"
          class="mt-3 space-y-1.5 border-t border-default pt-3"
        >
          <div
            v-for="field in nodeFieldRows(node)"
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
      </button>
    </div>

    <UEmpty
      v-else
      class="mt-4"
      icon="i-lucide-shapes"
      title="没有匹配的节点"
      size="md"
    >
      <template #actions>
        <UButton
          icon="i-lucide-plus"
          label="新建节点"
          @click="openCreateNode"
        />
      </template>
    </UEmpty>

    <USlideover
      v-model:open="detailOpen"
      :title="selected?.name ?? '节点详情'"
      :description="selected?.description ?? undefined"
    >
      <template #body>
        <CanonNodeDetail
          v-if="selected"
          :node="selected"
          :node-type="nodeTypeOf(selected)"
          :level="levelOf(selected)"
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
    >
      <template #body>
        <div class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField
              label="类型"
              required
            >
              <USelect
                :model-value="nodeForm.nodeTypeId"
                :items="typeSelectItems"
                placeholder="选择类型"
                class="w-full"
                :disabled="Boolean(typeId)"
                @update:model-value="onTypeChange"
              />
            </UFormField>
            <UFormField
              label="层级"
              required
            >
              <USelect
                v-model="nodeForm.levelId"
                :items="levelSelectItems"
                placeholder="选择层级"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField
            label="名称"
            required
          >
            <UInput
              v-model="nodeForm.name"
              placeholder="例如：沈知微"
              class="w-full"
            />
          </UFormField>

          <UFormField label="说明">
            <UTextarea
              v-model="nodeForm.description"
              :rows="2"
              placeholder="这个节点是什么？"
              class="w-full"
            />
          </UFormField>

          <div
            v-if="formFields.length"
            class="space-y-3 border-t border-default pt-4"
          >
            <p class="text-xs font-medium text-dimmed">
              {{ formType?.name }} 的字段
            </p>

            <UFormField
              v-for="field in formFields"
              :key="field.key"
              :label="field.label"
              :required="field.required"
            >
              <UTextarea
                v-if="field.type === 'text'"
                :model-value="fieldStringValue(field)"
                :rows="3"
                :placeholder="fieldInputPlaceholders[field.type]"
                class="w-full"
                @update:model-value="value => setFieldStringValue(field, value)"
              />
              <UTextarea
                v-else-if="field.type === 'json'"
                :model-value="jsonText(field)"
                :rows="2"
                :placeholder="fieldInputPlaceholders[field.type]"
                class="w-full font-mono"
                @update:model-value="value => setJsonFieldValue(field, value)"
              />
              <USwitch
                v-else-if="field.type === 'boolean'"
                :model-value="Boolean(fieldValue(field))"
                @update:model-value="value => setBooleanFieldValue(field, value)"
              />
              <USelect
                v-else-if="field.type === 'enum'"
                :model-value="fieldStringValue(field)"
                :items="(field.options ?? []).map(option => ({ label: option, value: option }))"
                class="w-full"
                @update:model-value="value => setFieldStringValue(field, value)"
              />
              <UInput
                v-else
                :model-value="fieldStringValue(field)"
                :type="fieldInputType(field)"
                :placeholder="fieldInputPlaceholders[field.type]"
                class="w-full"
                @update:model-value="field.type === 'number' ? setNumberFieldValue(field, $event) : setFieldStringValue(field, $event)"
              />
            </UFormField>
          </div>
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
      :description="selected ? `确定移除「${selected.name}」？` : '确定移除这个节点？'"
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
