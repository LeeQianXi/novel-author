<!-- 展示模型供应方。 -->
<script setup lang="ts">
import type { Provider } from '~/types/studio'
import { PROVIDER_PROTOCOL_META, PROVIDER_STATUS_META } from '~/utils/studio'

const props = defineProps<{
  /** 供应方。 */
  provider: Provider
  /** 测试状态。 */
  testing?: boolean
  /** 同步状态。 */
  syncing?: boolean
}>()
const emit = defineEmits<{ sync: [], test: [], edit: [] }>()

const icon = computed(() => PROVIDER_PROTOCOL_META[props.provider.protocol].icon)
</script>

<template>
  <UPageCard
    :title="provider.name"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div class="flex w-full items-center justify-between gap-2">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
          <UIcon
            :name="icon"
            class="size-4.5"
          />
        </span>
        <div class="flex items-center gap-1">
          <UBadge
            :color="PROVIDER_STATUS_META[provider.status].color"
            variant="subtle"
            size="xs"
          >
            {{ PROVIDER_STATUS_META[provider.status].label }}
          </UBadge>
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="`编辑 Provider ${provider.name}`"
            title="编辑 Provider"
            @click="emit('edit')"
          />
        </div>
      </div>
    </template>

    <template #description>
      <code class="text-xs text-dimmed">{{ provider.baseUrl }}</code>
    </template>

    <template #footer>
      <div class="w-full space-y-3">
        <dl class="grid grid-cols-3 gap-2 text-xs">
          <div>
            <dt class="text-dimmed">
              密钥
            </dt>
            <dd class="mt-0.5 truncate text-default">
              {{ provider.keyHint }}
            </dd>
          </div>
          <div>
            <dt class="text-dimmed">
              模型
            </dt>
            <dd class="mt-0.5 text-default">
              {{ provider.modelCount }} 个
            </dd>
          </div>
          <div>
            <dt class="text-dimmed">
              最近同步
            </dt>
            <dd class="mt-0.5 text-default">
              {{ provider.lastSync }}
            </dd>
          </div>
        </dl>

        <div class="flex gap-2">
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            icon="i-lucide-refresh-cw"
            label="同步模型"
            class="flex-1"
            :aria-label="`同步 ${provider.name} 模型`"
            :loading="syncing"
            :disabled="testing"
            @click="emit('sync')"
          />
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-lucide-activity"
            label="测试"
            :aria-label="`测试 ${provider.name} 连接`"
            :loading="testing"
            :disabled="syncing"
            @click="emit('test')"
          />
        </div>
      </div>
    </template>
  </UPageCard>
</template>
