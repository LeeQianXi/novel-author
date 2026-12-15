<script setup lang="ts">
import type { Provider } from '~/types/studio'
import { PROVIDER_STATUS_META } from '~/utils/studio'

const props = defineProps<{ provider: Provider }>()
const emit = defineEmits<{ sync: [], test: [] }>()

const providerIcons: Record<string, string> = {
  openai: 'i-lucide-cloud',
  anthropic: 'i-lucide-sparkles',
  ollama: 'i-lucide-server',
  openrouter: 'i-lucide-network'
}

const icon = computed(() => providerIcons[props.provider.id] ?? 'i-lucide-cloud')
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
        <UBadge
          :color="PROVIDER_STATUS_META[provider.status].color"
          variant="subtle"
          size="xs"
        >
          {{ PROVIDER_STATUS_META[provider.status].label }}
        </UBadge>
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
            @click="emit('sync')"
          />
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-lucide-activity"
            label="测试"
            @click="emit('test')"
          />
        </div>
      </div>
    </template>
  </UPageCard>
</template>
