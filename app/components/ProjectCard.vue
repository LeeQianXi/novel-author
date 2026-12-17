<!-- 展示小说项目。 -->
<script setup lang="ts">
import type { Project } from '~/types/studio'
import { COVER_CLASS, PROJECT_GENRE_LABELS, PROJECT_STATUS_META, formatWordCount } from '~/utils/studio'

const props = defineProps<{ project: Project }>()

const progress = computed(() => Math.min(100, Math.round(props.project.wordCount / props.project.targetWords * 100)))
</script>

<template>
  <NuxtLink
    :to="`/projects/${project.id}`"
    class="project-card"
    :class="COVER_CLASS[project.cover]"
  >
    <span
      class="project-card__spine"
      aria-hidden="true"
    />

    <div class="project-card__face">
      <div class="project-card__top">
        <span class="project-card__genre">{{ PROJECT_GENRE_LABELS[project.genre] }}</span>
        <span class="project-card__status">
          {{ PROJECT_STATUS_META[project.status].label }}
        </span>
      </div>

      <div class="project-card__heading">
        <h2 class="project-card__title">
          {{ project.title }}
        </h2>
        <p class="project-card__premise">
          {{ project.premise }}
        </p>
      </div>

      <div class="project-card__foot">
        <div class="project-card__progress-meta">
          <span>{{ formatWordCount(project.wordCount) }} / {{ formatWordCount(project.targetWords) }}</span>
          <span>{{ progress }}%</span>
        </div>
        <UProgress
          :model-value="progress"
          size="xs"
          class="project-card__progress"
        />
        <div class="project-card__meta">
          <span class="project-card__stat">
            <UIcon
              name="i-lucide-file-text"
              class="project-card__stat-icon"
            />
            {{ project.chapterCount }} 章
          </span>
          <span class="project-card__stat">
            <UIcon
              name="i-lucide-clock"
              class="project-card__stat-icon"
            />
            {{ project.updatedAt }}
          </span>
          <UIcon
            name="i-lucide-arrow-right"
            class="project-card__arrow"
          />
        </div>
      </div>
    </div>
  </NuxtLink>
</template>

<style scoped>
.project-card {
  position: relative;
  display: block;
  width: 100%;
  max-width: 19rem;
  aspect-ratio: 3 / 4;
  justify-self: center;
  overflow: hidden;
  border-radius: 0.25rem 0.7rem 0.7rem 0.25rem;
  color: inherit;
  text-decoration: none;
  box-shadow:
    1px 1px 0 0 var(--book-page),
    2px 2px 0 0 color-mix(in oklab, var(--book-page) 82%, black),
    0 18px 32px -14px var(--book-shadow);
  isolation: isolate;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.project-card::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background:
    linear-gradient(118deg, rgb(255 255 255 / 18%), transparent 38%),
    linear-gradient(0deg, rgb(0 0 0 / 10%), transparent 45%);
  pointer-events: none;
}

.project-card:hover {
  transform: translateY(-3px);
  box-shadow:
    1px 1px 0 0 var(--book-page),
    2px 2px 0 0 color-mix(in oklab, var(--book-page) 82%, black),
    0 24px 38px -16px var(--book-shadow);
}

.project-card:focus-visible {
  outline: 2px solid color-mix(in oklab, var(--ui-primary) 70%, transparent);
  outline-offset: 4px;
}

.project-card__spine {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 2;
  width: 0.9rem;
  background: linear-gradient(
    90deg,
    rgb(0 0 0 / 26%),
    rgb(255 255 255 / 18%) 46%,
    rgb(0 0 0 / 10%) 72%,
    transparent
  );
  box-shadow: inset -1px 0 1px rgb(255 255 255 / 18%);
}

.project-card__face {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1rem;
  height: 100%;
  padding: 1rem 1rem 1rem calc(0.9rem + 0.75rem);
}

.project-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.4rem;
}

.project-card__genre {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.65rem;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: color-mix(in oklab, var(--ui-text) 80%, transparent);
}

.project-card__status {
  flex-shrink: 0;
  padding: 0.12rem 0.4rem;
  border: 1px solid color-mix(in oklab, var(--ui-text-highlighted) 18%, transparent);
  border-radius: 999px;
  background-color: color-mix(in oklab, var(--ui-bg) 34%, transparent);
  font-size: 0.6rem;
  line-height: 1.35;
  color: var(--ui-text-highlighted);
  white-space: nowrap;
}

.project-card__heading {
  min-height: 0;
}

.project-card__title {
  display: -webkit-box;
  overflow: hidden;
  font-family: var(--font-serif);
  font-size: 1.4rem;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.02em;
  color: var(--ui-text-highlighted);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.project-card__premise {
  display: -webkit-box;
  margin-top: 0.5rem;
  overflow: hidden;
  font-size: 0.8rem;
  line-height: 1.75;
  color: color-mix(in oklab, var(--ui-text) 82%, transparent);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.project-card__foot {
  display: grid;
  gap: 0.35rem;
}

.project-card__progress-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.7rem;
  color: color-mix(in oklab, var(--ui-text) 80%, transparent);
  font-variant-numeric: tabular-nums;
}

.project-card__progress {
  --ui-primary: var(--ui-text-highlighted);
}

.project-card__meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.4rem;
  padding-top: 0.65rem;
  border-top: 1px solid color-mix(in oklab, var(--ui-text-highlighted) 20%, transparent);
  font-size: 0.7rem;
  color: color-mix(in oklab, var(--ui-text) 80%, transparent);
}

.project-card__stat {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  white-space: nowrap;
}

.project-card__stat-icon {
  width: 0.875rem;
  height: 0.875rem;
}

.project-card__arrow {
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
  margin-left: auto;
  color: var(--ui-text-highlighted);
  transition:
    color 0.16s ease,
    transform 0.16s ease;
}

.project-card:hover .project-card__arrow {
  transform: translateX(2px);
}
</style>
