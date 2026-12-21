<!-- 管理章节校验规则。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { z } from 'zod'
import type { SemanticColor, ValidationRule, ValidationRuleSeverity } from '~/types/studio'
import { VALIDATION_RULE_SEVERITIES } from '~/types/enums'
import {
  useNovelQuery,
  useNovelValidationRulesQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const rulesQuery = useNovelValidationRulesQuery(projectId)
await Promise.all([novelQuery.refresh(), rulesQuery.refresh()])
const { data: rules } = rulesQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

useHead({
  title: () => project.value ? `${project.value.title} · 校验规则` : '校验规则'
})

const severityOptions: Array<{ label: string, value: ValidationRuleSeverity }> = [
  { label: '阻断', value: 'blocker' },
  { label: '警告', value: 'warning' },
  { label: '建议', value: 'suggestion' }
]

const severityMeta: Record<ValidationRuleSeverity, { label: string, color: SemanticColor }> = {
  blocker: { label: '阻断', color: 'error' },
  warning: { label: '警告', color: 'warning' },
  suggestion: { label: '建议', color: 'info' }
}

/** 规则 Form的数据结构。 */
interface RuleForm {
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 执行指令。 */
  instruction: string
  /** 严重程度。 */
  severity: ValidationRuleSeverity
  /** 是否启用。 */
  enabled: boolean
}

/** emptyForm。 */
function emptyForm(): RuleForm {
  return {
    name: '',
    description: '',
    instruction: '',
    severity: 'warning',
    enabled: true
  }
}

const form = reactive<RuleForm>(emptyForm())
const ruleSchema = z.object({
  name: z.string().trim().min(1, '规则名称不能为空'),
  description: z.string(),
  instruction: z.string().trim().min(1, '判定指令不能为空'),
  severity: z.enum(VALIDATION_RULE_SEVERITIES, '严重度不合法'),
  enabled: z.boolean()
})

const editingRuleId = ref<string | null>(null)
const formOpen = ref(false)

const deleteOpen = ref(false)
const deletingRule = ref<ValidationRule | null>(null)

const formTitle = computed(() => editingRuleId.value ? '编辑规则' : '新建规则')

const { mutateAsync: saveRuleMutation, isLoading: saving } = useMutation({
  mutation: (input: { id: string | null, body: RuleForm }) => input.id
    ? $fetch<ValidationRule>(`/api/rules/${input.id}`, { method: 'PATCH', body: input.body })
    : $fetch<ValidationRule>(`/api/novels/${projectId.value}/rules`, { method: 'POST', body: input.body }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.validationRules(projectId.value) })
})

const { mutateAsync: toggleRuleMutation } = useMutation({
  mutation: (input: { id: string, enabled: boolean }) => $fetch(`/api/rules/${input.id}`, {
    method: 'PATCH',
    body: { enabled: input.enabled }
  }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.validationRules(projectId.value) })
})

const { mutateAsync: removeRuleMutation, isLoading: deleting } = useMutation({
  mutation: (id: string) => $fetch(`/api/rules/${id}`, { method: 'DELETE' }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.validationRules(projectId.value) })
})

/** resetForm。 */
function resetForm() {
  editingRuleId.value = null
  Object.assign(form, emptyForm())
}

/** 创建规则。 */
function createRule() {
  resetForm()
  formOpen.value = true
}

/** 处理edit 规则。
 * @param rule - 规则
 */
function editRule(rule: ValidationRule) {
  editingRuleId.value = rule.id
  Object.assign(form, {
    name: rule.name,
    description: rule.description,
    instruction: rule.instruction,
    severity: rule.severity,
    enabled: rule.enabled
  })
  formOpen.value = true
}

/** 打开delete。
 * @param rule - 规则
 */
function openDelete(rule: ValidationRule) {
  deletingRule.value = rule
  deleteOpen.value = true
}

/** 保存规则。 */
async function saveRule() {
  const body = {
    name: form.name.trim(),
    description: form.description.trim(),
    instruction: form.instruction.trim(),
    severity: form.severity,
    enabled: form.enabled
  }
  try {
    await saveRuleMutation({ id: editingRuleId.value, body })
    toast.add({
      title: editingRuleId.value ? '规则已更新' : '规则已创建',
      color: 'success'
    })
    formOpen.value = false
    resetForm()
  } catch (error) {
    toast.add({
      title: '保存规则失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

/** 处理toggle 规则。
 * @param rule - 规则
 * @param enabled - 是否启用
 */
async function toggleRule(rule: ValidationRule, enabled: boolean) {
  const previousEnabled = rule.enabled
  queryCache.setQueryData<ValidationRule[]>(
    queryKeys.validationRules(projectId.value),
    current => (current ?? []).map(item => item.id === rule.id ? { ...item, enabled } : item)
  )
  try {
    await toggleRuleMutation({ id: rule.id, enabled })
  } catch (error) {
    queryCache.setQueryData<ValidationRule[]>(
      queryKeys.validationRules(projectId.value),
      current => (current ?? []).map(item => item.id === rule.id ? { ...item, enabled: previousEnabled } : item)
    )
    toast.add({
      title: '更新规则状态失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

/** 移除规则。 */
async function removeRule() {
  const rule = deletingRule.value
  if (!rule) {
    return
  }

  try {
    await removeRuleMutation(rule.id)
    if (editingRuleId.value === rule.id) {
      resetForm()
    }
    toast.add({ title: '规则已删除', color: 'success' })
    deleteOpen.value = false
  } catch (error) {
    toast.add({
      title: '删除规则失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="validation-rules-panel"
  >
    <template #header>
      <UDashboardNavbar title="校验规则">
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
              校验规则说明
            </h2>
            <p class="page-intro__lead">
              校验规则用于 AI 审批章节时的检查标准，不是数据库约束，也不会直接修改正文。
            </p>
            <p class="page-intro__hint">
              每条规则包含名称、AI 判定指令、严重度和默认启用状态。规则按章节关联生效；章节未覆盖时使用默认值，可在章节编辑页单独启用或停用。
            </p>
          </div>
        </section>

        <section>
          <div class="section-head">
            <h2 class="section-title">
              规则列表
            </h2>
            <UButton
              icon="i-lucide-plus"
              label="新建规则"
              @click="createRule"
            />
          </div>

          <div
            v-if="rules.length"
            class="divide-y divide-default border-y border-default"
          >
            <article
              v-for="rule in rules"
              :key="rule.id"
              class="py-4"
            >
              <div class="flex items-start gap-3">
                <USwitch
                  :model-value="rule.enabled"
                  :aria-label="`${rule.enabled ? '默认停用' : '默认启用'}规则 ${rule.name}`"
                  title="默认启用状态（未被章节覆盖时生效）"
                  @update:model-value="toggleRule(rule, $event)"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-sm font-medium text-highlighted">
                      {{ rule.name }}
                    </h3>
                    <UBadge
                      :color="severityMeta[rule.severity].color"
                      variant="subtle"
                      size="xs"
                    >
                      {{ severityMeta[rule.severity].label }}
                    </UBadge>
                    <UBadge
                      v-if="!rule.enabled"
                      color="neutral"
                      variant="subtle"
                      size="xs"
                    >
                      默认停用
                    </UBadge>
                  </div>
                  <p
                    v-if="rule.description"
                    class="mt-1 text-xs leading-5 text-muted"
                  >
                    {{ rule.description }}
                  </p>
                  <p class="mt-2 whitespace-pre-wrap text-sm leading-6 text-default">
                    {{ rule.instruction }}
                  </p>
                  <p class="mt-2 text-[11px] text-dimmed">
                    更新于 {{ rule.updatedAt }}
                  </p>
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <UButton
                    icon="i-lucide-pencil"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :aria-label="`编辑规则 ${rule.name}`"
                    title="编辑"
                    @click="editRule(rule)"
                  />
                  <UButton
                    icon="i-lucide-trash-2"
                    color="error"
                    variant="ghost"
                    size="xs"
                    :aria-label="`删除规则 ${rule.name}`"
                    title="删除"
                    @click="openDelete(rule)"
                  />
                </div>
              </div>
            </article>
          </div>

          <UEmpty
            v-else
            icon="i-lucide-shield-check"
            title="还没有校验规则"
            description="创建一条规则，让 AI 审批时知道应该检查什么。"
            variant="naked"
          >
            <template #actions>
              <UButton
                icon="i-lucide-plus"
                label="新建规则"
                @click="createRule"
              />
            </template>
          </UEmpty>
        </section>
      </div>

      <USlideover
        v-model:open="formOpen"
        :title="formTitle"
        :ui="{ content: 'sm:max-w-xl' }"
      >
        <template #body>
          <UForm
            id="rule-form"
            :schema="ruleSchema"
            :state="form"
            class="space-y-4"
            @submit="saveRule"
          >
            <UFormField
              label="规则名称"
              name="name"
              required
            >
              <UInput
                v-model="form.name"
                placeholder="例如：人物知情边界"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="AI 判定指令"
              name="instruction"
              required
            >
              <UTextarea
                v-model="form.instruction"
                :rows="5"
                autoresize
                :maxrows="12"
                placeholder="告诉 AI 应该检查什么，以及发现问题时如何给出证据。"
                class="w-full"
              />
            </UFormField>

            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField
                label="严重度"
                name="severity"
              >
                <USelect
                  v-model="form.severity"
                  :items="severityOptions"
                  class="w-full"
                />
              </UFormField>
              <UFormField
                label="默认启用"
                name="enabled"
                help="未被章节覆盖时使用该状态，可在章节编辑页按章节覆盖。"
              >
                <USwitch v-model="form.enabled" />
              </UFormField>
            </div>

            <UFormField
              label="规则说明"
              name="description"
            >
              <UTextarea
                v-model="form.description"
                :rows="2"
                autoresize
                :maxrows="5"
                placeholder="可选，说明这条规则要防止什么问题。"
                class="w-full"
              />
            </UFormField>
          </UForm>
        </template>

        <template #footer>
          <div class="flex w-full items-center justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="saving"
              @click="formOpen = false"
            />
            <UButton
              type="submit"
              form="rule-form"
              icon="i-lucide-check"
              :label="editingRuleId ? '保存' : '创建规则'"
              :loading="saving"
              :disabled="saving"
            />
          </div>
        </template>
      </USlideover>

      <UModal
        v-model:open="deleteOpen"
        title="删除校验规则"
      >
        <template #body>
          <p
            v-if="deletingRule"
            class="text-sm leading-6 text-default"
          >
            删除规则「{{ deletingRule.name }}」后，后续 AI 审批将不再使用这条规则。
          </p>
        </template>
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="deleting"
              @click="deleteOpen = false"
            />
            <UButton
              color="error"
              icon="i-lucide-trash-2"
              label="删除规则"
              :loading="deleting"
              @click="removeRule"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
