<!-- 编辑设定节点。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { CanonNodeVo, LevelVo, NodeTypeVo } from '~/types/vo'

const props = defineProps<{
  /** 项目ID。 */
  novelId: string
  /** 节点类型列表。 */
  nodeTypes: NodeTypeVo[]
  /** 层级列表。 */
  levels: LevelVo[]
  /** 类型ID。 */
  typeId?: string
  /** 节点。 */
  node?: CanonNodeVo | null
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  /** 是否已保存。 */
  saved: [node: CanonNodeVo]
  /** 移除操作。 */
  remove: [node: CanonNodeVo]
}>()

const toast = useToast()
const queryCache = useQueryCache()

const nodeForm = reactive<Partial<NodeSchema>>({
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

/** 处理节点 类型 By ID。
 * @param typeId - 类型 ID
 */
function nodeTypeById(typeId: string | undefined) {
  return props.nodeTypes.find(type => type.id === typeId)
}

const formType = computed(() => nodeTypeById(nodeForm.nodeTypeId))
const formFields = computed(() => formType.value?.fields ?? [])

const nodeSchema = computed(() => {
  const dataShape: Record<string, z.ZodType> = {}
  for (const field of formFields.value) {
    dataShape[field.key] = z.unknown().superRefine((value, ctx) => {
      const empty = value === undefined || value === null || value === ''
      if (empty) {
        if (field.required) {
          ctx.addIssue({ code: 'custom', message: '请填写必填字段' })
        }
        return
      }
      if (field.type === 'number') {
        const number = typeof value === 'number' ? value : Number(value)
        if (!Number.isFinite(number)) {
          ctx.addIssue({ code: 'custom', message: '需要数字' })
        }
        return
      }
      if (field.type === 'date' && (typeof value !== 'string' || Number.isNaN(Date.parse(value)))) {
        ctx.addIssue({ code: 'custom', message: '需要合法的日期时间' })
        return
      }
      if (field.type === 'json' && typeof value === 'string') {
        try {
          JSON.parse(value)
        } catch {
          ctx.addIssue({ code: 'custom', message: '不是合法 JSON' })
        }
        return
      }
      if (field.type === 'enum' && !field.options?.includes(String(value))) {
        ctx.addIssue({ code: 'custom', message: '请选择有效选项' })
      }
    })
  }
  return z.object({
    nodeTypeId: z.string().min(1, '请先选择节点类型'),
    levelId: z.string().min(1, '请先选择层级'),
    name: z.string().trim().min(1, '请填写节点名称'),
    description: z.string(),
    data: z.object(dataShape)
  })
})
type NodeSchema = z.output<typeof nodeSchema.value>

/** 处理clone 数据。
 * @param data - 数据
 */
function cloneData(data: Record<string, unknown>) {
  return JSON.parse(JSON.stringify(data ?? {})) as Record<string, unknown>
}

/** initializeForm。 */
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

/** reset节点数据。 */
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

/** 处理on 类型 Change。
 * @param value - 值
 */
function onTypeChange(value: unknown) {
  nodeForm.nodeTypeId = String(value)
  resetNodeData()
}

/** 处理字段 值。
 * @param field - 字段
 */
function fieldValue(field: NodeTypeField) {
  return nodeForm.data?.[field.key]
}

/** 处理字段 String 值。
 * @param field - 字段
 */
function fieldStringValue(field: NodeTypeField) {
  const value = fieldValue(field)
  if (value === undefined || value === null) {
    return ''
  }
  return typeof value === 'string' ? value : String(value)
}

/** 处理json Text。
 * @param field - 字段
 */
function jsonText(field: NodeTypeField) {
  const value = fieldValue(field)
  if (value === undefined || value === null) {
    return ''
  }
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/** 设置字段 String 值。
 * @param field - 字段
 * @param value - 值
 */
function setFieldStringValue(field: NodeTypeField, value: unknown) {
  const data = nodeForm.data ??= {}
  const text = String(value)
  if (text === '') {
    data[field.key] = undefined
    return
  }
  data[field.key] = text
}

/** 设置number 字段 值。
 * @param field - 字段
 * @param value - 值
 */
function setNumberFieldValue(field: NodeTypeField, value: unknown) {
  const data = nodeForm.data ??= {}
  const text = String(value)
  if (text === '') {
    data[field.key] = undefined
    return
  }
  const number = Number(text)
  data[field.key] = Number.isFinite(number) ? number : text
}

/** 设置json 字段 值。
 * @param field - 字段
 * @param value - 值
 */
function setJsonFieldValue(field: NodeTypeField, value: unknown) {
  const data = nodeForm.data ??= {}
  data[field.key] = String(value)
}

/** 设置boolean 字段 值。
 * @param field - 字段
 * @param value - 值
 */
function setBooleanFieldValue(field: NodeTypeField, value: unknown) {
  const data = nodeForm.data ??= {}
  data[field.key] = Boolean(value)
}

/** 处理字段 输入 类型。
 * @param field - 字段
 */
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

/** prepare节点数据。
 * @param values - 已校验的字段值
 */
function prepareNodeData(values: Record<string, unknown>) {
  const data: Record<string, unknown> = {}
  for (const field of formFields.value) {
    const value = values[field.key]
    if (field.type === 'boolean') {
      data[field.key] = Boolean(value)
      continue
    }
    if (value === undefined || value === null || value === '') {
      continue
    }
    if (field.type === 'json') {
      data[field.key] = typeof value === 'string' ? JSON.parse(value) : value
      continue
    }
    if (field.type === 'number') {
      data[field.key] = typeof value === 'number' ? value : Number(value)
      continue
    }
    data[field.key] = value
  }
  return data
}

/** 节点 Payload的数据结构。 */
interface NodePayload {
  /** 节点类型ID。 */
  nodeTypeId: string
  /** 层级ID。 */
  levelId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 数据。 */
  data: Record<string, unknown>
}

const { mutateAsync: saveNodeMutation, isLoading: saving } = useMutation({
  mutation: async (input: { id?: string, body: NodePayload }) => toCanonNodeVo(input.id
    ? await $fetch<CanonNodeDto>(`/api/novels/${props.novelId}/nodes/${input.id}`, { method: 'PATCH', body: input.body })
    : await $fetch<CanonNodeDto>(`/api/novels/${props.novelId}/nodes`, {
        method: 'POST',
        body: input.body
      })),
  /** 处理on 是否成功。
   * @param _saved - 是否已保存
   * @param input - 输入
   */
  async onSuccess(_saved, input) {
    if (input.id) {
      await queryCache.invalidateQueries({ key: queryKeys.nodes(props.novelId) })
      return
    }
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.nodes(props.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 保存节点。 */
async function saveNode(event: FormSubmitEvent<NodeSchema>) {
  const payload: NodePayload = {
    nodeTypeId: event.data.nodeTypeId,
    levelId: event.data.levelId,
    name: event.data.name,
    description: event.data.description,
    data: prepareNodeData(event.data.data)
  }
  try {
    const saved = await saveNodeMutation({ id: props.node?.id, body: payload })
    toast.add({ title: props.node ? '节点已更新' : '节点已创建', color: 'success' })
    open.value = false
    emit('saved', saved)
  } catch (error) {
    toast.add({
      title: props.node ? '更新节点失败' : '创建节点失败',
      description: getErrorMessage(error, '请稍后重试'),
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
      <UForm
        id="node-form"
        :schema="nodeSchema"
        :state="nodeForm"
        class="space-y-4"
        @submit="saveNode"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField
            label="类型"
            name="nodeTypeId"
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
            name="levelId"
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
          name="name"
          required
        >
          <UInput
            v-model="nodeForm.name"
            placeholder="例如：沈知微"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="说明"
          name="description"
        >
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
            :name="`data.${field.key}`"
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
      </UForm>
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
            type="submit"
            form="node-form"
            icon="i-lucide-check"
            :label="node ? '保存' : '创建节点'"
            :loading="saving"
            :disabled="saving"
          />
        </div>
      </div>
    </template>
  </USlideover>
</template>
