# 页面路由、布局与导航调整方案

状态：已实施（2026-12-22，作品侧栏以调整后的 `ProjectNav.vue` 写法为准；lint 通过、typecheck 仅保留既有基线错误，未执行 build 与浏览器验证）
更新日期：2026-12-22
依据：基于当前 `master` 未提交改动与多轮确认结果整理

## 结论

- 全局与作品使用两套**独立语义**的侧栏布局，虽然外观都是侧栏，但职责、导航数据与持久化状态完全分开。
- 取消顶部导航栏 `AppHeader`，全局入口与颜色模式收进侧栏。
- 作品前缀由 `/projects/:id` 统一改为 `/novels/:id`，与后端 `/api/novels` 资源命名一致。
- 节点内容从动态根路由迁到 `/novels/:id/nodes/:type`，避免与静态子路由同级冲突。
- 语义检索收归作品上下文，路由为 `/novels/:id/search`，不再保留全局检索页。
- 旧路由不做兼容：不保留 `/projects/:id/*`、`/projects/:id/:nodeType`、`/search`、`/models` 的重定向，直接删除旧路由文件并更新所有引用。
- 工作台设置保持 `/setting/*`，设置子项进入全局侧栏；作品设置保持 `/novels/:id/settings`，命名统一为「作品设置」。
- 导航实现全部基于 Nuxt UI 组件的高级能力，不自建侧栏折叠、分组手风琴、设置页 tabs 或颜色模式控件。
- 路由与布局由 Nuxt 文件路由、嵌套路由父页面、`definePageMeta` 与两套 `app/layouts` 承载，不引入自定义布局判断或旧路由重定向。

## 已确认的信息架构

| 范围 | 侧栏内容 |
| --- | --- |
| 全局布局 | `AppBrand`；「工作台」；「任务与审批」；「工作台设置」及其子项（通用 / Provider / 向量化 / 模型池）；底部颜色模式 |
| 作品布局 | `AppBrand`；`ProjectSwitcher`；概览 / 章节列表链接与设定 / 协作可折叠分组；底部「返回工作台」「工作台设置」与颜色模式 |

- 作品侧栏移除「模型与模型池」入口，作品页面不保留模型池快捷入口；模型相关配置统一从工作台设置进入。
- 作品侧栏顶层为「概览」「章节列表」直达链接，以及「设定」（默认展开）与「协作」两个可折叠分组；「设定」包含作品设置、层级管理、节点管理（子项为当前作品的动态节点类型）与校验规则，「协作」包含任务与审批、语义检索。
- 命名调整：「小说设置」→「作品设置」；「章节写作」→「章节列表」；节点根页侧栏名为「节点管理」，其子项为当前作品的各节点类型内容页，页面标题仍为「节点类型」。
- 卷管理收归章节目录页：页头「管理卷」打开 `USlideover` 承载 `NovelVolumesSection`；作品设置只保留作品元信息、封面与简介。
- 首页继续保持「工作台」总览定位：统计、我的作品、待处理与运行任务、新建作品弹窗。
- 工作台设置页不再保留页内横向 tabs，改由全局侧栏子项切换；「返回工作台」等重复入口随布局取消而移除。

## 目标路由表

### 全局路由（全局侧栏布局）

| 路径 | 页面文件 | 侧栏位置 | 页面说明 |
| --- | --- | --- | --- |
| `/` | `app/pages/index.vue` | 工作台 | 工作台总览、我的作品、待办与新建作品弹窗 |
| `/tasks` | `app/pages/tasks.vue` | 任务与审批 | 汇总全部作品的工单规划、任务执行、检查队列与用户审批四个分页 |
| `/setting` | `app/pages/setting.vue` + `app/pages/setting/index.vue` | 工作台设置 / 通用 | 工作台默认值；颜色模式改用 `UColorModeSelect` |
| `/setting/provider` | `app/pages/setting/provider.vue` | 工作台设置 / Provider | Provider 管理、模型目录与模型测试 |
| `/setting/embedding` | `app/pages/setting/embedding.vue` | 工作台设置 / 向量化 | 全局 Embedding 模型配置；页内不提供语义检索入口 |
| `/setting/model-pool` | `app/pages/setting/model-pool.vue` | 工作台设置 / 模型池 | 按 planner / worker / checker 配置模型与副本数 |

### 作品路由（作品侧栏布局）

| 路径 | 页面文件 | 侧栏位置 | 页面说明 |
| --- | --- | --- | --- |
| `/novels/:id` | `app/pages/novels/[id].vue` + `app/pages/novels/[id]/index.vue` | 概览（`exact: true`） | 作品概览、继续写作与待审批预览 |
| `/novels/:id/chapters` | `app/pages/novels/[id]/chapters/index.vue` | 章节列表 | 章节目录、章节新建/移动/删除与卷内排序、卷分布；页头「管理卷」打开 `USlideover` 管理卷增删改/排序/章节迁移 |
| `/novels/:id/chapters/:chapterId` | `app/pages/novels/[id]/chapters/[chapterId].vue` | 章节列表（子页面） | 章节写作、关联、校验与上下文召回 |
| `/novels/:id/validation-rules` | `app/pages/novels/[id]/validation-rules.vue` | 设定 / 校验规则 | 校验规则配置 |
| `/novels/:id/levels` | `app/pages/novels/[id]/levels.vue` | 设定 / 层级管理 | 层级 CRUD、节点迁移与级联删除 |
| `/novels/:id/nodes` | `app/pages/novels/[id]/nodes/index.vue` | 设定 / 节点管理（`exact: true`） | 节点类型定义（字段、排序、删除约束）与节点分布总览 |
| `/novels/:id/nodes/:type` | `app/pages/novels/[id]/nodes/[type].vue` | 设定 / 节点管理 / 各类型名称 | 指定类型的节点内容管理；参数名改为 `route.params.type` |
| `/novels/:id/settings` | `app/pages/novels/[id]/settings.vue` | 设定 / 作品设置 | 作品基本信息、状态、目标字数、封面与简介 |
| `/novels/:id/tasks` | `app/pages/novels/[id]/tasks.vue` | 协作 / 任务与审批（待审批徽标） | 当前作品的工单规划、任务执行、检查队列与用户审批四个分页；保留 `?tab=`（`goals` / `tasks` / `checker` / `approvals`，兼容 `board` 与 `calls`）；不含模型配置入口 |
| `/novels/:id/search` | `app/pages/novels/[id]/search.vue` | 协作 / 语义检索 | 固定当前作品的语义检索与索引重建 |

### 页面文件结构

```text
app/pages/
├── index.vue
├── tasks.vue                        # 全部作品的任务与审批（默认布局）
├── setting.vue                      # 嵌套路由外壳：#body 中渲染 <NuxtPage />
├── setting/
│   ├── index.vue
│   ├── provider.vue
│   ├── embedding.vue
│   └── model-pool.vue
└── novels/
    ├── [id].vue                     # 嵌套路由父页面：definePageMeta({ layout: 'project' }) + <NuxtPage />
    └── [id]/
        ├── index.vue
        ├── chapters/
        │   ├── index.vue
        │   └── [chapterId].vue
        ├── nodes/
        │   ├── index.vue
        │   └── [type].vue
        ├── levels.vue
        ├── settings.vue
        ├── tasks.vue
        ├── validation-rules.vue
        └── search.vue
```

说明：`novels/[id].vue` 是作品域的嵌套路由父页面，其子页面由 `novels/[id]/` 目录生成；`nodes/` 目录不需要 `nodes.vue`，`nodes/index.vue` 与 `nodes/[type].vue` 都直接作为 `[id]` 的子路由。

### 移除与迁移

- 删除 `app/pages/projects/` 整个目录（含 `[id].vue`、`[nodeType].vue` 与全部子页面）。
- 将 `app/pages/projects/[id].vue` 的职责迁至 `app/pages/novels/[id].vue`：保留 `definePageMeta({ layout: 'project' })` 与 `<NuxtPage />`，作为作品域嵌套路由父页面。
- 删除 `app/pages/search.vue`，迁移为 `app/pages/novels/[id]/search.vue`。
- 删除 `app/pages/models.vue` 兼容跳转页；所有入口直接指向 `/setting/model-pool`。
- 不生成旧路由重定向中间件、`routeRules` 重定向或兼容页。
- 节点页参数由 `route.params.nodeType` 改为 `route.params.type`；节点类型根页迁至 `app/pages/novels/[id]/nodes/index.vue`，具体类型页迁至 `app/pages/novels/[id]/nodes/[type].vue`。
- 语义检索页直接读取 `route.params.id`，移除作品下拉选择与 `route.query.project` 逻辑。
- 卷管理从作品设置迁入章节目录：新增 `NovelVolumesSlideover`（`USlideover` + `NovelVolumesSection`），由 `chapters/index.vue` 页头「管理卷」按钮打开；`settings.vue` 移除 `NovelVolumesSection` 与不再需要的章节统计查询（`useNovelChapterStatsQuery`）。
- `app/pages/novels/[id]/tasks.vue` 移除页头「模型与模型池」按钮。

### 需要同步更新的内部引用

- 页面跳转：
  - `app/pages/index.vue`：新建作品后跳转 `/novels/${project.id}`；待审批链接 `/novels/${item.projectId}/tasks?tab=approvals`。
  - `app/pages/novels/[id]/index.vue`：章节、节点、节点类型与任务链接全部改为 `/novels/...`；节点类型链接改为 `/novels/${project.id}/nodes/${type.type}`。
  - `app/pages/novels/[id]/chapters/index.vue`、`chapters/[chapterId].vue`：章节跳转改为 `/novels/...`；章节目录页页头增加「管理卷」入口并接入 `NovelVolumesSlideover`。
  - `app/pages/novels/[id]/settings.vue`：移除 `NovelVolumesSection` 引用与卷章节统计查询，页头标题与导航统一为「作品设置」。
  - `app/pages/novels/[id]/tasks.vue`：移除页头「模型与模型池」按钮，保留「提交工单」。
  - `app/pages/setting/embedding.vue`：移除「打开语义检索」按钮与 `/search` 链接，文案改为提示进入作品后使用语义检索。
- 组件链接：
  - `app/components/ProjectCard.vue`、`ProjectSwitcher.vue`：作品链接改为 `/novels/${id}`。
  - `app/components/ChapterVolumeSection.vue`、`ChapterRelationsPanel.vue`：章节与校验规则链接改为 `/novels/${projectId}/...`。
  - `app/components/ChapterRecallPanel.vue`：语义检索链接改为 `/novels/${projectId}/search`，向量化配置链接仍为 `/setting/embedding`。
  - `app/components/NodeTypeCard.vue`：节点类型链接改为 `/novels/${type.projectId}/nodes/${type.type}`。
- 服务端生成的前端地址：
  - `server/utils/embeddingService.ts` 中章节来源地址改为 `/novels/${projectId}/chapters/${sourceId}`，节点来源地址改为 `/novels/${projectId}/nodes/${nodeType.type}`，节点根地址改为 `/novels/${projectId}/nodes`。
- 重新搜索确认无残留：`/projects/`、`/search`、`/models`（仅保留第三方 API 的 `/models` 接口地址与 `/api/...` 路径）。

## 路由存在意义评估（2026-12-22）

评估维度：资源归属（工作台共享 / 单部小说）、操作所需上下文、用户意图与使用频率、是否与其它路由语义重叠。

### 总体结论

- **全局 5 个路由全部成立**。`/` 是唯一的跨作品聚合入口；`/setting` 承担工作台偏好，`/setting/provider`、`/setting/embedding`、`/setting/model-pool` 承担全作品共享的 AI 基础设施。它们不依赖任何作品上下文，也不能下沉到作品内。
- **作品 10 个路由全部属于单部小说**。章节链路（概览 → 章节目录 → 章节写作）、作品设定（层级、节点类型、节点内容、作品设置）、质量约束（校验规则）、协作（任务与审批）、检索（语义检索）都以当前作品的数据为边界。
- **以下独立路由不成立，不新增**：
  - 全局任务中心 `/tasks`：工单、任务、审批与章节/作品强绑定，审批需要作品上下文；工作台只做跨作品摘要并跳入对应作品的 `/novels/:id/tasks?tab=...`。
  - 全局语义检索 `/search`：向量索引按作品建立与重建，检索语义是“某部作品内部关联”；跨作品检索没有明确使用场景。
  - 独立模型目录 `/models`：模型目录依附 Provider 同步与测试，应留在 `/setting/provider`；原 `/models` 跳转页直接删除。
- **页面内嵌工具不拆路由**：章节写作页的「关联 / 校验」与「上下文召回」依赖当前章节上下文，保留在页内；概览页的章节与待审批只做只读摘要和快捷入口，不与目录页、任务页的管理职责重复。

### 逐路由评估

| 路由 | 归属 | 存在意义 | 结论 |
| --- | --- | --- | --- |
| `/` | 工作台 | 跨作品首页：汇总全部作品、待处理审批与运行任务，创建/进入作品 | 保留；只做跨作品聚合与入口，待办链接落到对应作品的任务页 |
| `/setting` | 工作台 | 新建作品默认题材/目标字数、外观、任务与审批刷新间隔等全局偏好 | 保留；不随作品变化 |
| `/setting/provider` | 工作台 | Provider 凭据、连接测试、模型同步、模型目录与模型测试 | 保留；模型目录是 Provider 能力的一部分，不单独设页 |
| `/setting/embedding` | 工作台 | 全工作台唯一的 Embedding 模型配置 | 保留；与作品无关。移除页内「打开语义检索」跨层入口，索引重建在作品语义检索页完成 |
| `/setting/model-pool` | 工作台 | planner / worker / checker 三身份模型与副本数 | 保留；全局模型池供所有作品任务领取，不能下沉到作品 |
| `/novels/:id` | 小说 | 作品首页：写作进度、继续写作、章节摘要、节点分布、待审批预览 | 保留；只读总览与下一步入口，不承担目录、规则或审批操作 |
| `/novels/:id/chapters` | 小说 | 章节结构主入口：按卷浏览、分页加载、新建/移动/删除章节、卷内排序 | 保留；已纳入卷管理（页头「管理卷」+ `USlideover`），成为卷—章节结构的唯一管理入口 |
| `/novels/:id/chapters/:chapterId` | 小说 | 章节写作页：标题/摘要/正文编辑与自动保存，内嵌关联、校验覆盖、上下文召回 | 保留为章节子路由，不列入侧栏；与章节目录是“管理结构 vs 编辑内容”的分工 |
| `/novels/:id/validation-rules` | 小说 | 当前作品的校验规则定义（严重度、判定指令、默认启用） | 保留；规则属于作品约定，章节级覆盖在章节页内完成 |
| `/novels/:id/levels` | 小说 | 当前作品的节点层级定义、节点迁移、级联删除与分布 | 保留；作品设定结构，不能跨作品 |
| `/novels/:id/nodes` | 小说 | 节点类型定义（字段、排序、删除约束）与节点分布总览，也是进入各类型内容的索引 | 保留；语义是“节点类型 / 内容索引”；侧栏置于「设定」分组，根项链接命名「节点管理」，页面标题为「节点类型」 |
| `/novels/:id/nodes/:type` | 小说 | 指定类型下的节点内容管理（搜索、层级筛选、动态字段、删除） | 保留；类型由当前作品定义，必须位于作品上下文 |
| `/novels/:id/settings` | 小说 | 作品基本信息、状态、目标字数、封面与简介 | 保留；卷管理已迁出，聚焦作品元信息与封面 |
| `/novels/:id/tasks` | 小说 | 当前作品的工单、任务记录、审批队列与三身份调用记录 | 保留；审批与工单必须绑定作品/章节上下文，工作台只展示跨作品摘要并跳入本页；不含模型池入口 |
| `/novels/:id/search` | 小说 | 当前作品的语义检索、索引状态与重建 | 保留；与章节页内嵌“上下文召回”区分：前者是主动查询与索引运维，后者是写作时按当前章节自动召回 |

### 评估结论落实（已纳入方案）

1. **卷管理归属**：采纳。`NovelVolumesSection` 通过 `NovelVolumesSlideover`（`USlideover` + 原组件）迁入 `/novels/:id/chapters` 页头「管理卷」；`/novels/:id/settings` 移除卷管理与章节统计查询，只保留作品信息、状态、目标字数、封面与简介。
2. **节点内容命名**：采纳方案 A。作品侧栏「设定」下的「节点管理」直接指向 `/nodes`（`exact: true`），并通过其 trailing 折叠触发展示当前作品各动态类型 `/nodes/:type`；不再使用「节点内容 / 类型列表」文案。
3. **跨层入口收敛**：采纳。移除 `/novels/:id/tasks` 页头「模型与模型池」按钮；作品页仅在缺少 Embedding 配置等不可用场景下，保留指向 `/setting/embedding` 的按需引导。模型池与 Provider 配置统一从全局侧栏进入。

以上 3 点已落实到目标路由表、导航树与实施步骤；路由集合与归属不再增删。

## Nuxt 框架实现约束

基于当前项目配置（Nuxt 4.7、`app/` 源码目录、文件路由、`app/layouts/` 自动布局、`app/app.vue` 中 `<NuxtLayout><NuxtPage /></NuxtLayout>`）：

### 嵌套路由与布局选择

- `app/pages/novels/[id].vue` 是作品域的嵌套路由父页面：`definePageMeta({ layout: 'project' })` 选择作品布局，模板只渲染 `<NuxtPage />`。其子页面由 `app/pages/novels/[id]/` 下的文件自动生成；Vue Router 合并匹配记录时保留父级 `layout`，子页面无需重复声明布局。
- `app/pages/setting.vue` 是设置域的嵌套路由父页面，与 `setting/index.vue`、`setting/provider.vue` 等文件组成 `/setting/*`。父页面用 `UDashboardPanel` + `UDashboardNavbar` 提供页面壳，把 `<NuxtPage />` 放在 `#body` 中；子页面只返回内容区块，不再套第二层 `UDashboardPanel`。
- 全局页（`index.vue`、`setting.vue` 及子页）使用自动应用的 `default` 布局；作品页统一位于 `app/pages/novels/` 下并由 `[id].vue` 指定 `project` 布局。不使用目录路由组、`setPageLayout` 或手写路径判断来切换布局，布局选择只保留 `definePageMeta` 一个来源。
- `nodes/` 目录不需要 `nodes.vue` 父页面：`nodes/index.vue` 与 `nodes/[type].vue` 都是 `[id].vue` 的直接子路由。`nodes` 是静态前缀、`[type]` 是参数段，避免原 `[nodeType].vue` 与静态页面同级时的匹配优先级依赖；节点类型页读取 `route.params.type`，作品 ID 由父级匹配提供。
- 不新增路由中间件、`routeRules` 重定向或旧路由兼容层，旧路由文件直接删除；`nuxt.config.ts` 现有 `routeRules` 保持不变。

### 页面元信息、链接与数据加载

- `definePageMeta` 只保留静态可序列化字段（`layout: 'project'`），不放入运行时参数或数据；路由参数统一通过 `useRoute()` 与 `computed` 读取，保证从作品切换器或节点菜单跳转时响应更新。
- 导航与跳转使用明确的路径字符串（由 `projectId` 拼出 `/novels/${id}/...`），不依赖 Nuxt 自动生成的 route name；这与 `UNavigationMenu` 基于 `to` 的高亮和 `exact` 规则一致，也不依赖 `experimental.typedPages`。
- `UNavigationMenu` 的动态节点类型子项直接由 `useNovelNodeTypesQuery(projectId)` 结果计算；类型增删改或排序后通过现有 query 缓存失效更新导航，不注册额外路由。
- 数据加载沿用现有 Pinia Colada 查询：`app/layouts/project.vue` 按 `route.params.id` 加载当前作品与作品列表，同一作品内嵌套路由切换时布局实例保持、侧栏状态不重置；页面各自加载列表、规则、审批等数据，不将页面数据塞进布局。页面标题继续由各页面 `useHead` 声明，工作台设置子页统一为「工作台设置 · 通用 / Provider / 向量化 / 模型池」。
- 页面根节点约定：业务页面统一以 `UDashboardPanel` 为根；`novels/[id].vue` 只输出 `<NuxtPage />`；`setting.vue` 是唯一的设置壳面板，子页以普通内容容器作为根节点。`app/app.vue` 的 `<NuxtLayout><NuxtPage /></NuxtLayout>` 保持不变。

## 布局方案

两套布局各自独立实现，不抽取为同一套「全局侧栏」，避免两种导航语义混用。

### 全局布局 `app/layouts/default.vue`

```text
UDashboardGroup storage-key="workspace" unit="rem"
├── UDashboardSidebar collapsible resizable
│   ├── #header: AppBrand
│   ├── #default="{ collapsed }": UNavigationMenu（全局导航）
│   └── #footer="{ collapsed }": UColorModeButton
└── <slot /> → 页面：UDashboardPanel
    ├── #header: UDashboardNavbar（标题 + 页面操作 + 折叠按钮）
    └── #body: UContainer + 页面内容
```

- 全局页（工作台、工作台设置）迁移为 `UDashboardPanel` + `UDashboardNavbar`，与侧栏布局配套；全局页使用 Nuxt 自动应用的 `default` 布局，不重复声明 `layout`。
- 设置外壳 `setting.vue` 只保留 `UDashboardPanel`、`UDashboardNavbar title="工作台设置"` 与 `#body` 中的 `<NuxtPage />`；删除原有 `.setting-nav` 横向 tabs 与 scoped 样式。设置子页面以普通内容容器为根，不再套第二层 `UDashboardPanel`。
- 工作台首页移除页头「设置」按钮与侧栏「工作台设置」卡片，避免与全局侧栏重复。
- 工作台设置各子页面只保留内容，不再包含返回按钮和页面级导航；页面标题继续通过 `useHead` 区分「工作台设置 · 通用 / Provider / 向量化 / 模型池」。

### 作品布局 `app/layouts/project.vue`

```text
UDashboardGroup storage-key="novel-project" unit="rem"
├── UDashboardSidebar collapsible resizable
│   ├── #header: AppBrand
│   ├── #default="{ collapsed }"
│   │   ├── ProjectSwitcher
│   │   └── UNavigationMenu（概览 / 章节列表 + 设定 / 协作分组）
│   └── #footer="{ collapsed }"
│       ├── 返回工作台（/）
│       ├── 工作台设置（/setting）
│       └── UColorModeButton
└── <slot /> → 页面：UDashboardPanel
    ├── #header: UDashboardNavbar（标题 + 页面操作 + 折叠按钮）
    └── #body: 页面内容
```

- 作品布局由 `novels/[id].vue` 上的静态 `definePageMeta({ layout: 'project' })` 选中，并在嵌套子路由间复用；布局继续负责按 `route.params.id` 加载当前作品与作品列表，作品不存在时显示 `UEmpty` 并保留返回 `/` 的入口。
- `novels/[id].vue` 只负责声明布局与渲染 `<NuxtPage />`，不承载页面内容；各子页面在自己的 `UDashboardPanel` 中渲染。
- `ProjectSwitcher` 保留现有 `UDropdownMenu` + `UButton` 实现，只更新菜单项中的作品链接；折叠态下按 `collapsed` 隐藏文字，仅保留紧凑触发区域。
- 两个布局使用不同的 `storage-key`，分别持久化侧栏尺寸与折叠状态；同一作品内切换嵌套路由不会重建布局或重置侧栏。

## 导航树

### 全局侧栏

```text
工作台                         -> /
工作台设置（可折叠，value: settings）
├── 通用                       -> /setting（exact）
├── Provider                   -> /setting/provider
├── 向量化                     -> /setting/embedding
└── 模型池                     -> /setting/model-pool
```

- 进入 `/setting` 或任一子页面时，「工作台设置」分组自动展开；离开时可按用户操作收起。

### 作品侧栏

```text
概览                           -> /novels/:id（exact）
章节列表                       -> /novels/:id/chapters

设定（可折叠，value: world，defaultOpen）
├── 作品设置                   -> /novels/:id/settings
├── 层级管理                   -> /novels/:id/levels
├── 节点管理（含子项）          -> /novels/:id/nodes（exact）
│   └── <各节点类型名称>       -> /novels/:id/nodes/:type
└── 校验规则                   -> /novels/:id/validation-rules

协作（可折叠，value: collab）
├── 任务与审批（badge 待审批数） -> /novels/:id/tasks
└── 语义检索                   -> /novels/:id/search
```

- 「概览」「章节列表」为顶层直达链接；「设定」与「协作」为手风琴触发器（`type: 'trigger'`），不承担跳转，其中「设定」默认展开、「协作」默认收起，用户可分别折叠。
- 「节点管理」是带子项的链接：链接本身指向节点类型根页，子项按当前作品的动态节点类型生成（`icon` 使用类型自身图标），通过链接尾部的折叠触发展开/收起。
- 待审批数量使用 `NavigationMenuItem.badge`，由 `useNovelApprovalsQuery` 计算；不在模板手写徽标元素。
- 概览与节点管理根页使用 `exact: true`，避免作为父路径误高亮。

## Nuxt UI 组件映射（实现硬性约束）

| 需求 | 使用组件与能力 | 禁止做法 |
| --- | --- | --- |
| 侧栏壳、移动端抽屉、折叠、拖拽、状态持久化 | `UDashboardGroup` + `UDashboardSidebar`（`collapsible`、`resizable`、`storage-key`、`default-size`、`collapsed-size`、`#header/#default/#footer` 与 `collapsed` 插槽参数） | 手写侧栏、手写移动端抽屉、手写拖拽/折叠状态 |
| 内容面板、页头、移动端菜单按钮、内部滚动 | `UDashboardPanel`（`#header` / `#body`）+ `UDashboardNavbar`（`title`、插槽、内置 `UDashboardSidebarToggle`）+ `UDashboardSidebarCollapse` | 在页面内手写页头、手写折叠按钮或滚动容器 |
| 侧栏导航、分组、手风琴展开、当前项高亮、折叠态提示 | `UNavigationMenu`（`orientation="vertical"`、`:collapsed`、`:items`、`type="multiple"`、`v-model`/`defaultOpen`、`children`、`type: 'trigger'`、`icon`、`badge`、`exact`、`tooltip`、`popover`） | 手写 `<nav>/<ul>`、手写 `isActive`、手写折叠分组、手写徽标与提示 |
| 设置子项导航 | 全局侧栏 `UNavigationMenu` 的 `children` | 保留 `.setting-nav` 自定义横向 tabs |
| 颜色模式 | `UColorModeButton`（侧栏底部）、`UColorModeSelect`（工作台设置 · 通用） | 手写颜色模式下拉与 `useColorMode` 事件同步（除必要读取外） |
| 作品切换 | 保留 `UDropdownMenu` + `UButton` + `BookCover`，仅更新链接 | 另写切换菜单 |
| 页头操作与底部链接 | `UButton`（`to`、`icon`、`label`、`block`、`variant`），插槽参数 `collapsed` 控制文字显示 | 手写带样式的链接与按钮 |
| 空状态 | `UEmpty` | 手写空状态块 |
| 样式微调 | 优先组件 `ui` prop、全局主题与语义化工具类 | 为导航、tabs、侧栏新增大段 scoped CSS |

说明：`UNavigationMenu` 在纵向、未折叠状态下，带 `children` 且无 `to` 的项会自动渲染为手风琴触发器；折叠态下自动隐藏文字并支持 `tooltip` / 弹出子菜单，分组与节点类型子项无需自定义折叠组件。

## 交互与状态规则

- 分组展开状态：
  - 全局侧栏使用 `UNavigationMenu` 的受控 `modelValue` 管理「工作台设置」分组，进入 `/setting` 或子页面时自动加入展开集合。
  - 作品侧栏使用非受控 `defaultOpen` + 显式 `value`：设定分组默认展开，协作分组默认收起，节点管理子项通过链接尾部触发展开/收起。
- 侧栏折叠：
  - 桌面端通过 `UDashboardSidebarCollapse` 折叠为图标栏（配合 `UNavigationMenu` 的 `:collapsed`、`tooltip`、`popover`）；拖拽到边缘也可折叠，拖拽手柄与双击复位由 `UDashboardSidebar` 提供。
  - 移动端由 `UDashboardNavbar` 内置切换按钮打开 slideover 侧栏。
  - 全局布局与作品布局分别记住自己的侧栏状态。
- 当前项高亮全部交给 `UNavigationMenu` 基于 `to` 自动判断；动态节点类型使用完整 `to` 匹配，概览与节点管理根页使用 `exact: true`。
- 页面滚动：所有页面统一由 `UDashboardPanel` 的 `#body` 承担；更新 `app/assets/css/main.css` 中 `html:has(.project-layout)` 滚动条规则，使其也覆盖全局布局壳（或统一布局根类名）。

## 实施步骤

1. 路由迁移与页面结构调整
   - 将 `app/pages/projects/[id].vue` 与子目录迁至 `app/pages/novels/[id].vue` 与 `app/pages/novels/[id]/`；`[id].vue` 保留 `definePageMeta({ layout: 'project' })` 与 `<NuxtPage />`。
   - 将 `[nodeType].vue` 移至 `nodes/[type].vue` 并替换参数引用；节点类型根页迁至 `nodes/index.vue`；`search.vue` 移至 `novels/[id]/search.vue` 并移除作品选择器。
   - 删除旧页面目录、`pages/search.vue`、`pages/models.vue`；不新增 `nodes.vue`、路由中间件或重定向规则。
   - 更新所有页面、组件、`embeddingService.ts` 中的路由引用。
2. 卷管理与跨层入口调整
   - 新增 `app/components/NovelVolumesSlideover.vue`，使用 `USlideover` 承载现有 `NovelVolumesSection`。
   - `chapters/index.vue` 页头增加「管理卷」按钮控制滑层，并更新章节说明文案；卷的增删改、排序、章节迁移都从该入口完成。
   - `settings.vue` 移除 `NovelVolumesSection` 与 `useNovelChapterStatsQuery`，标题、说明文案改为「作品设置」，只保留作品信息与编辑设置。
   - `tasks.vue` 移除页头「模型与模型池」按钮；`setting/embedding.vue` 移除「打开语义检索」按钮并调整提示文案。
3. 全局布局与页面壳
   - 重写 `app/layouts/default.vue` 为全局侧栏布局，使用 `UDashboardGroup storage-key="workspace"` + `UDashboardSidebar`。
   - 配置全局侧栏 `UNavigationMenu`（工作台、工作台设置子项）与底部颜色模式。
   - 将 `index.vue`、`setting.vue` 迁移为 `UDashboardPanel` / `UDashboardNavbar`；`setting.vue` 在 `#body` 中渲染 `<NuxtPage />`，删除横向 tabs 与重复的设置入口；设置子页去掉重复面板。
   - 工作台设置通用页改用 `UColorModeSelect`，各子页 `useHead` 统一「工作台设置 · 子项」。
4. 作品布局与导航
   - 调整 `app/layouts/project.vue` 为作品侧栏布局，接入 `ProjectSwitcher`、侧栏 footer 全局入口与颜色模式；确认 `novels/[id].vue` 布局在子路由间复用。
   - 将 `ProjectNav.vue` 内容改为 `UNavigationMenu` 数据与组件，不再保留自定义 `<nav>`、`isActive` 与导航 CSS。
   - 按概览 / 章节列表直达链接与设定（默认展开，含节点管理动态类型子项）/ 协作分组构建导航，接入待审批徽标。
   - 作品各页面 `UDashboardNavbar` 接入侧栏折叠按钮。
5. 清理与验证
   - 删除 `app/components/AppHeader.vue` 与不再使用的布局样式；确认无残留引用。
   - 全仓检查无 `/projects/`、`/search`、`/models` 前端路径残留（保留 `/api/...` 与第三方接口路径），确认不存在 `nodes.vue` 与重定向配置。
   - 同步更新 `PROJECT.md` 功能描述与相关文档。
   - 运行 `pnpm lint`、`pnpm typecheck`、`pnpm build`，并手动检查嵌套布局复用、路由参数切换、侧栏折叠、移动端、卷管理滑层、跨层入口与旧地址失效行为。

## 验收清单

- [ ] 全局页使用 `default` 布局与全局侧栏，作品页使用 `project` 布局与作品侧栏，两套布局独立持久化侧栏状态。
- [ ] `novels/[id].vue` 作为嵌套路由父页面指定 `layout: 'project'` 并渲染 `<NuxtPage />`；同一作品内子路由切换不重建布局，参数变化能刷新数据。
- [ ] `setting.vue` 作为 `/setting/*` 嵌套路由外壳只提供一个 `UDashboardPanel`，子页面不重复套面板或导航。
- [ ] 顶部 `AppHeader` 已移除，所有全局入口与颜色模式可在侧栏操作。
- [ ] `/novels/:id/*` 全部可用，旧 `/projects/*`、`/search`、`/models` 不存在且无重定向代码或 `routeRules` 兼容配置。
- [ ] `/novels/:id/nodes/:type` 不与静态路由冲突，参数名 `type` 与链接全部更新，且无需 `nodes.vue`。
- [ ] 作品侧栏包含概览、章节列表与设定 / 协作可折叠分组；「节点管理」包含根页链接与动态类型子项；待审批徽标正常显示。
- [ ] 作品侧栏无模型池入口，`/novels/:id/tasks` 无模型池按钮；底部包含「返回工作台」「工作台设置」与颜色模式。
- [ ] `/novels/:id/chapters` 页头「管理卷」通过 `USlideover` 管理卷；`/novels/:id/settings` 不再包含卷管理。
- [ ] 工作台设置四子项由全局侧栏切换，页内横向 tabs 已移除；向量化配置页无「打开语义检索」跳转。
- [ ] 语义检索仅存在于作品上下文 `/novels/:id/search`，可直接检索当前作品并重建索引。
- [ ] 未新增自定义导航、手风琴、颜色模式或折叠实现，均使用 Nuxt UI 组件高级能力。
- [ ] `pnpm lint` 通过；`pnpm typecheck` 仅保留既有基线错误；`pnpm build` 通过。
- [ ] 不涉及数据库 schema 或迁移。
