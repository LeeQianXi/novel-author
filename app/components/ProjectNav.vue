<script setup lang="ts">
import type { NodeType, SemanticColor } from '~/types/studio'
import { NODE_TYPE_COLOR_OPTIONS, NODE_TYPE_ICON_OPTIONS } from '~/utils/studio'

interface NavItem {
  label: string
  icon: string
  to: string
  exact?: boolean
  badge?: number
}

const props = defineProps<{ projectId: string }>()
const emit = defineEmits<{ navigate: [] }>()

const store = useStudioStore()
const route = useRoute()
const toast = useToast()

const writingItems = computed<NavItem[]>(() => [
  { label: '概览', icon: 'i-lucide-layout-dashboard', to: `/projects/${props.projectId}`, exact: true },
  { label: '章节写作', icon: 'i-lucide-pen-line', to: `/projects/${props.projectId}/editor` }
])

const collabItems = computed<NavItem[]>(() => [
  {
    label: '任务与审批',
    icon: 'i-lucide-list-checks',
    to: `/projects/${props.projectId}/tasks`,
    badge: store.pendingApprovalCount(props.projectId)
  },
  { label: '模型与角色', icon: 'i-lucide-cpu', to: '/models' }
])

const currentPath = computed(() => route.path.replace(/\/$/, '') || '/')
const nodeRootPath = computed(() => `/projects/${props.projectId}/nodes`)
const nodeTypes = computed(() => store.nodeTypes)

const typeModalOpen = ref(false)
const editingTypeId = ref<string | null>(null)
const typeForm = reactive<{ name: string, icon: string, color: SemanticColor }>({
  name: '',
  icon: 'i-lucide-shapes',
  color: 'primary'
})

const editingType = computed(() => editingTypeId.value ? store.nodeTypeById(editingTypeId.value) : undefined)
const editingNodeCount = computed(() => editingTypeId.value
  ? store.nodes.filter(node => node.typeId === editingTypeId.value).length
  : 0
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

function isNodeTypeActive(typeId: string) {
  return currentPath.value === `/projects/${props.projectId}/${typeId}`
}

function openCreateType() {
  editingTypeId.value = null
  typeForm.name = ''
  typeForm.icon = 'i-lucide-shapes'
  typeForm.color = 'primary'
  typeModalOpen.value = true
}

function openEditType(type: NodeType) {
  editingTypeId.value = type.id
  typeForm.name = type.name
  typeForm.icon = type.icon
  typeForm.color = type.color
  typeModalOpen.value = true
}

function saveType() {
  const name = typeForm.name.trim()
  if (!name) {
    toast.add({ title: '请填写类型名称', color: 'warning' })
    return
  }
  if (nodeTypes.value.some(type => type.name === name && type.id !== editingTypeId.value)) {
    toast.add({ title: '这个类型已经存在', color: 'warning' })
    return
  }
  if (editingTypeId.value) {
    store.updateNodeType(editingTypeId.value, { name, icon: typeForm.icon, color: typeForm.color })
    toast.add({ title: `已更新类型「${name}」`, color: 'success' })
  } else {
    store.addNodeType({ name, icon: typeForm.icon, color: typeForm.color })
    toast.add({ title: `已添加类型「${name}」`, color: 'success' })
  }
  typeModalOpen.value = false
}

function removeEditingType() {
  if (!editingTypeId.value) {
    return
  }
  const type = store.nodeTypeById(editingTypeId.value)
  if (!type) {
    return
  }
  if (editingNodeCount.value > 0) {
    toast.add({
      title: '暂时不能移除类型',
      description: `「${type.name}」下还有 ${editingNodeCount.value} 个节点，先移除或迁移这些节点。`,
      color: 'warning'
    })
    return
  }
  store.removeNodeType(type.id)
  typeModalOpen.value = false
  toast.add({ title: `已移除类型「${type.name}」`, color: 'success' })
  if (isNodeTypeActive(type.id)) {
    emit('navigate')
    navigateTo(nodeRootPath.value)
  }
}
</script>

<template>
  <nav class="space-y-5">
    <div>
      <p class="px-2.5 pb-1.5 text-[11px] font-medium tracking-[0.18em] text-dimmed">
        写作
      </p>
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
      <p class="px-2.5 pb-1.5 text-[11px] font-medium tracking-[0.18em] text-dimmed">
        数据
      </p>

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
            :to="`/projects/${props.projectId}/${type.id}`"
            class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition"
            :class="isNodeTypeActive(type.id)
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

      <p
        v-if="!nodeTypes.length"
        class="px-2.5 py-2 text-xs text-dimmed"
      >
        还没有类型，点击 + 新建。
      </p>
    </div>

    <div>
      <p class="px-2.5 pb-1.5 text-[11px] font-medium tracking-[0.18em] text-dimmed">
        协作
      </p>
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
      :title="editingTypeId ? '编辑节点类型' : '新建节点类型'"
      description="类型只是标签，可以随时改名、换色或移除。"
    >
      <template #body>
        <div class="space-y-4">
          <UFormField
            label="类型名称"
            required
          >
            <UInput
              v-model="typeForm.name"
              placeholder="例如：人物、场景、背景故事"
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

          <p
            v-if="editingTypeId"
            class="text-xs leading-5 text-dimmed"
          >
            <template v-if="editingNodeCount > 0">
              「{{ editingType?.name }}」下有 {{ editingNodeCount }} 个节点，需要先移除或迁移这些节点才能移除类型。
            </template>
            <template v-else>
              「{{ editingType?.name }}」下没有节点，可以直接移除类型。
            </template>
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
