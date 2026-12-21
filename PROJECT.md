# 墨案 · Novel Author — 项目状态、目标与方向

维护方式：纯 Markdown 同级清单，每行一项，直接增删改整行即可。最后更新：2026-12-22（基于 `feat/queue-model-pool-realtime` 分支 `d2dbbcf`；完善 `serviceActions` 工具链：注册读取/检索动作、固定标识改为 ActionContext 自动注入、工具通过描述与参数 schema 自描述、身份提示词清理框架细节；节点 data schema 按当前作品 NodeType.fields 动态组装，节点仅提供指定读、指定写、新建与语义查询，不提供列表查询；补充节点类型创建/编辑/删除动作，并增加作品级工具集开关、独立配置页与 `toolsets.changed` 实时事件）。

状态标记：`- [x]` 已实现，`* [~]` 部分实现，`* [A]` 准备添加，`* [M]` 准备调整，`* [D]` 准备移除，`* [F]` 待修复，`* [P]` 计划中，`* [?]` 待评估。

## 项目概况

- [x] 定位 — 面向长篇小说创作的本地写作工作台，人工写作与 AI 团队共用同一套作品数据
- [x] 技术栈 — Nuxt 4 / Vue 3、Nuxt UI 4、Tailwind CSS 4、Drizzle + PostgreSQL（pgvector）、Zod 4、AI SDK v7
- [x] 脚本 — `pnpm dev` / `build` / `preview` / `lint` / `typecheck` / `db:generate` / `db:migrate` / `db:seed` / `db:clean`
- [x] CI — GitHub Actions 在 Node 24 上运行 lint 与 typecheck
- [x] 约定 — 数据库迁移需用户确认后才能生成，日常改动只推进到修改 schema
- [x] 异常约定 — 服务端可预期错误抛 `createError({ statusCode, message })`，未知异常直接抛出交由 Nitro 默认处理，不配置自定义 errorHandler；前端查询局部降级、操作失败 toast、`error.vue` 兜底；细则见 `docs/error-handling.md`
- [x] 表单约定 — 前端可提交表单统一使用 `UForm` + `UFormField` + Zod schema，提交处理通过 `FormSubmitEvent` 的 `event.data` 取校验结果，校验与 `trim()`/转换写在 schema 内；细则见 `docs/form-handling.md`

## 功能清单

- [x] 工作台首页 — 统计指标、我的作品、新建作品、待处理与 AI 团队运行概览；待审批条目与活跃任务来自队列接口，统计计数使用状态聚合
- [x] 作品概览 — 项目状态、写作指标、按卷章节列表、节点计数、待审批预览、继续写作
- [x] 作品设置 — 编辑作品信息、封面与简介；卷管理迁至章节目录页的「管理卷」滑层；危险操作区支持输入作品标题确认后删除作品及其关联数据
- [x] 侧栏导航 — 全局与作品两套独立侧栏布局，`UNavigationMenu` 分组、动态节点类型子项、作品切换、待审批徽标与折叠状态持久化
- [x] 页面路由与导航调整 — 两套独立侧栏布局、作品前缀 `/novels/:id`、节点内容 `/novels/:id/nodes/:type`、语义检索 `/novels/:id/search`、全局设置子项进侧栏；方案见 `docs/navigation-redesign.md`，旧路由不做兼容
- [x] API 路由资源化 — 作品归属接口统一收敛到 `/api/novels/:id/...`，单条资源使用嵌套资源 ID（如 `/api/novels/:id/rules/:ruleId`），服务端校验资源归属；工作台级接口保留顶层
- [x] Zod 与 Drizzle 整理 — Drizzle schema 拆分为 `server/database/tables/` 领域模块并由 `schema.ts` 聚合导出，枚举 CHECK 约束从 `shared/types/enums.ts` 派生，schema 改用相对路径导入 shared 以支持 drizzle-kit；删除过期的 `server/database/validation.ts`；模型测试校验收敛到 `server/utils/validation.ts`（未生成迁移）
- [x] 章节目录 — 按卷折叠的虚拟滚动分页列表，支持新建、移动、删除与卷内拖拽排序；页头「管理卷」通过 `USlideover` 管理卷增删改、排序与章节迁移
- [x] 章节编辑 — 标题/摘要/正文编辑，500ms 防抖自动保存，字数统计与保存状态提示；人工编辑直接 PATCH 保存，不走审批
- [x] 继续写作 — 从概览页快速进入下一待写章节
- [x] 章节人工状态流转 — canon/draft/review/planned 状态通过 PATCH 直接保存；状态切换前先落盘待保存编辑，空正文禁止并入正典；移除旧的人工「提交修订」接口与审批创建
- [x] 生成草稿 — 章节页按钮先落盘当前编辑，再创建关联当前章节的独立任务（不创建工单）并放入执行队列，由 worker 产出草稿后进入检查与用户审批
- [x] 节点关联 — 章节关联节点的新增、编辑、移除
- [x] 前文章节 — 紧邻上一章只读派生，其他前文可手动选择并自动保存
- [x] 章节校验覆盖 — 章节级启用/停用校验规则覆盖
- [x] 上下文召回 — 基于章节标题、摘要与正文做语义上下文召回
- [x] 校验规则配置 — 规则 CRUD、blocker/warning/suggestion 严重度、默认启用与章节继承
* [A] 校验规则 AI 判定 — AI 流程尚未依据校验规则生成检查结果或审批
- [x] 层级管理 — 层级 CRUD、节点迁移、带确认的级联删除与节点数量/占比
- [x] 节点类型 — 类型 CRUD、排序与动态字段定义（string/text/number/boolean/date/enum/json）
- [x] 节点类型管理工具 — worker 可通过 `create_novel_node_type`、`update_novel_node_type`、`delete_novel_node_type` 创建、编辑与删除当前作品的节点类型；工具校验运行中任务与作品归属，字段定义校验 key 格式、枚举选项与重复 key，编辑字段不会自动迁移已有节点 data，删除前要求类型下没有节点引用，写入后由仓储失效节点类型准静态缓存
- [x] 作品工具集开关 — 每部作品在 `/novels/:id/toolsets` 独立配置工具集开关，按 7 个分组展示工具名称、描述、允许身份与启用状态，支持单个或整组启停并带乐观更新与失败回滚；停用项保存在 `novel.meta.toolsets.disabledActions`（不新增表与迁移），事务行锁保留其他 meta 字段，保存后发布 `toolsets.changed` 实时事件；Action Service 在构建动作上下文时过滤作品停用工具并从执行入口拒绝调用，必需完成工具始终启用且不可停用
- [x] 节点管理 — 按类型列表、关键词搜索、层级筛选、动态字段校验与删除
- [x] Provider 管理 — 支持 openai/anthropic/ollama/openrouter 四协议，加密保存密钥，连接测试与模型同步
- [x] 模型目录 — 展示上下文窗口、最大输出、能力与价格，使用 providerId:modelId 作为全局 ID
- [x] 模型测试 — 发起真实对话调用验证模型连通性，Embedding 模型禁用
- [x] 设置界面 — `/setting` 工作台设置壳，含通用、Provider、向量化、模型池四个子页面，由全局侧栏子项切换
- [x] 通用设置 — 服务端持久化新建作品默认题材、默认目标字数与任务审批刷新间隔；颜色模式仅保存在浏览器本地；首页新建表单接入设置，任务页以实时事件更新并以该间隔轮询兜底
- [x] Provider 管理页 — 表格化 Provider CRUD、连接测试、模型同步、移除确认，以及模型目录与对话模型测试
- [x] 向量化配置页 — 工作台级选择唯一 Embedding 模型（存于 `workspace_setting.embedding_provider_model`），切换或清除时清空全部向量索引并提示重建
- [x] 全局模型池 — 分为 planner/worker/checker 三个池，各自维护 `provider_model` 与副本数 `scale`（1–16），同一池可混用多个不同模型，独立于作品生效；每个池只领取对应队列的待派发对象，池内任意模型副本均可领取，支持按 role 过滤查询
- [x] 模型池配置页 — 按角色（池）切换查看模型池，可添加模型副本、调整副本数、移除条目（移除前确认）；只列出当前池尚未配置的对话模型；展示当前角色运行中/槽位、排队中与待人工数量，通过实时事件刷新并以工作台设置的间隔自动刷新兜底
- [x] 链式池流转 — user -> goal（规划队列）-> task（任务队列）-> approval（检查队列）-> 用户审批；检查通过进入 pending，不通过自动把原任务重新入队并附带检查意见；用户驳回同样自动把原任务重新入队并附带检查结论，批准后自动应用审批结果
- [x] 作品与模型解耦 — 移除 `role_binding` 表、API、仓储与前端类型；移除向量表 provider/model 列与外键；作品及 goal/task/approval 数据均不关联模型，仅三张调用日志记录实际调用模型/Provider
- [x] 向量索引 — BGE-M3 1024 维向量，章节与节点文本分块、哈希增量、pgvector 余弦检索
- [x] 索引刷新与失效 — 章节/节点/草稿写入触发自动刷新；切换全局向量化模型、当前向量化 Provider 连接变化或其模型失去 Embedding 能力时清空全部向量索引
- [x] 语义检索页 — 在作品上下文 `/novels/:id/search` 检索前文与节点片段，展示相似度与索引状态，支持重建索引
- [x] 旧编排移除 — 删除调度图、成员对话、干预事件、任务通知、leader_goal 与 conversation 相关页面、API、仓储与插件
- [x] 身份提示词 — 为规划者、执行者、检查者分别提供中文系统提示词，三种身份互不感知；提示词只包含角色职责、内容质量标准与工作原则，不写入工具名、队列/池流转、版本或调用步骤等框架细节
- [x] 工单管理 — 新建/编辑工单直接进入规划队列，不再自动生成任务；工单开始处理后锁定
- [x] 模型池执行器 — 队列变更即时唤醒 + 每 2 秒轮询兜底，执行结束后立即继续调度；按各角色待派发数量启动空闲槽位，按条目与槽位轮转领取对应队列（planner->goal、worker->task、checker->approval），池内多个模型共同分担队列，不写模型快照，仅记录调用日志；advisory lock 防重复、30 步上限、每个对象独立上下文；单次执行默认 10 分钟超时（`MODEL_POOL_RUN_TIMEOUT_MS` 可配置），数据库断连、服务停止或人工取消会中止执行，失败或中断转为 blocked 并保留可读原因，任务失败会级联阻塞其检查审批；孤儿回收逐条容错，仅对完成校验通过的对象记录成功日志
- [x] Action Service — 动作注册（运行时校验名称格式、标题/描述非空、合法身份白名单、合法工具集与重名）、zod 校验（支持静态 schema 或按 ActionContext 异步解析动态 schema）、按身份与作品级工具集开关筛选可见工具与执行权限、按处理对象串行执行与结束控制；上下文覆盖目标/任务/审批与绑定章节及版本，保留输入键不可被模型覆盖；提供 `listActions()` 供工具集配置页汇总，`required` 动作不可停用
- [x] 上下文注入与工具自描述 — 固定标识（作品、身份、目标、任务、审批、绑定章节与版本）只由服务端通过 ActionContext 注入，模型工具入参不包含这些字段；章节读取与保存后更新上下文版本，关联资料按类别返回全部关联项；工具直接通过名称、描述与参数 schema 自描述用途、入参、返回与完成语义，描述文本不写入服务端上下文、队列流转、版本校验等框架实现细节
- [x] 已注册动作 — 目标规划（read_current_goal、enqueue_task、list_novel_tasks、complete_goal）、任务执行（complete_task、read_task_references、read_task_chapter、save_task_draft、update_chapter_summary）、审批检查（complete_approval）、资料读取（get_novel_overview、list_novel_volumes、list_volume_chapters、get_chapter_detail、get_chapter_relations、get_novel_node、list_novel_validation_rules、list_novel_node_types、list_novel_levels）、节点写入（create_novel_node、update_novel_node）、节点类型管理（create_novel_node_type、update_novel_node_type、delete_novel_node_type）与语义检索（search_novel）共 25 个动作；其中 complete_goal、complete_task、complete_approval 为必需工具
- [x] 读取/检索动作注册 — novelReadActions、nodeActions 与 novelSearchActions 共 10 个读取/检索动作已注册并对三种身份开放；旧 referenceActions 中重复的检索与读取工具已移除，由新动作覆盖；节点仅提供按 ID 读取、按 ID 更新、新建与语义查询，不提供节点列表查询；节点写入与节点类型管理动作仅对 worker 开放，节点 data schema 在构建动作上下文时按当前作品各 NodeType.fields 动态组装并在写入前按目标类型校验，写入后刷新节点向量索引
- [x] 任务与审批页 — 共享 `TaskApprovalWorkspace`，分「工单规划 / 任务执行 / 检查队列 / 用户审批」四个分页；按「正在处理 > 排队中 > 已经完成」排序并折叠截断，队列 FIFO 与模型池领取顺序一致；队列接口按 `limit` 返回有界条目并聚合状态计数，不在前后端加载全量记录；提供作品页 `/novels/:id/tasks` 与全部作品顶层页 `/tasks`，实时事件即时刷新并以工作台设置的间隔轮询兜底（默认每 5 秒）；审批决定与队列控制带提交中状态并防止重复点击，本地缓存失效不阻塞交互；失败、中断或取消的目标/任务/检查审批可人工重试或取消，取消目标或任务会级联停止未完成任务与检查审批
- [x] 实时事件与多客户端同步 — 服务端在仓储事务提交、执行器领取/阻塞/孤儿回收、动作创建审批与工具集开关更新后发布领域事件（`queues.changed` / `model-pool.changed` / `providers.changed` / `settings.changed` / `toolsets.changed`），经 PostgreSQL `LISTEN/NOTIFY` 跨进程广播到每进程唯一监听连接；`GET /api/events` 提供 SSE 端点，支持零个或多个客户端（前端、脚本等）同时订阅，可选 `novelId` 过滤队列与工具集事件，建连/重连发送 `realtime.ready` 触发全量补拉，每 15 秒心跳保活，断开自动释放订阅与监听连接；发布失败仅记录日志不影响业务写入；前端全局 `useRealtimeUpdates` 合并事件并失效 Pinia Colada 缓存，保留原有轮询兜底
- [x] 章节审批应用 — 审批仅用于章节文本提交；worker 通过 save_task_draft 保存章节时自动创建或更新审查申请，章节摘要通过 update_chapter_summary 按章节 ID 直接更新且不改动正文，节点与设定等非文本修改由写入工具直接保存；审批检查通过进入 pending 后，chapter_submit 经版本校验把章节从 draft 批准为 canon，用户驳回则自动把原任务重新入队并附带审批意见
- [x] 调用记录 — 按身份拆分为 planner_call_log / worker_call_log / checker_call_log，分别绑定 goal/task/approval，合并展示最近 500 条
- [x] 类型系统分层 — `shared/types` 集中闭合枚举（`enums`）、领域值对象（`domain`）与 API DTO（`dto`），前端 `app/types/vo.ts` 定义含展示字段的 VO 并由 `viewModels` 统一映射；数据库行类型统一为 `XxxRow` / `XxxInsertRow`，仓储返回 DTO；题材改为自由文本 `string`（最长 50，移除枚举约束与展示映射，直接存储与展示用户填写的题材文本）
- [x] 数据模型 — PostgreSQL 24 张表，覆盖作品、章节、世界观、Provider/模型、工作台设置、模型池、三身份队列与三张调用日志（schema 已重构，迁移 0010 已提交）
- [x] 历史迁移 — 仓库已有 0000–0010 迁移文件
- [x] 链式池与设置迁移 — `0010_workspace_model_pool.sql` 已包含 workspace_setting、model_pool、goal/approval 队列字段、三张身份调用日志，移除 role_binding / leader_goal / scheduling_event / conversation / call_log、模型快照列与向量表 provider/model 外键，以及题材枚举 CHECK
- [x] 无用组件清理 — 已移除未被引用的 TemplateMenu、CodePanel、TaskCard、ColorPicker、ProviderCard
- [x] README 更新 — 已同步功能概览、启用向量化步骤与当前开发状态
- [x] 数据库文档更新 — docs/database-er.md 已同步为当前 24 张表与迁移状态
* [P] 执行器持久化加固 — 任务租约、心跳续期、自动重试上限、动作幂等及审批结构化变更尚未落地（当前超时/中断转 blocked 后由人工重试或取消）

## 后续方向

* [A] 完善章节 AI 生产闭环 — 补充生成任务进度、结果反馈与人工审阅体验
* [A] 接入校验规则 AI 判定 — 依据校验规则生成检查结果并在审批中展示审查报告
* [A] 扩展 Agent 动作面 — 在已注册的规划、任务、审批、读取与检索动作基础上，继续补充三种身份的动作面
- [x] 工作台状态真实化 — dashboard 接口已接入真实待审批与任务队列数据
- [x] 模型池任务控制 — 目标、任务与检查审批均支持人工重试与取消；取消目标级联取消未完成任务及检查审批，取消任务级联取消其检查审批，运行中对象通过执行协调器立即中止；单次执行超时与连接中断自动转 blocked 并保留原因
* [P] 执行器加固 — 任务租约、心跳续期、自动重试上限与动作幂等尚未落地
- [x] 类型检查绿灯 — 已执行 pnpm typecheck 与 pnpm lint 并通过，保持 CI 通过
- [x] 同步项目文档 — README「当前开发状态」、docs/database-er.md 与 docs/form-handling.md 已同步
