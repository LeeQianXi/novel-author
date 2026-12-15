<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { CanonNode, Level, NodeFieldType, NodeType, NodeTypeField } from '~/types/studio'
import { queryKeys } from '~/utils/queryKeys'

const props = defineProps<{
  projectId: string
  nodeTypes: NodeType[]
  levels: Level[]
  typeId?: string
  node?: CanonNode | null
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  saved: [node: CanonNode]
  remove: [node: CanonNode]
}>()

const toast = useToast()
const queryCache = useQueryCache()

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

const typeSelectItems = computed(() => props.nodeTypes.map(type => ({
  label: type.name,
  value: type.id
})))

const levelSelectItems = computed(() => props.levels.map(level => ({
  label: `L${level.level} · ${level.name}`,
  value: level.id
})))

function nodeTypeById(typeId: string) {
  return props.nodeTypes.find(type => type.id === typeId)
}

const formType = computed(() => nodeTypeById(nodeForm.nodeTypeId))
const formFields = computed(() => formType.value?.fields ?? [])

function cloneData(data: Record<string, unknown>) {
  return JSON.parse(JSON.stringify(data ?? {})) as Record<string, unknown>
}

function initializeForm() {
  if (props.node) {
    nodeForm.nodeTypeId = props.node.nodeTypeId
    nodeForm.levelId = props.node.levelId
    nodeForm.name = props.node.name
    nodeForm.description = props.node.description ?? ''
    nodeForm.data = cloneData(props.node.data)
    return
  }
  nodeForm.nodeTypeId = props.typeId && nodeTypeById(props.typeId)
    ? props.typeId
    : props.nodeTypes[0]?.id ?? ''
  nodeForm.levelId = props.levels[0]?.id ?? ''
  nodeForm.name = ''
  nodeForm.description = ''
  resetNodeData()
}

watch(open, (isOpen) => {
  if (isOpen) {
    initializeForm()
  }
}, { immediate: true })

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

async function saveNode() {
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
    let saved: CanonNode
    if (props.node) {
      saved = await $fetch<CanonNode>(`/api/nodes/${props.node.id}`, {
        method: 'PATCH',
        body: {
          nodeTypeId: nodeForm.nodeTypeId,
          levelId: nodeForm.levelId,
          name: nodeForm.name,
          description: nodeForm.description,
          data
        }
      })
      await queryCache.invalidateQueries({ key: queryKeys.nodes(props.projectId) })
      toast.add({ title: '节点已更新', color: 'success' })
    } else {
      saved = await $fetch<CanonNode>('/api/nodes', {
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
      await Promise.all([
        queryCache.invalidateQueries({ key: queryKeys.nodes(props.projectId) }),
        queryCache.invalidateQueries({ key: queryKeys.dashboard() })
      ])
      toast.add({ title: '节点已创建', color: 'success' })
    }
    open.value = false
    emit('saved', saved)
  } catch (error) {
    toast.add({
      title: props.node ? '更新节点失败' : '创建节点失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="node ? '编辑节点' : '新建节点'"
    :ui="{ content: 'sm:max-w-xl' }"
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
      <div class="flex w-full items-center justify-between gap-2">
        <UButton
          v-if="node"
          color="error"
          variant="ghost"
          icon="i-lucide-trash-2"
          label="移除节点"
          @click="emit('remove', node)"
        />
        <div class="ml-auto flex items-center gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="open = false"
          />
          <UButton
            icon="i-lucide-check"
            :label="node ? '保存' : '创建节点'"
            @click="saveNode"
          />
        </div>
      </div>
    </template>
  </USlideover>
</template>
