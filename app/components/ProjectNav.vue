<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { NodeFieldType, NodeType, NodeTypeField, SemanticColor } from '~/types/studio'
import { useNovelApprovalsQuery, useNovelNodeTypesQuery } from '~/composables/useStudioQueries'
import { queryKeys } from '~/utils/queryKeys'
import {
  NODE_FIELD_TYPE_OPTIONS,
  NODE_TYPE_COLOR_OPTIONS,
  NODE_TYPE_ICON_OPTIONS
} from '~/utils/studio'

interface NavItem {
  label: string
  icon: string
  to: string
  exact?: boolean
  badge?: number
}

const props = defineProps<{ projectId: string }>()
const emit = defineEmits<{ navigate: [] }>()

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()

const nodeTypesQuery = useNovelNodeTypesQuery(() => props.projectId)
const approvalsQuery = useNovelApprovalsQuery(() => props.projectId)
await Promise.all([nodeTypesQuery.refresh(), approvalsQuery.refresh()])
const { data: nodeTypes } = nodeTypesQuery
const { data: approvals } = approvalsQuery

const pendingCount = computed(() => approvals.value.filter(approval => approval.status === 'pending').length)

const writingItems = computed<NavItem[]>(() => [
  { label: '概览', icon: 'i-lucide-layout-dashboard', to: `/projects/${props.projectId}`, exact: true },
  { label: '章节写作', icon: 'i-lucide-pen-line', to: `/projects/${props.projectId}/editor` }
])

const collabItems = computed<NavItem[]>(() => [
  {
    label: '任务与审批',
    icon: 'i-lucide-list-checks',
    to: `/projects/${props.projectId}/tasks`,
    badge: pendingCount.value
  },
  { label: '模型与角色', icon: 'i-lucide-cpu', to: '/models' }
])

const currentPath = computed(() => route.path.replace(/\/$/, '') || '/')
const nodeRootPath = computed(() => `/projects/${props.projectId}/nodes`)

const typeModalOpen = ref(false)
const editingTypeId = ref<string | null>(null)
const typeForm = reactive<{
  type: string
  name: string
  description: string
  icon: string
  color: SemanticColor
  fields: NodeTypeField[]
}>({
  type: '',
  name: '',
  description: '',
  icon: 'i-lucide-shapes',
  color: 'primary',
  fields: []
})

const editingType = computed(() => editingTypeId.value
  ? nodeTypes.value.find(type => type.id === editingTypeId.value)
  : undefined
)

function isActive(item: NavItem) {
  if (item.exact) {
    return currentPath.value === item.to
  }
  if (item.to === '/models') {
    return currentPath.value === '/models'
  }
  return currentPath.value === item.to || currentPath.value.startsWith(`${item.to}/`)
}

function isNodeTypeActive(typeSlug: string) {
  return currentPath.value === `/projects/${props.projectId}/${typeSlug}`
}

function resetTypeForm() {
  typeForm.type = ''
  typeForm.name = ''
  typeForm.description = ''
  typeForm.icon = 'i-lucide-shapes'
  typeForm.color = 'primary'
  typeForm.fields = []
}

function openCreateType() {
  editingTypeId.value = null
  resetTypeForm()
  typeModalOpen.value = true
}

function openEditType(type: NodeType) {
  editingTypeId.value = type.id
  typeForm.type = type.type
  typeForm.name = type.name
  typeForm.description = type.description ?? ''
  typeForm.icon = type.icon
  typeForm.color = type.color
  typeForm.fields = type.fields.map(field => ({
    ...field,
    options: field.options ? [...field.options] : undefined
  }))
  typeModalOpen.value = true
}

function addTypeField() {
  typeForm.fields.push({
    key: `field_${typeForm.fields.length + 1}`,
    label: '新字段',
    type: 'string',
    required: false
  })
}

function removeTypeField(index: number) {
  typeForm.fields.splice(index, 1)
}

function setFieldType(field: NodeTypeField, value: unknown) {
  field.type = value as NodeFieldType
  field.options = undefined
  field.default = undefined
}

function fieldOptionsText(field: NodeTypeField) {
  return field.options?.join('、') ?? ''
}

function setFieldOptions(field: NodeTypeField, value: unknown) {
  const options = String(value)
    .split(/[,，、]/)
    .map(item => item.trim())
    .filter(Boolean)
  field.options = options.length ? options : undefined
}

function validateTypeForm() {
  if (!/^[a-z0-9]+$/.test(typeForm.type)) {
    toast.add({ title: 'type 只能包含小写字母和数字', color: 'warning' })
    return false
  }
  if (nodeTypes.value.some(type => type.type === typeForm.type && type.id !== editingTypeId.value)) {
    toast.add({ title: '这个 type 已经存在', color: 'warning' })
    return false
  }
  if (!typeForm.name.trim()) {
    toast.add({ title: '请填写类型名称', color: 'warning' })
    return false
  }
  const keys = new Set<string>()
  for (const field of typeForm.fields) {
    if (!/^[a-z][a-z0-9_]*$/.test(field.key)) {
      toast.add({ title: '字段 key 只能包含小写字母、数字和下划线，且以字母开头', color: 'warning' })
      return false
    }
    if (!field.label.trim()) {
      toast.add({ title: '请填写字段显示名', color: 'warning' })
      return false
    }
    if (keys.has(field.key)) {
      toast.add({ title: `字段 key 重复：${field.key}`, color: 'warning' })
      return false
    }
    if (field.type === 'enum' && !field.options?.length) {
      toast.add({ title: `枚举字段「${field.label}」需要至少一个选项`, color: 'warning' })
      return false
    }
    keys.add(field.key)
  }
  return true
}

async function saveType() {
  if (!validateTypeForm()) {
    return
  }
  const fields = typeForm.fields.map(field => ({
    ...field,
    label: field.label.trim(),
    options: field.type === 'enum' && field.options ? [...field.options] : undefined
  }))
  const payload = {
    type: typeForm.type,
    name: typeForm.name.trim(),
    description: typeForm.description.trim() || null,
    icon: typeForm.icon,
    color: typeForm.color,
    fields
  }

  try {
    if (editingTypeId.value) {
      const previousSlug = editingType.value?.type
      await $fetch(`/api/node-types/${editingTypeId.value}`, {
        method: 'PATCH',
        body: payload
      })
      await queryCache.invalidateQueries({ key: queryKeys.nodeTypes(props.projectId) })
      toast.add({ title: `已更新类型「${payload.name}」`, color: 'success' })
      if (previousSlug && previousSlug !== payload.type && isNodeTypeActive(previousSlug)) {
        emit('navigate')
        await navigateTo(`/projects/${props.projectId}/${payload.type}`)
      }
    } else {
      await $fetch('/api/node-types', {
        method: 'POST',
        body: { projectId: props.projectId, ...payload }
      })
      await queryCache.invalidateQueries({ key: queryKeys.nodeTypes(props.projectId) })
      toast.add({ title: `已添加类型「${payload.name}」`, color: 'success' })
    }
    typeModalOpen.value = false
  } catch (error) {
    toast.add({
      title: '保存类型失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

async function removeEditingType() {
  if (!editingTypeId.value) {
    return
  }
  const type = editingType.value
  if (!type) {
    return
  }
  const wasActive = isNodeTypeActive(type.type)
  try {
    await $fetch(`/api/node-types/${type.id}`, {
      method: 'DELETE'
    })
  } catch {
    toast.add({
      title: '暂时不能移除类型',
      description: `「${type.name}」下仍有节点，或类型不存在。`,
      color: 'warning'
    })
    return
  }
  await queryCache.invalidateQueries({ key: queryKeys.nodeTypes(props.projectId) })
  typeModalOpen.value = false
  toast.add({ title: `已移除类型「${type.name}」`, color: 'success' })
  if (wasActive) {
    emit('navigate')
    await navigateTo(nodeRootPath.value)
  }
}
</script>

<template>
  <nav class="space-y-5">
    <div>
      <ul class="space-y-0.5">
        <li
          v-for="item in writingItems"
          :key="item.to"
        >
          <NuxtLink
            :to="item.to"
            class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition"
            :class="isActive(item)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted hover:bg-elevated hover:text-highlighted'"
            @click="emit('navigate')"
          >
            <UIcon
              :name="item.icon"
              class="size-4 shrink-0"
            />
            <span class="truncate">{{ item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div>
      <div class="flex items-center gap-0.5">
        <NuxtLink
          :to="nodeRootPath"
          class="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition"
          :class="currentPath === nodeRootPath
            ? 'bg-primary/10 font-medium text-primary'
            : 'text-muted hover:bg-elevated hover:text-highlighted'"
          @click="emit('navigate')"
        >
          <UIcon
            name="i-lucide-shapes"
            class="size-4 shrink-0"
          />
          <span class="truncate">节点</span>
        </NuxtLink>
        <UButton
          icon="i-lucide-plus"
          color="neutral"
          variant="ghost"
          size="xs"
          aria-label="新建节点类型"
          @click="openCreateType"
        />
      </div>

      <ul class="mt-0.5 space-y-0.5 pl-3">
        <li
          v-for="type in nodeTypes"
          :key="type.id"
          class="flex items-center gap-0.5"
        >
          <NuxtLink
            :to="`/projects/${props.projectId}/${type.type}`"
            class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition"
            :class="isNodeTypeActive(type.type)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted hover:bg-elevated hover:text-highlighted'"
            @click="emit('navigate')"
          >
            <UIcon
              :name="type.icon"
              class="size-3.5 shrink-0"
            />
            <span class="truncate">{{ type.name }}</span>
          </NuxtLink>
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="`编辑类型 ${type.name}`"
            @click="openEditType(type)"
          />
        </li>
      </ul>
    </div>

    <div>
      <ul class="space-y-0.5">
        <li
          v-for="item in collabItems"
          :key="item.to"
        >
          <NuxtLink
            :to="item.to"
            class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition"
            :class="isActive(item)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted hover:bg-elevated hover:text-highlighted'"
            @click="emit('navigate')"
          >
            <UIcon
              :name="item.icon"
              class="size-4 shrink-0"
            />
            <span class="truncate">{{ item.label }}</span>
            <span
              v-if="item.badge"
              class="ml-auto rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning"
            >
              {{ item.badge }}
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <UModal
      v-model:open="typeModalOpen"
      class="sm:max-w-2xl"
      :title="editingTypeId ? '编辑节点类型' : '新建节点类型'"
    >
      <template #body>
        <div class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField
              label="type"
              required
            >
              <UInput
                v-model="typeForm.type"
                placeholder="例如：character"
                class="w-full font-mono"
              />
            </UFormField>
            <UFormField
              label="名称"
              required
            >
              <UInput
                v-model="typeForm.name"
                placeholder="例如：人物"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField label="说明">
            <UTextarea
              v-model="typeForm.description"
              :rows="2"
              placeholder="这个类型用来描述什么？"
              class="w-full"
            />
          </UFormField>

          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField label="图标">
              <USelect
                v-model="typeForm.icon"
                :items="NODE_TYPE_ICON_OPTIONS"
                class="w-full"
              />
            </UFormField>
            <UFormField label="颜色">
              <USelect
                v-model="typeForm.color"
                :items="NODE_TYPE_COLOR_OPTIONS"
                class="w-full"
              />
            </UFormField>
          </div>

          <div>
            <div class="mb-2 flex items-center justify-between">
              <p class="text-xs font-medium text-dimmed">
                字段定义
              </p>
              <UButton
                icon="i-lucide-plus"
                color="neutral"
                variant="outline"
                size="xs"
                label="添加字段"
                @click="addTypeField"
              />
            </div>

            <div class="space-y-2">
              <div
                v-for="(field, index) in typeForm.fields"
                :key="index"
                class="space-y-2 rounded-lg border border-default p-3"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <UInput
                    v-model="field.key"
                    size="xs"
                    placeholder="key"
                    class="min-w-28 flex-1 font-mono"
                  />
                  <UInput
                    v-model="field.label"
                    size="xs"
                    placeholder="显示名"
                    class="min-w-28 flex-1"
                  />
                  <USelect
                    :model-value="field.type"
                    :items="NODE_FIELD_TYPE_OPTIONS"
                    size="xs"
                    class="w-28"
                    @update:model-value="value => setFieldType(field, value)"
                  />
                  <USwitch
                    v-model="field.required"
                    size="xs"
                    aria-label="必填"
                  />
                  <UButton
                    icon="i-lucide-x"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :aria-label="`移除字段 ${field.label}`"
                    @click="removeTypeField(index)"
                  />
                </div>
                <UInput
                  v-if="field.type === 'enum'"
                  :model-value="fieldOptionsText(field)"
                  size="xs"
                  placeholder="枚举选项，用逗号分隔"
                  class="w-full"
                  @update:model-value="value => setFieldOptions(field, value)"
                />
              </div>
            </div>
          </div>

          <p
            v-if="editingTypeId"
            class="text-xs leading-5 text-dimmed"
          >
            「{{ editingType?.name }}」下仍有节点时不能移除类型。
          </p>
        </div>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-between gap-2">
          <UButton
            v-if="editingTypeId"
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            label="移除类型"
            @click="removeEditingType"
          />
          <div class="ml-auto flex items-center gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              @click="typeModalOpen = false"
            />
            <UButton
              icon="i-lucide-check"
              :label="editingTypeId ? '保存' : '创建类型'"
              @click="saveType"
            />
          </div>
        </div>
      </template>
    </UModal>
  </nav>
</template>
