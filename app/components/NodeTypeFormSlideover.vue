<!-- 编辑节点类型和字段。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { z } from 'zod'
import type { NodeFieldType, NodeType, NodeTypeField, NodeTypeIcon, SemanticColor } from '~/types/studio'
import { NODE_FIELD_TYPES, NODE_TYPE_ICONS, SEMANTIC_COLORS } from '~/types/enums'
import { queryKeys } from '~/utils/queryKeys'
import {
  NODE_FIELD_TYPE_OPTIONS,
  NODE_TYPE_COLOR_OPTIONS,
  NODE_TYPE_ICON_OPTIONS
} from '~/utils/studio'

const props = defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 类型列表。 */
  types: NodeType[]
  /** 类型。 */
  type?: NodeType | null
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  /** 是否已保存。 */
  saved: [slug: string, previousSlug?: string]
  /** 是否已移除。 */
  removed: [slug: string]
}>()

const toast = useToast()
const queryCache = useQueryCache()

const typeForm = reactive<{
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 图标。 */
  icon: NodeTypeIcon
  /** 颜色。 */
  color: SemanticColor
  /** 字段列表。 */
  fields: NodeTypeField[]
}>({
  type: '',
  name: '',
  description: '',
  icon: 'i-lucide-shapes',
  color: 'primary',
  fields: []
})

const editingTypeId = computed(() => props.type?.id ?? null)

const nodeTypeFieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]*$/, '字段 key 只能包含小写字母、数字和下划线，且以字母开头'),
  label: z.string().trim().min(1, '请填写字段显示名'),
  type: z.enum(NODE_FIELD_TYPES, '字段类型不合法'),
  required: z.boolean(),
  default: z.unknown().optional(),
  options: z.array(z.string()).optional(),
  description: z.string().optional()
}).superRefine((field, ctx) => {
  if (field.type === 'enum' && !field.options?.length) {
    ctx.addIssue({ code: 'custom', message: `枚举字段「${field.label}」需要至少一个选项`, path: ['options'] })
  }
})

const typeSchema = z.object({
  type: z.string().regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字'),
  name: z.string().trim().min(1, '请填写类型名称'),
  description: z.string(),
  icon: z.enum(NODE_TYPE_ICONS, '图标不合法'),
  color: z.enum(SEMANTIC_COLORS, '颜色不合法'),
  fields: z.array(nodeTypeFieldSchema).superRefine((fields, ctx) => {
    const keys = new Set<string>()
    fields.forEach((field, index) => {
      if (keys.has(field.key)) {
        ctx.addIssue({ code: 'custom', message: `字段 key 重复：${field.key}`, path: [index, 'key'] })
      }
      keys.add(field.key)
    })
  })
}).superRefine((value, ctx) => {
  if (props.types.some(type => type.type === value.type && type.id !== editingTypeId.value)) {
    ctx.addIssue({ code: 'custom', message: '这个 type 已经存在', path: ['type'] })
  }
})

/** reset类型Form。 */
function resetTypeForm() {
  typeForm.type = ''
  typeForm.name = ''
  typeForm.description = ''
  typeForm.icon = 'i-lucide-shapes'
  typeForm.color = 'primary'
  typeForm.fields = []
}

/** 加载类型 Form。
 * @param type - 类型
 */
function loadTypeForm(type: NodeType) {
  typeForm.type = type.type
  typeForm.name = type.name
  typeForm.description = type.description ?? ''
  typeForm.icon = type.icon
  typeForm.color = type.color
  typeForm.fields = type.fields.map(field => ({
    ...field,
    options: field.options ? [...field.options] : undefined
  }))
}

watch(open, (isOpen) => {
  if (!isOpen) {
    return
  }
  if (props.type) {
    loadTypeForm(props.type)
  } else {
    resetTypeForm()
  }
}, { immediate: true })

/** 添加类型 字段。 */
function addTypeField() {
  typeForm.fields.push({
    key: `field_${typeForm.fields.length + 1}`,
    label: '新字段',
    type: 'string',
    required: false
  })
}

/** 移除类型 字段。
 * @param index - 索引
 */
function removeTypeField(index: number) {
  typeForm.fields.splice(index, 1)
}

/** 设置字段 类型。
 * @param field - 字段
 * @param value - 值
 */
function setFieldType(field: NodeTypeField, value: unknown) {
  field.type = value as NodeFieldType
  field.options = undefined
  field.default = undefined
}

/** 处理字段 选项 Text。
 * @param field - 字段
 */
function fieldOptionsText(field: NodeTypeField) {
  return field.options?.join('、') ?? ''
}

/** 设置字段 选项。
 * @param field - 字段
 * @param value - 值
 */
function setFieldOptions(field: NodeTypeField, value: unknown) {
  const options = String(value)
    .split(/[,，、]/)
    .map(item => item.trim())
    .filter(Boolean)
  field.options = options.length ? options : undefined
}

/** 节点 类型 Payload的数据结构。 */
interface NodeTypePayload {
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 图标。 */
  icon: NodeTypeIcon
  /** 颜色。 */
  color: SemanticColor
  /** 字段列表。 */
  fields: NodeTypeField[]
}

const { mutateAsync: saveTypeMutation, isLoading: saving } = useMutation({
  mutation: async (input: { id?: string, body: NodeTypePayload }) => {
    if (input.id) {
      await $fetch(`/api/node-types/${input.id}`, { method: 'PATCH', body: input.body })
      return
    }
    await $fetch('/api/node-types', { method: 'POST', body: { projectId: props.projectId, ...input.body } })
  },
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.nodeTypes(props.projectId) })
})

const { mutateAsync: removeTypeMutation, isLoading: removing } = useMutation({
  mutation: (id: string) => $fetch(`/api/node-types/${id}`, { method: 'DELETE' }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.nodeTypes(props.projectId) })
})

/** 保存类型。 */
async function saveType() {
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
    const previousSlug = props.type?.type
    await saveTypeMutation({ id: props.type?.id, body: payload })
    toast.add({
      title: props.type ? `已更新类型「${payload.name}」` : `已添加类型「${payload.name}」`,
      color: 'success'
    })
    emit('saved', payload.type, previousSlug)
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存类型失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

/** 移除editing 类型。 */
async function removeEditingType() {
  if (!props.type) {
    return
  }
  try {
    await removeTypeMutation(props.type.id)
  } catch {
    toast.add({
      title: '暂时不能移除类型',
      description: `「${props.type.name}」下仍有节点，或类型不存在。`,
      color: 'warning'
    })
    return
  }
  emit('removed', props.type.type)
  toast.add({ title: `已移除类型「${props.type.name}」`, color: 'success' })
  open.value = false
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="type ? '编辑节点类型' : '新建节点类型'"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <UForm
        id="node-type-form"
        :schema="typeSchema"
        :state="typeForm"
        class="space-y-4"
        @submit="saveType"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField
            label="type"
            name="type"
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
            name="name"
            required
          >
            <UInput
              v-model="typeForm.name"
              placeholder="例如：人物"
              class="w-full"
            />
          </UFormField>
        </div>

        <UFormField
          label="说明"
          name="description"
        >
          <UTextarea
            v-model="typeForm.description"
            :rows="2"
            placeholder="这个类型用来描述什么？"
            class="w-full"
          />
        </UFormField>

        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField
            label="图标"
            name="icon"
          >
            <USelect
              v-model="typeForm.icon"
              :items="NODE_TYPE_ICON_OPTIONS"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="颜色"
            name="color"
          >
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
              <div class="flex flex-wrap items-start gap-2">
                <UFormField
                  :name="`fields.${index}.key`"
                  class="min-w-28 flex-1"
                >
                  <UInput
                    v-model="field.key"
                    size="xs"
                    placeholder="key"
                    class="w-full font-mono"
                  />
                </UFormField>
                <UFormField
                  :name="`fields.${index}.label`"
                  class="min-w-28 flex-1"
                >
                  <UInput
                    v-model="field.label"
                    size="xs"
                    placeholder="显示名"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  :name="`fields.${index}.type`"
                  class="w-28"
                >
                  <USelect
                    :model-value="field.type"
                    :items="NODE_FIELD_TYPE_OPTIONS"
                    size="xs"
                    class="w-full"
                    @update:model-value="value => setFieldType(field, value)"
                  />
                </UFormField>
                <UFormField
                  :name="`fields.${index}.required`"
                  class="w-auto"
                >
                  <USwitch
                    v-model="field.required"
                    size="xs"
                    aria-label="必填"
                  />
                </UFormField>
                <UButton
                  icon="i-lucide-x"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  :aria-label="`移除字段 ${field.label}`"
                  @click="removeTypeField(index)"
                />
              </div>
              <UFormField
                v-if="field.type === 'enum'"
                :name="`fields.${index}.options`"
                class="w-full"
              >
                <UInput
                  :model-value="fieldOptionsText(field)"
                  size="xs"
                  placeholder="枚举选项，用逗号分隔"
                  class="w-full"
                  @update:model-value="value => setFieldOptions(field, value)"
                />
              </UFormField>
            </div>
          </div>
        </div>

        <p
          v-if="type"
          class="text-xs leading-5 text-dimmed"
        >
          「{{ type.name }}」下仍有节点时不能移除类型。
        </p>
      </UForm>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UButton
          v-if="type"
          color="error"
          variant="ghost"
          icon="i-lucide-trash-2"
          label="移除类型"
          :loading="removing"
          :disabled="removing || saving"
          @click="removeEditingType"
        />
        <div class="ml-auto flex items-center gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="open = false"
          />
          <UButton
            type="submit"
            form="node-type-form"
            icon="i-lucide-check"
            :label="type ? '保存' : '创建类型'"
            :loading="saving"
            :disabled="saving"
          />
        </div>
      </div>
    </template>
  </USlideover>
</template>
