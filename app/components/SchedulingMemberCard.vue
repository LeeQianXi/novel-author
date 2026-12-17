<!-- 展示调度角色状态和模型。 -->
<script setup lang="ts">
import type { SchedulingMember } from '~/types/scheduling'
import { SCHEDULING_MEMBER_STATUS_META } from '~/utils/scheduling'

const props = defineProps<{
  /** 成员。 */
  member: SchedulingMember
  /** 模型选项。 */
  modelOptions: Array<{ label: string, value: string }>
  /** 是否忙碌。 */
  busy?: boolean
}>()

const emit = defineEmits<{
  /** 'open'。 */
  'open': []
  /** 'model change'。 */
  'model-change': [value: string]
}>()

const statusMeta = computed(() => SCHEDULING_MEMBER_STATUS_META[props.member.status])

const modelValue = computed({
  get: () => props.member.model || undefined,
  set: (value: string | undefined) => {
    if (value && value !== props.member.model) {
      emit('model-change', value)
    }
  }
})
</script>

<template>
  <article
    class="scheduling-member"
    :data-member-id="member.id"
    :class="{
      'scheduling-member--leader': member.kind === 'leader',
      'scheduling-member--paused': member.status === 'paused'
    }"
    role="button"
    tabindex="0"
    :aria-label="`进入${member.name}页面`"
    @click="emit('open')"
    @keydown.enter="emit('open')"
    @keydown.space.prevent="emit('open')"
  >
    <header class="scheduling-member__header">
      <span class="scheduling-member__icon">
        <UIcon
          :name="member.icon"
          class="scheduling-member__icon-svg"
        />
      </span>
      <div class="scheduling-member__identity">
        <div class="scheduling-member__name-row">
          <h3 class="scheduling-member__name">
            {{ member.name }}
          </h3>
        </div>
        <p class="scheduling-member__description">
          {{ member.description }}
        </p>
      </div>
      <UBadge
        :color="statusMeta.color"
        variant="subtle"
        size="xs"
        class="scheduling-member__status"
      >
        {{ statusMeta.label }}
      </UBadge>
    </header>

    <div
      v-if="member.currentTask"
      class="scheduling-member__task"
    >
      <div class="scheduling-member__task-line">
        <UIcon
          name="i-lucide-activity"
          class="scheduling-member__task-icon"
        />
        <span>{{ member.currentTask }}</span>
      </div>
      <div
        v-if="member.progress !== null"
        class="scheduling-member__progress"
      >
        <span
          class="scheduling-member__progress-fill"
          :style="{ width: `${member.progress}%` }"
        />
      </div>
    </div>

    <div
      class="scheduling-member__model"
      @click.stop
    >
      <span class="scheduling-member__model-label">模型</span>
      <USelect
        v-model="modelValue"
        :items="modelOptions"
        :disabled="busy || !modelOptions.length"
        size="sm"
        class="scheduling-member__model-select"
      />
    </div>
  </article>
</template>

<style scoped>
.scheduling-member {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding: 0.875rem;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}

.scheduling-member:hover,
.scheduling-member:focus-visible {
  border-color: var(--ui-border-accented);
  box-shadow: 0 6px 20px rgb(0 0 0 / 8%);
  outline: none;
  transform: translateY(-1px);
}

.scheduling-member--leader {
  border-color: var(--ui-primary);
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--ui-primary) 8%, transparent), transparent 62%),
    var(--ui-bg-elevated);
}

.scheduling-member--paused {
  opacity: 0.72;
}

.scheduling-member__header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.625rem;
}

.scheduling-member__icon {
  display: grid;
  width: 2rem;
  height: 2rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.5rem;
  background-color: var(--ui-bg-muted);
  color: var(--ui-text-muted);
}

.scheduling-member--leader .scheduling-member__icon {
  border-color: var(--ui-primary);
  background-color: color-mix(in srgb, var(--ui-primary) 12%, transparent);
  color: var(--ui-primary);
}

.scheduling-member__icon-svg {
  width: 1rem;
  height: 1rem;
}

.scheduling-member__identity {
  min-width: 0;
}

.scheduling-member__name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.scheduling-member__name {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.scheduling-member__description {
  display: -webkit-box;
  margin: 0.25rem 0 0;
  overflow: hidden;
  font-size: 0.68rem;
  line-height: 1.45;
  color: var(--ui-text-dimmed);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.scheduling-member__status {
  flex: 0 0 auto;
}

.scheduling-member__task {
  display: flex;
  min-height: 2.25rem;
  flex-direction: column;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.45rem 0.55rem;
  border: 1px dashed var(--ui-border-muted);
  border-radius: 0.5rem;
  background-color: var(--ui-bg-muted);
}

.scheduling-member__task-line {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  overflow: hidden;
  font-size: 0.72rem;
  color: var(--ui-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scheduling-member__task-icon {
  width: 0.75rem;
  height: 0.75rem;
  flex: 0 0 auto;
}

.scheduling-member__progress {
  height: 0.25rem;
  overflow: hidden;
  border-radius: 999px;
  background-color: var(--ui-border-muted);
}

.scheduling-member__progress-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background-color: var(--ui-primary);
  transition: width 0.25s ease;
}

.scheduling-member__model {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem;
}

.scheduling-member__goal {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem;
}

.scheduling-member__model-label {
  font-size: 0.68rem;
  color: var(--ui-text-dimmed);
}

.scheduling-member__model-select {
  width: 100%;
  min-width: 0;
}
</style>
