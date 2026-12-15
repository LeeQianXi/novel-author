<script setup lang="ts">
import type { NodeVariant } from '~/types/studio'

interface TravelRow {
  from: string
  to: string
  mode: string
  duration: string
  note?: string
}

const route = useRoute()
const toast = useToast()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))

useHead({ title: () => project.value ? `${project.value.title} · 地图` : '地图' })

const locationNodes = computed(() => store.nodesOf(projectId.value).filter(node =>
  node.variant === '地点' || node.variant === '区域' || node.variant === '路线'
))

const mapNodes = computed(() => store.nodesOf(projectId.value)
  .filter(node => node.mapPosition)
  .map(node => ({
    node,
    x: node.mapPosition!.x,
    y: node.mapPosition!.y
  })))

const queryNodeId = typeof route.query.node === 'string' ? route.query.node : null
const selectedId = ref<string | null>(
  queryNodeId && locationNodes.value.some(node => node.id === queryNodeId)
    ? queryNodeId
    : mapNodes.value[0]?.node.id ?? locationNodes.value[0]?.id ?? null
)

const selected = computed(() => {
  const node = selectedId.value ? store.nodeById(selectedId.value) : null
  return node && node.projectId === projectId.value ? node : null
})

const detailOpen = ref(false)
const showRoute = ref(true)
const showLabels = ref(true)

const routePath = computed(() => {
  const points = [...mapNodes.value].sort((a, b) => a.x - b.x)
  if (points.length < 2) {
    return ''
  }
  const coords = points.map(item => ({ x: item.x * 8, y: item.y * 6 }))
  const first = coords[0]!
  let path = `M ${first.x} ${first.y}`
  for (let index = 1; index < coords.length; index++) {
    const previous = coords[index - 1]!
    const current = coords[index]!
    const controlX = (previous.x + current.x) / 2
    path += ` C ${controlX} ${previous.y}, ${controlX} ${current.y}, ${current.x} ${current.y}`
  }
  return path
})

const travelTimes: Record<string, TravelRow[]> = {
  wugang: [
    { from: '北栈桥', to: '旧码头', mode: '步行', duration: '18 分钟', note: '夜间道路封闭，需绕行上城' },
    { from: '北栈桥', to: '残灯灯塔', mode: '渡船', duration: '25 分钟', note: '仅在雾夜有船' },
    { from: '旧码头', to: '潮下城', mode: '旧航线', duration: '未知', note: '需雾夜且潮位超过七尺' }
  ],
  shanhai: [
    { from: '无妄山', to: '山神庙', mode: '步行', duration: '2 小时', note: '山路狭窄，雨天不可通行' }
  ],
  qiri: []
}

const travelRows = computed(() => travelTimes[projectId.value] ?? [])

const markerIcons: Partial<Record<NodeVariant, string>> = {
  地点: 'i-lucide-map-pin',
  区域: 'i-lucide-map',
  路线: 'i-lucide-route'
}

function selectNode(id: string) {
  selectedId.value = id
}

function placeholder(title: string, description: string) {
  toast.add({ title, description, color: 'info' })
}
</script>

<template>
  <div
    v-if="project"
    class="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8"
  >
    <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.18em] text-dimmed">
          ATLAS
        </p>
        <h1 class="mt-2 font-serif text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
          地图
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
          地点、区域与路线都是统一对象；几何数据存在对象属性中，地图图片与图层只是视图配置，不是正典状态。
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap gap-2">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-users"
          label="设定与人物"
          :to="`/projects/${project.id}/world`"
        />
        <UButton
          icon="i-lucide-image-plus"
          label="上传底图"
          @click="placeholder('上传底图尚未接入', '页面骨架阶段：后续将支持上传地图图片并叠加 GeoJSON 图层。')"
        />
      </div>
    </div>

    <div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section>
        <div class="relative aspect-[4/3] overflow-hidden rounded-2xl border border-default bg-elevated/20 sm:aspect-[16/10]">
          <svg
            class="absolute inset-0 size-full"
            viewBox="0 0 800 600"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="map-grid-pattern"
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="var(--ui-border-muted)"
                  stroke-width="0.5"
                />
              </pattern>
            </defs>
            <rect
              width="800"
              height="600"
              fill="url(#map-grid-pattern)"
            />
            <path
              d="M 0 120 C 120 60 210 150 320 110 S 520 10 640 80 S 780 160 800 120 L 800 600 L 0 600 Z"
              fill="var(--ui-bg-elevated)"
              stroke="var(--ui-border-muted)"
              stroke-width="1"
            />
            <path
              d="M 520 0 C 560 120 700 140 800 220 L 800 600 L 440 600 C 520 450 470 260 520 0 Z"
              fill="var(--ui-primary)"
              fill-opacity="0.08"
            />
            <path
              d="M 0 420 C 140 380 260 470 410 430 S 650 500 800 450 L 800 600 L 0 600 Z"
              fill="var(--ui-primary)"
              fill-opacity="0.05"
            />
            <path
              v-if="showRoute && routePath"
              :d="routePath"
              fill="none"
              stroke="var(--ui-primary)"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-dasharray="7 8"
              opacity="0.55"
            />
          </svg>

          <div class="absolute left-3 top-3 z-10">
            <div class="flex items-center gap-1.5 rounded-lg border border-default bg-default/85 px-2.5 py-1.5 text-[11px] shadow-sm backdrop-blur">
              <UIcon
                name="i-lucide-map"
                class="size-3.5 text-primary"
              />
              <span class="font-medium text-highlighted">{{ project.title }}</span>
              <span class="text-dimmed">· 演示底图</span>
            </div>
          </div>

          <div class="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-default bg-default/85 p-1 shadow-sm backdrop-blur">
            <UButton
              :color="showRoute ? 'primary' : 'neutral'"
              :variant="showRoute ? 'soft' : 'ghost'"
              size="xs"
              icon="i-lucide-route"
              label="航线"
              @click="showRoute = !showRoute"
            />
            <UButton
              :color="showLabels ? 'primary' : 'neutral'"
              :variant="showLabels ? 'soft' : 'ghost'"
              size="xs"
              icon="i-lucide-tags"
              label="地名"
              @click="showLabels = !showLabels"
            />
          </div>

          <button
            v-for="item in mapNodes"
            :key="item.node.id"
            type="button"
            class="group absolute z-[5] -translate-x-1/2 -translate-y-1/2"
            :style="{ left: `${item.x}%`, top: `${item.y}%` }"
            :aria-label="item.node.name"
            @click="selectNode(item.node.id)"
          >
            <span class="flex flex-col items-center gap-1">
              <span
                class="grid size-7 place-items-center rounded-full border-2 shadow-sm transition"
                :class="selectedId === item.node.id
                  ? 'scale-110 border-primary bg-primary text-inverted'
                  : 'border-default bg-default text-primary group-hover:scale-110'"
              >
                <UIcon
                  :name="markerIcons[item.node.variant] ?? 'i-lucide-map-pin'"
                  class="size-3.5"
                />
              </span>
              <span
                v-if="showLabels"
                class="whitespace-nowrap rounded bg-default/90 px-1.5 py-0.5 text-[11px] font-medium text-highlighted shadow-sm backdrop-blur"
              >
                {{ item.node.name }}
              </span>
            </span>
          </button>

          <div class="absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-lg border border-default bg-default/85 px-2.5 py-1.5 text-[11px] text-dimmed backdrop-blur">
            <UIcon
              name="i-lucide-compass"
              class="size-3.5"
            />
            北
            <span class="mx-1 h-3 w-px bg-default" />
            1 格 ≈ 0.5 公里
          </div>

          <div class="absolute bottom-3 right-3 z-10 hidden rounded-lg border border-default bg-default/85 px-2.5 py-1.5 text-[11px] text-dimmed backdrop-blur sm:block">
            Leaflet · GeoJSON 图层将在后续接入
          </div>

          <div
            v-if="!mapNodes.length"
            class="absolute inset-0 z-[6] grid place-items-center px-6 text-center"
          >
            <div>
              <div class="mx-auto grid size-12 place-items-center rounded-full bg-elevated text-dimmed">
                <UIcon
                  name="i-lucide-map-pin-off"
                  class="size-6"
                />
              </div>
              <p class="mt-3 text-sm font-medium text-highlighted">
                还没有带坐标的地点
              </p>
              <p class="mt-1 text-xs text-muted">
                上传底图或为地点对象添加几何信息后，会显示在这里。
              </p>
            </div>
          </div>
        </div>

        <p class="mt-3 text-[11px] leading-5 text-dimmed">
          当前为示意图：点击标记或左侧列表可查看对象详情；切换「航线」「地名」只影响视图，不改动正典。
        </p>
      </section>

      <aside class="space-y-6">
        <section class="overflow-hidden rounded-2xl border border-default">
          <div class="flex items-center justify-between border-b border-default px-4 py-3">
            <h2 class="text-sm font-semibold text-highlighted">
              地点与航线
            </h2>
            <UButton
              icon="i-lucide-plus"
              color="neutral"
              variant="ghost"
              size="xs"
              aria-label="新建地点"
              @click="placeholder('新建地点尚未接入', '页面骨架阶段：后续将支持新增地点并绘制范围与路线。')"
            />
          </div>

          <ul class="max-h-64 divide-y divide-default overflow-y-auto">
            <li
              v-for="node in locationNodes"
              :key="node.id"
            >
              <button
                type="button"
                class="flex w-full items-center gap-2 px-4 py-2.5 text-left transition"
                :class="selectedId === node.id ? 'bg-primary/10' : 'hover:bg-elevated'"
                @click="selectNode(node.id)"
              >
                <UIcon
                  :name="markerIcons[node.variant] ?? 'i-lucide-map-pin'"
                  class="size-4 shrink-0"
                  :class="selectedId === node.id ? 'text-primary' : 'text-dimmed'"
                />
                <span
                  class="min-w-0 flex-1 truncate text-sm"
                  :class="selectedId === node.id ? 'font-medium text-primary' : 'text-default'"
                >
                  {{ node.name }}
                </span>
                <UBadge
                  v-if="node.status === '提议'"
                  color="warning"
                  variant="subtle"
                  size="xs"
                >
                  提议
                </UBadge>
                <UIcon
                  v-if="!node.mapPosition"
                  name="i-lucide-map-pin-off"
                  class="size-3.5 shrink-0 text-dimmed"
                />
              </button>
            </li>
            <li
              v-if="!locationNodes.length"
              class="px-4 py-6 text-center text-sm text-dimmed"
            >
              还没有地点对象。
            </li>
          </ul>
        </section>

        <section class="rounded-2xl border border-default p-4">
          <div v-if="selected">
            <div class="flex items-center gap-2.5">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <UIcon
                  :name="markerIcons[selected.variant] ?? 'i-lucide-map-pin'"
                  class="size-4.5"
                />
              </span>
              <div class="min-w-0">
                <p class="truncate font-serif text-base font-semibold text-highlighted">
                  {{ selected.name }}
                </p>
                <p class="text-[11px] text-dimmed">
                  {{ selected.variant }} · v{{ selected.version }} · {{ selected.status }}
                </p>
              </div>
            </div>

            <p class="mt-3 text-sm leading-6 text-muted">
              {{ selected.summary }}
            </p>

            <dl
              v-if="selected.stateFields?.length"
              class="mt-3 space-y-1.5 border-t border-default pt-3"
            >
              <div
                v-for="field in selected.stateFields"
                :key="field.label"
                class="flex items-start gap-2 text-xs"
              >
                <dt class="w-16 shrink-0 text-dimmed">
                  {{ field.label }}
                </dt>
                <dd class="text-default">
                  {{ field.value }}
                </dd>
              </div>
            </dl>

            <UButton
              class="mt-4"
              block
              color="neutral"
              variant="outline"
              icon="i-lucide-maximize-2"
              label="查看完整对象"
              @click="detailOpen = true"
            />
          </div>
          <p
            v-else
            class="py-8 text-center text-sm text-dimmed"
          >
            从地图或列表中选择一个地点。
          </p>
        </section>

        <section class="rounded-2xl border border-default p-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold text-highlighted">
              旅行耗时
            </h2>
            <UBadge
              color="neutral"
              variant="subtle"
              size="xs"
            >
              演示
            </UBadge>
          </div>
          <p class="mt-1 text-xs leading-5 text-dimmed">
            用于检查人物移动是否合理，后续由路线几何与耗时模型驱动。
          </p>

          <ul
            v-if="travelRows.length"
            class="mt-3 space-y-2"
          >
            <li
              v-for="row in travelRows"
              :key="`${row.from}-${row.to}-${row.mode}`"
              class="rounded-lg bg-elevated/50 px-3 py-2 text-xs"
            >
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-medium text-default">{{ row.from }}</span>
                <UIcon
                  name="i-lucide-arrow-right"
                  class="size-3 text-dimmed"
                />
                <span class="font-medium text-default">{{ row.to }}</span>
                <span class="ml-auto text-dimmed">{{ row.mode }} · {{ row.duration }}</span>
              </div>
              <p
                v-if="row.note"
                class="mt-1 text-[11px] text-dimmed"
              >
                {{ row.note }}
              </p>
            </li>
          </ul>
          <p
            v-else
            class="mt-3 text-xs text-dimmed"
          >
            尚未配置路线与旅行耗时。
          </p>
        </section>
      </aside>
    </div>

    <USlideover
      v-model:open="detailOpen"
      :title="selected?.name ?? '对象详情'"
      :description="selected?.summary"
    >
      <template #body>
        <CanonNodeDetail
          v-if="selected"
          :node="selected"
        />
      </template>
    </USlideover>
  </div>
</template>
