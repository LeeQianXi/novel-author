# 墨案 · Novel Author

面向长篇小说创作的本地写作工作台。把作品结构、章节写作、世界观节点、章节关联、校验规则、模型接入和语义检索放在同一套界面里，方便持续追踪长篇创作的上下文与状态。

![工作台](docs/images/dashboard.webp)

## 功能概览

- **作品管理**：工作台、项目概览、卷与章节管理，显示字数、章节数；审批、任务、调用日志等尚未接入的功能保持空数据。
- **章节写作**：正文编辑、摘要、保存状态和提交修订。
- **章节关联**：在章节编辑页维护节点关联、前文章节和校验规则；紧邻上一章由章节顺序自动携带，其他前文章节选择后自动保存。
- **世界观**：节点类型、层级与节点管理；节点类型支持上移/下移排序。
- **校验规则**：管理规则名称、说明、AI 判定指令、严重度和默认启用状态；章节可以按规则单独启用或停用，未覆盖时继承规则默认值。
- **模型接入**：管理 OpenAI 兼容、Anthropic、Ollama、OpenRouter 四类 Provider，支持连接测试和模型目录同步，并可在模型目录内对单个模型发起真实对话测试；支持项目级的角色模型绑定。
- **调度管理**：在项目内以 Leader 为中心展示成员关系图和箭头连接，右侧共享公告板展示作品、世界观和校验规则的轻量元数据（不读取章节正文）；关系图成员卡片可切换模型，切换会同步到角色绑定的主模型，点击进入成员对话页，接入成员当前配置的大模型，使用 `UChatMessages`、`UChatReasoning`、`UChatTool`、`UChatPrompt` 展示对话、思考和工具调用；服务端 Action Service 以带角色白名单的模型工具形式暴露调度查询、派发任务、中断任务，以及作品概览、卷、章节、章节关联、节点和校验规则等读取动作，模型上下文只携带当前成员可调用的动作与历史工具记录，`novelId` 和调用方 `role` 由服务端注入。当前调度状态仍使用内存 Mock API。
- **向量化与语义检索**：在模型管理中通过「向量化」角色选择 Embedding 模型；预置独立的 BGE-M3 API Provider（OpenAI 兼容，默认预置 SiliconFlow 地址，可修改 Base URL 和 Key），基于章节和节点建立 1024 维向量索引，支持全局语义检索、章节上下文召回、保存后自动增量索引和手动重建。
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

1. 打开「模型与角色」，编辑「BGE-M3 API」Provider，填写 API Key；如果 API 地址或模型 ID 不同，修改 Base URL 并同步模型。
2. 在对应项目的角色绑定中，将「向量化」主模型设为带 `Embedding` 能力的模型。默认已绑定 `BAAI/bge-m3`。
3. 打开「语义检索」，点击「重建索引」。之后章节和节点保存会自动增量刷新索引。

当前固定使用 1024 维向量；BGE-M3 默认预置为 SiliconFlow 的 OpenAI 兼容 API（`https://api.siliconflow.cn/v1`），模型 ID 为 `BAAI/bge-m3`，可在模型管理中修改。

## 当前开发状态

- 作品域（项目/卷/章节/世界观/校验规则）、Provider、密钥、模型目录、角色绑定和向量索引已切换到 PostgreSQL；审批、任务、调用日志尚未开始，接口返回 `[]`，章节洞察接口返回空结构，相关 schema 已预留。
- Drizzle schema 已包含作品、卷章、章节关联、世界观、校验规则、模型接入、角色绑定、向量索引以及任务/审批/调用日志等 20 张表；工作流表的 `0006` 迁移已撤回，待 schema 调整完成后再应用，当前运行库仍为 17 张表、`0000` 到 `0005` 六条迁移，并已通过 `pnpm db:seed` 导入演示数据。
- 校验规则用于后续 AI 审批，目前已完成规则配置和章节级开关覆盖；真实生成任务、任务创建和 AI 审批调用尚未接通。
- Provider、密钥和模型目录接口直接读写数据库；接口不会返回密钥明文。数据库中的密钥字段保存 AES-256-GCM 密文，主密钥来自 `PROVIDER_ENCRYPTION_KEY`。模型 API 使用 `provider_id:model_id` 作为全局模型标识。
- 向量索引直接读写 pgvector `chapter_embedding` / `node_embedding`，分块和向量在保存或重建时持久化；检索使用数据库端余弦距离查询。切换 Embedding 模型、修改 Provider 的 Base URL/协议或移除模型的 Embedding 能力会清理受影响索引。BGE-M3 使用独立的 OpenAI 兼容 API Provider，需在模型管理中填写该 Provider 的 Base URL 和 API Key。
- 领域枚举的持久化值和 TypeScript 类型使用英文机器标识，中文只作为 `app/utils/studio.ts` 中的展示层 label 映射。
- 调度管理页目前由 `server/mock/scheduling.ts` 提供内存 Mock 数据，成员状态、任务和干预记录在服务重启后会重置，成员模型从角色绑定主模型同步；正式调度 schema、Leader 编排执行和成员消息尚未接入数据库。

数据库表和关系的当前状态、字段注释及迁移差异见 [docs/database-er.md](docs/database-er.md)。

## 文档

- [数据库 ER 图](docs/database-er.md) / [渲染版 SVG](docs/database-er.svg)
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
  mock/            seed.ts 种子数据生成器
  database/        Drizzle schema、校验与迁移
  utils/           请求校验和 Provider 客户端
docs/
  database-er.md   数据库 ER 图与关系说明
  images/          文档截图
```

## 许可

项目使用仓库中的 [LICENSE](LICENSE)。
