# 墨案 · Novel Author

面向长篇小说创作的本地写作工作台。把作品结构、章节写作、世界观节点、章节关联、校验规则、模型接入和语义检索放在同一套界面里，方便持续追踪长篇创作的上下文与状态。

![工作台](docs/images/dashboard.webp)

## 功能概览

- **作品管理**：工作台展示真实待审批、活跃任务与作品统计，支持新建作品、项目概览、卷与章节管理；作品设置可编辑信息，也可在「危险操作」中输入作品标题确认后永久删除作品及其全部关联数据。
- **章节写作**：正文编辑、摘要、字数统计与 `500ms` 防抖自动保存；章节状态（正典 `canon` / 草稿 `draft` / 待审 `review` / 待写 `planned`）由人工直接保存，不走审批。空正文不能并入正典；「生成草稿」会先保存当前编辑，再为当前草稿章节创建独立任务并加入执行队列。
- **章节关联**：在章节编辑页维护节点关联、前文章节和校验规则；紧邻上一章由章节顺序自动携带，其他前文章节选择后自动保存。
- **世界观**：节点类型、层级与节点管理；节点类型支持上移/下移排序。
- **校验规则**：管理规则名称、说明、AI 判定指令、严重度和默认启用状态；章节可以按规则单独启用或停用，未覆盖时继承规则默认值。依据规则的 AI 判定尚未接入。
- **模型接入**：管理 OpenAI 兼容、Anthropic、Ollama、OpenRouter 四类 Provider，支持连接测试和模型目录同步，并可在模型目录内对单个模型发起真实对话测试；数据库只保存 AES-256-GCM 加密后的密钥密文。
- **模型池**：在工作台设置中按 planner / worker / checker 三个身份分别配置模型与副本数（1–16），独立于作品生效；同一池可混用多个模型。模型池页面展示各角色运行中/槽位、排队中与待人工数量，通过实时事件刷新并以设置间隔轮询兜底。
- **任务与审批队列**：提供工单管理、检查队列与用户审批；`/tasks` 与作品内 `/novels/:id/tasks` 共用四类队列视图（工单规划 / 任务执行 / 检查队列 / 用户审批），按状态排序、实时事件刷新并保留轮询兜底。工作台首页待审批与活跃任务直接读取队列数据。审批决定与队列控制带提交中状态并防止重复点击。失败、超时或中断的对象会停留在待人工状态，可在队列页人工重试或取消；取消目标或任务会级联停止其未完成任务与检查审批。
- **作品工具集开关**：每部作品可通过 `/novels/:id/toolsets` 单独配置 Agent 工具集开关，按分组展示工具名称、描述、允许身份与启用状态，支持单个或整组启停；停用项保存在 `novel.meta.toolsets.disabledActions`，仅对当前作品生效。完成目标、任务和审批的必需工具始终启用；停用的工具不会出现在该作品的工具列表中，也无法被调用。
- **实时同步**：服务端在队列、模型池、Provider、设置与工具集变化后发布领域事件，经 PostgreSQL `LISTEN/NOTIFY` 广播并由 `GET /api/events` 以 SSE 推送给任意数量客户端；连接建立或重连会收到 `realtime.ready` 以重新拉取权威数据，队列与工具集事件支持 `novelId` 过滤。前端不依赖单一页面存在，所有状态以数据库为准。
- **调用记录**：按 planner / worker / checker 三张日志表分别绑定 goal / task / approval，合并展示最近 500 条。
- **向量化与语义检索**：在「工作台设置 → 向量化」选择全局唯一的 Embedding 模型；预置独立的 BGE-M3 API Provider（OpenAI 兼容，默认预置 SiliconFlow 地址，可修改 Base URL 和 Key），基于章节和节点建立 1024 维向量索引，支持全局语义检索、章节上下文召回、保存后自动增量索引和手动重建。
- **排序策略**：卷、卷内章节和节点类型使用 `1024` 步长；显式上移/下移在事务内按组加锁并以两阶段更新重排，避免唯一约束冲突。

## 界面

### 项目概览

![项目概览](docs/images/project-overview.webp)

### 章节写作

章节编辑页右侧为「关联与校验」面板。当前展示「前文」标签：上一章固定携带且不写入关联记录，其他前文章节选择后自动保存。

![章节写作](docs/images/chapter-editor.webp)

### 校验规则

![校验规则](docs/images/validation-rules.webp)

### 模型接入

![模型接入](docs/images/models.webp)

### 语义检索

在「语义检索」页面选择作品后，可以检索章节与世界观节点；页面同时显示当前 Embedding 模型、已索引章节/节点/分块数量，并支持重建索引。

![语义检索](docs/images/semantic-search.webp)

### 章节上下文召回

章节编辑页的「召回」标签会使用当前章节标题、摘要和正文检索相关前文与节点，结果带有来源类型和相似度。

![章节上下文召回](docs/images/chapter-recall.webp)

### 节点类型

节点类型列表支持通过上下箭头调整顺序；节点类型同时决定节点的字段定义。

![节点类型](docs/images/node-types.webp)

> 截图使用项目内置种子数据，其中包含用于验证章节分页和虚拟滚动的千章压力测试数据。

## 技术栈

- Nuxt 4 / Vue 3
- Nuxt UI 4 + Tailwind CSS 4
- Pinia + Pinia Colada
- Drizzle ORM + PostgreSQL
- Zod

## 快速开始

```bash
nvm use
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm db:seed
pnpm dev
```

`pnpm db:seed` 只在数据库没有作品和 Provider 数据时执行，用于首次导入演示数据。

如果需要保存 Provider API Key，请在 `.env` 中配置 `PROVIDER_ENCRYPTION_KEY`（32 字节密钥的 Base64 编码，可用 `openssl rand -base64 32` 生成；也接受 32 字符原始密钥）。

开发服务器默认运行在 `http://localhost:3000`。

常用检查命令：

```bash
pnpm typecheck
pnpm lint
```

数据库命令需要配置 `.env` 中的 `DATABASE_URL`：

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm db:clean --dry-run
pnpm db:clean --yes
```

`db:clean` 只删除种子作品和种子 Provider，保留数据库表与迁移；默认校验当前库是否完全由种子数据组成，存在额外业务数据时会拒绝执行，确认后可用 `--force` 覆盖校验。

## 启用向量化

1. 打开「工作台设置 → Provider」，编辑「BGE-M3 API」Provider，填写 API Key；如果 API 地址或模型 ID 不同，修改 Base URL 并同步模型。
2. 打开「工作台设置 → 向量化」，在全局 Embedding 模型中选择带 `Embedding` 能力的模型并保存（若尚未配置或目录变化，按页面提示重新选择）。
3. 打开任意作品的「语义检索」，点击「重建索引」。之后章节和节点保存会自动增量刷新索引。

当前固定使用 1024 维向量；BGE-M3 默认预置为 SiliconFlow 的 OpenAI 兼容 API（`https://api.siliconflow.cn/v1`），模型 ID 为 `BAAI/bge-m3`，可在 Provider 管理中修改。

## 当前开发状态

- 作品域（项目/卷/章节/世界观/校验规则）、Provider、密钥、模型目录、工作台设置、全局模型池、三身份队列（goal / task / approval）、三张调用日志和向量索引均已接入 PostgreSQL；仓库迁移文件为 `0000`–`0010`。
- 人工流程已闭环：作品与章节等资源的增删改查、人工章节状态直接保存（不创建审批）、作品删除、工作台真实队列统计。仅 AI 流程使用审批链（规划者 → 执行者 → 检查者 → 用户审批）。
- 校验规则用于后续 AI 判定，目前已完成规则配置和章节级开关覆盖；章节页「生成草稿」已接入独立任务队列，依据校验规则生成检查结果尚未接通；审批仅用于章节文本提交，节点与设定等非文本修改直接保存，不进入审批。
- Provider、密钥和模型目录接口直接读写数据库；接口不会返回密钥明文。数据库中的密钥字段保存 AES-256-GCM 密文，主密钥来自 `PROVIDER_ENCRYPTION_KEY`。模型 API 使用 `provider_id:model_id` 作为全局模型标识。
- 向量索引直接读写 pgvector `chapter_embedding` / `node_embedding`，分块和向量在保存或重建时持久化；检索使用数据库端余弦距离查询。全局 Embedding 模型存于 `workspace_setting.embedding_provider_model`；切换模型、修改当前向量化 Provider 的 Base URL/协议或移除模型的 Embedding 能力会清理受影响索引。
- 领域枚举的持久化值和 TypeScript 类型使用英文机器标识，中文只作为前端展示层 label 映射；作品题材为自由文本，直接保存和展示用户填写的文本。
- Agent 工具链通过 Action Service 注册并按身份过滤工具，当前共 25 个动作：目标规划 4 个、任务执行 5 个、审批检查 1 个、资料读取 9 个、节点写入 2 个、节点类型管理 3 个、语义检索 1 个；worker 的 save_task_draft 保存章节草稿时自动创建或更新审查申请，update_chapter_summary 按章节 ID 直接更新摘要且不改动正文，审批仅用于章节文本提交，节点与设定等非文本修改直接保存，审批通过自动应用结果，检查退回或用户驳回自动把原任务重新入队。每个处理对象使用独立的动作上下文并按顺序执行，作品、身份、目标、任务、审批、绑定章节与版本等固定标识只由服务端上下文注入，模型输入不能覆盖。工具通过名称、描述与参数 schema 自描述，节点写工具的参数 schema 在构建动作上下文时按当前作品的 NodeType.fields 动态组装；节点仅提供指定读、指定写、新建与语义查询，不提供列表查询。节点类型写工具（create_novel_node_type、update_novel_node_type、delete_novel_node_type）仅对 worker 开放，校验运行中任务与作品归属，字段定义支持 string/text/number/boolean/date/enum/json，删除类型前要求没有节点引用。工具分组与作品级开关在构建动作上下文时同时过滤可见工具与可执行入口；complete_goal、complete_task、complete_approval 为必需工具，始终启用且不可停用。身份提示词只保留角色职责与内容质量标准，不包含工具名、队列流转或版本校验等框架细节。
- 模型池执行器已支持队列变更唤醒与 2 秒轮询兜底、按待派发数量分配槽位、单次执行超时（`MODEL_POOL_RUN_TIMEOUT_MS`，默认 600000 毫秒）、数据库断连/服务停止/人工取消中止，以及失败后转 blocked 并保留可读原因；任务与审批队列页提供人工重试与取消。任务租约、心跳续期、自动重试上限与动作幂等仍待完善。
- 实时同步采用 PostgreSQL `LISTEN/NOTIFY` 加 SSE（`GET /api/events`）：事件仅作失效通知，数据库仍是权威数据源；发布失败不影响业务写入，前端断线重连后通过 `realtime.ready` 补拉，并保留按 `taskRefreshSeconds` 的轮询兜底；工具集开关保存成功后发布 `toolsets.changed` 事件，多端配置页同步失效重拉。

数据库表和关系的当前状态、字段注释及迁移差异见 [docs/database-er.md](docs/database-er.md)。

## 文档

- [数据库 ER 图](docs/database-er.md) / [渲染版 SVG（旧版，以 Markdown 为准）](docs/database-er.svg)
- [Agent 团队与数据表评估](docs/agent-team-review.md)
- [文档截图](docs/images/)

## 目录结构

```text
app/
  components/      界面组件与 Slideover 表单
  pages/           工作台、作品、章节、世界观、规则和模型页面
  types/           共享 TypeScript 类型
  utils/           UI 元数据与排序工具
server/
  api/             Nitro API
  database/        Drizzle schema、校验与迁移
  utils/           请求校验和 Provider 客户端
docs/
  database-er.md   数据库 ER 图与关系说明
  images/          文档截图
```

## 许可

项目使用仓库中的 [LICENSE](LICENSE)。
