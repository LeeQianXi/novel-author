<script setup lang="ts">
import type { Provider, SemanticColor } from '~/types/studio'

useHead({ title: '模型与角色' })

const store = useStudioStore()
const toast = useToast()

const selectedProjectId = ref(store.projects[0]?.id ?? '')
const projectItems = computed(() => store.projects.map(project => ({
  label: project.title,
  value: project.id
})))
const modelItems = computed(() => store.models.map(model => ({
  label: model.name,
  value: model.id
})))
const bindings = computed(() => store.bindingsOf(selectedProjectId.value))
const selectedProject = computed(() => store.getProject(selectedProjectId.value))

const providerIcon: Record<string, string> = {
  openai: 'i-lucide-cloud',
  anthropic: 'i-lucide-sparkles',
  ollama: 'i-lucide-server',
  openrouter: 'i-lucide-network'
}

const providerStatusColor: Record<Provider['status'], SemanticColor> = {
  已连接: 'success',
  已配置: 'info',
  未配置: 'neutral'
}

function placeholder(title: string, description: string) {
  toast.add({ title, description, color: 'info' })
}
</script>

<template>
  <div class="min-h-dvh bg-default">
    <header class="sticky top-0 z-40 border-b border-default bg-default/85 backdrop-blur">
      <div class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <AppBrand />

        <nav class="hidden items-center gap-1 sm:flex">
          <UButton
            to="/"
            color="neutral"
            variant="ghost"
            size="sm"
            label="工作台"
            class="text-muted"
          />
          <UButton
            to="/models"
            color="neutral"
            variant="ghost"
            size="sm"
            label="模型与角色"
            class="text-highlighted"
          />
        </nav>

        <div class="ml-auto flex items-center gap-2">
          <UBadge
            color="neutral"
            variant="subtle"
            size="sm"
            class="hidden sm:inline-flex"
          >
            密钥仅在服务端
          </UBadge>
          <UColorModeButton
            color="neutral"
            variant="ghost"
          />
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-[11px] tracking-[0.18em] text-dimmed">
            MODEL REGISTRY
          </p>
          <h1 class="mt-2 font-serif text-3xl font-semibold tracking-tight text-highlighted sm:text-4xl">
            模型与角色
          </h1>
          <p class="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
            Provider 与模型目录由服务端抓取并缓存；角色绑定按项目配置主备模型与权限边界。
          </p>
        </div>

        <div class="flex shrink-0 flex-wrap gap-2">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-arrow-left"
            label="返回工作台"
            to="/"
          />
          <UButton
            icon="i-lucide-plus"
            label="添加 Provider"
            @click="placeholder('添加 Provider 尚未接入', '页面骨架阶段：后续将支持手动指定 baseUrl、密钥与自定义请求头。')"
          />
        </div>
      </div>

      <UAlert
        class="mt-6"
        color="info"
        variant="subtle"
        icon="i-lucide-shield-check"
        title="密钥只在服务端"
        description="浏览器只接收模型目录、能力信息与角色绑定；原始模型列表 JSON 会保留在服务端以便追踪字段变化。"
      />

      <section class="mt-8">
        <div class="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              Providers
            </h2>
            <p class="mt-1 text-xs text-muted">
              OpenAI 兼容、Ollama、Anthropic 与 OpenRouter；未知字段保持为空，不猜测。
            </p>
          </div>
          <span class="text-xs text-dimmed">{{ store.providers.length }} 个来源</span>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <article
            v-for="provider in store.providers"
            :key="provider.id"
            class="rounded-2xl border border-default p-4"
          >
            <div class="flex items-start gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-elevated text-muted">
                <UIcon
                  :name="providerIcon[provider.id] ?? 'i-lucide-cloud'"
                  class="size-5"
                />
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <h3 class="truncate text-sm font-semibold text-highlighted">
                    {{ provider.name }}
                  </h3>
                  <UBadge
                    :color="providerStatusColor[provider.status]"
                    variant="subtle"
                    size="xs"
                  >
                    {{ provider.status }}
                  </UBadge>
                </div>
                <code class="mt-1 block truncate text-[11px] text-dimmed">{{ provider.baseUrl }}</code>
              </div>
            </div>

            <dl class="mt-4 grid grid-cols-3 gap-2 text-xs">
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

            <div class="mt-4 flex gap-2">
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                icon="i-lucide-refresh-cw"
                label="同步模型"
                class="flex-1"
                @click="placeholder('同步模型尚未接入', '页面骨架阶段：后续将由 Nuxt 服务端抓取 Provider 模型列表并缓存。')"
              />
              <UButton
                size="sm"
                color="neutral"
                variant="ghost"
                icon="i-lucide-activity"
                label="测试"
                @click="placeholder('连接测试尚未接入', '页面骨架阶段：后续将提供轻量能力探测与连接测试。')"
              />
            </div>
          </article>
        </div>
      </section>

      <section class="mt-8">
        <div class="mb-3">
          <h2 class="font-serif text-lg font-semibold text-highlighted">
            模型目录
          </h2>
          <p class="mt-1 text-xs text-muted">
            目录只解决「有哪些」；模型是否适合写小说，要靠项目内实测、评分与标签积累。
          </p>
        </div>

        <div class="overflow-x-auto rounded-2xl border border-default">
          <table class="w-full min-w-[760px] text-left text-sm">
            <thead class="border-b border-default bg-elevated/40 text-xs text-dimmed">
              <tr>
                <th class="px-4 py-3 font-medium">
                  模型
                </th>
                <th class="px-4 py-3 font-medium">
                  Provider
                </th>
                <th class="px-4 py-3 font-medium">
                  上下文窗口
                </th>
                <th class="px-4 py-3 font-medium">
                  最大输出
                </th>
                <th class="px-4 py-3 font-medium">
                  能力
                </th>
                <th class="px-4 py-3 font-medium">
                  价格 / 来源
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr
                v-for="model in store.models"
                :key="model.id"
                class="transition hover:bg-elevated/40"
              >
                <td class="px-4 py-3">
                  <p class="font-medium text-highlighted">
                    {{ model.name }}
                  </p>
                  <code class="text-[11px] text-dimmed">{{ model.id }}</code>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                  {{ model.provider }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                  {{ model.contextWindow }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                  {{ model.maxOutput }}
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-1">
                    <UBadge
                      v-for="cap in model.caps"
                      :key="cap"
                      color="neutral"
                      variant="subtle"
                      size="xs"
                    >
                      {{ cap }}
                    </UBadge>
                  </div>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                  {{ model.price }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="mt-8">
        <div class="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              角色绑定
            </h2>
            <p class="mt-1 text-xs text-muted">
              Agent 是配置：指令、模型绑定、检索范围、工具权限与输出 Schema；绑定属于具体项目。
            </p>
          </div>
          <UFormField
            label="项目"
            class="w-full sm:w-48"
          >
            <USelect
              v-model="selectedProjectId"
              :items="projectItems"
              class="w-full"
            />
          </UFormField>
        </div>

        <div
          v-if="bindings.length"
          class="grid gap-4 md:grid-cols-2"
        >
          <article
            v-for="binding in bindings"
            :key="binding.id"
            class="rounded-2xl border border-default p-4"
          >
            <div class="flex items-center gap-2">
              <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <UIcon
                  name="i-lucide-bot"
                  class="size-4"
                />
              </span>
              <h3 class="text-sm font-semibold text-highlighted">
                {{ binding.role }}
              </h3>
              <UBadge
                color="neutral"
                variant="subtle"
                size="xs"
                class="ml-auto"
              >
                {{ binding.permission }}
              </UBadge>
            </div>

            <p class="mt-2 text-xs leading-5 text-muted">
              {{ binding.output }}
            </p>

            <div class="mt-4 grid grid-cols-2 gap-3">
              <UFormField label="主模型">
                <USelect
                  v-model="binding.primary"
                  :items="modelItems"
                  class="w-full"
                />
              </UFormField>
              <UFormField label="备用模型">
                <USelect
                  v-model="binding.backup"
                  :items="modelItems"
                  class="w-full"
                />
              </UFormField>
            </div>
          </article>
        </div>

        <div
          v-else
          class="rounded-2xl border border-dashed border-default px-6 py-12 text-center text-sm text-dimmed"
        >
          <template v-if="selectedProject">
            「{{ selectedProject.title }}」还没有角色绑定。
          </template>
          <template v-else>
            还没有项目，先在
            <NuxtLink
              to="/"
              class="text-primary hover:underline"
            >工作台</NuxtLink>
            新建一部作品。
          </template>
        </div>

        <p class="mt-4 text-[11px] leading-5 text-dimmed">
          演示模式：绑定修改仅保留在当前页面会话中。嵌入模型单独管理，不受角色绑定影响。
        </p>
      </section>
    </main>
  </div>
</template>
