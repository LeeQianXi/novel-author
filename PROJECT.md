# 墨案 · Novel Author — 项目状态、目标与方向

维护方式：纯 Markdown 同级清单，每行一项，直接增删改整行即可。最后更新：2026-12-22（基于 `master` 分支 `f40accf`，含类型系统分层与自动导入整理、API 路由资源化、Zod 与 Drizzle 整理、链式模型池重构、工作台设置页、作品-模型解耦与路由/侧栏导航迁移、异常抛错规范与错误展示整理）。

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

* [~] 工作台首页 — 统计指标、我的作品、新建作品、待处理与 AI 团队运行概览；待审批与任务统计仍为硬编码空值
- [x] 作品概览 — 项目状态、写作指标、按卷章节列表、节点计数、待审批预览、继续写作
- [x] 作品设置 — 编辑作品信息、封面与简介；卷管理迁至章节目录页的「管理卷」滑层
- [x] 侧栏导航 — 全局与作品两套独立侧栏布局，`UNavigationMenu` 分组、动态节点类型子项、作品切换、待审批徽标与折叠状态持久化
- [x] 页面路由与导航调整 — 两套独立侧栏布局、作品前缀 `/novels/:id`、节点内容 `/novels/:id/nodes/:type`、语义检索 `/novels/:id/search`、全局设置子项进侧栏；方案见 `docs/navigation-redesign.md`，旧路由不做兼容
- [x] API 路由资源化 — 作品归属接口统一收敛到 `/api/novels/:id/...`，单条资源使用嵌套资源 ID（如 `/api/novels/:id/rules/:ruleId`），服务端校验资源归属；工作台级接口保留顶层
- [x] Zod 与 Drizzle 整理 — Drizzle schema 拆分为 `server/database/tables/` 领域模块并由 `schema.ts` 聚合导出，枚举 CHECK 约束从 `shared/types/enums.ts` 派生，schema 改用相对路径导入 shared 以支持 drizzle-kit；删除过期的 `server/database/validation.ts`；模型测试校验收敛到 `server/utils/validation.ts`（未生成迁移）
- [x] 章节目录 — 按卷折叠的虚拟滚动分页列表，支持新建、移动、删除与卷内拖拽排序；页头「管理卷」通过 `USlideover` 管理卷增删改、排序与章节迁移
- [x] 章节编辑 — 标题/摘要/正文编辑，500ms 防抖自动保存，字数统计与保存状态提示
- [x] 继续写作 — 从概览页快速进入下一待写章节
- [x] 提交修订 — 将章节状态置为 review，空正文警告，planned 状态禁用
* [A] 生成草稿 — 按钮仅提示「生成草稿尚未接入」，为占位功能，准备接入 AI 生成流程
- [x] 节点关联 — 章节关联节点的新增、编辑、移除
- [x] 前文章节 — 紧邻上一章只读派生，其他前文可手动选择并自动保存
- [x] 章节校验覆盖 — 章节级启用/停用校验规则覆盖
- [x] 上下文召回 — 基于章节标题、摘要与正文做语义上下文召回
- [x] 校验规则配置 — 规则 CRUD、blocker/warning/suggestion 严重度、默认启用与章节继承
* [A] 校验规则 AI 判定 — 提交修订与审批尚未依据校验规则生成检查结果或审批
- [x] 层级管理 — 层级 CRUD、节点迁移、带确认的级联删除与节点数量/占比
- [x] 节点类型 — 类型 CRUD、排序与动态字段定义（string/text/number/boolean/date/enum/json）
- [x] 节点管理 — 按类型列表、关键词搜索、层级筛选、动态字段校验与删除
- [x] Provider 管理 — 支持 openai/anthropic/ollama/openrouter 四协议，加密保存密钥，连接测试与模型同步
- [x] 模型目录 — 展示上下文窗口、最大输出、能力与价格，使用 providerId:modelId 作为全局 ID
- [x] 模型测试 — 发起真实对话调用验证模型连通性，Embedding 模型禁用
- [x] 设置界面 — `/setting` 工作台设置壳，含通用、Provider、向量化、模型池四个子页面，由全局侧栏子项切换
- [x] 通用设置 — 服务端持久化新建作品默认题材、默认目标字数与任务审批刷新间隔；颜色模式仅保存在浏览器本地；首页新建表单与任务页轮询接入设置
- [x] Provider 管理页 — 表格化 Provider CRUD、连接测试、模型同步、移除确认，以及模型目录与对话模型测试
- [x] 向量化配置页 — 工作台级选择唯一 Embedding 模型（存于 `workspace_setting.embedding_provider_model`），切换或清除时清空全部向量索引并提示重建
- [x] 全局模型池 — 分为 planner/worker/checker 三个池，各自维护 `provider_model` 与副本数 `scale`（1–16），同一池可混用多个不同模型，独立于作品生效；每个池只领取对应队列的待派发对象，池内任意模型副本均可领取，支持按 role 过滤查询
- [x] 模型池配置页 — 按角色（池）切换查看模型池，可添加模型副本、调整副本数、移除条目；只列出当前池尚未配置的对话模型
- [x] 链式池流转 — user -> goal（规划队列）-> task（任务队列）-> approval（检查队列）-> 用户审批；检查通过进入 pending，不通过自动把原任务重新入队并附带检查意见
- [x] 作品与模型解耦 — 移除 `role_binding` 表、API、仓储与前端类型；移除向量表 provider/model 列与外键；作品及 goal/task/approval 数据均不关联模型，仅三张调用日志记录实际调用模型/Provider
- [x] 向量索引 — BGE-M3 1024 维向量，章节与节点文本分块、哈希增量、pgvector 余弦检索
- [x] 索引刷新与失效 — 章节/节点/草稿写入触发自动刷新；切换全局向量化模型、当前向量化 Provider 连接变化或其模型失去 Embedding 能力时清空全部向量索引
- [x] 语义检索页 — 在作品上下文 `/novels/:id/search` 检索前文与节点片段，展示相似度与索引状态，支持重建索引
- [x] 旧编排移除 — 删除调度图、成员对话、干预事件、任务通知、leader_goal 与 conversation 相关页面、API、仓储与插件
- [x] 身份提示词 — 为规划者、执行者、检查者分别提供中文系统提示词，三种身份互不感知，只通过工具把本阶段内容放入对应池
- [x] 工单管理 — 新建/编辑工单直接进入规划队列，不再自动生成任务；工单开始处理后锁定
- [x] 模型池执行器 — 每 2 秒轮询，按模型池条目的角色与副本数槽位分别领取对应队列（planner->goal、worker->task、checker->approval），池内任意模型可领取该池最早待派发对象，不写模型快照，仅记录调用日志；advisory lock 防重复，30 步上限与运行中断回收
- [x] Action Service — 动作注册、zod 校验、身份白名单 allowedIdentities、按处理对象串行执行与结束控制；上下文覆盖目标/任务/审批
- [x] 已注册动作 — 目标规划（enqueue_task、list_novel_tasks、complete_goal）、任务工作流（save_task_draft、request_chapter_review、propose_change、complete_task）、审批检查（complete_approval）与资料读取共 13 个动作
* [A] 读取/检索动作注册 — novelReadActions 与 novelSearchActions 共 8 个动作已定义但未注册，Agent 暂不可用
- [x] 任务与审批页 — 共享 `TaskApprovalWorkspace`，分「工单规划 / 任务执行 / 检查队列 / 用户审批」四个分页；按「正在处理 > 排队中 > 已经完成」排序并折叠截断，队列 FIFO 与模型池领取顺序一致；队列接口按 `limit` 返回有界条目并聚合状态计数，不在前后端加载全量记录；提供作品页 `/novels/:id/tasks` 与全部作品顶层页 `/tasks`，按工作台设置的间隔轮询（默认每 5 秒）
- [x] 章节审批应用 — 审批检查通过进入 pending 后，chapter_submit 经版本校验把章节从 draft 批准为 canon
* [P] 其他审批应用 — state_extraction 与 setting_change 提议无法批准落地
- [x] 调用记录 — 按身份拆分为 planner_call_log / worker_call_log / checker_call_log，分别绑定 goal/task/approval，合并展示最近 500 条
- [x] 类型系统分层 — `shared/types` 集中闭合枚举（`enums`）、领域值对象（`domain`）与 API DTO（`dto`），前端 `app/types/vo.ts` 定义含展示字段的 VO 并由 `viewModels` 统一映射；数据库行类型统一为 `XxxRow` / `XxxInsertRow`，仓储返回 DTO；题材改为自由文本 `string`（最长 50，移除枚举约束与展示映射，直接存储与展示用户填写的题材文本）
- [x] 数据模型 — PostgreSQL 24 张表，覆盖作品、章节、世界观、Provider/模型、工作台设置、模型池、三身份队列与三张调用日志（schema 已重构，迁移待确认）
- [x] 历史迁移 — 仓库已有 0000–0009 迁移文件
* [A] 应用链式池与设置迁移 — schema 已新增 workspace_setting（含全局 embedding_provider_model）、model_pool（role/provider_model/scale）、goal 队列字段、approval.task_id/队列字段与 review，拆分 planner_call_log/worker_call_log/checker_call_log，从 goal/task/approval 移除模型快照列与 provider_model 外键，移除 role_binding、leader_goal/scheduling_event/conversation、chapter_embedding/node_embedding 的 provider_id/model_id 列与外键，以及 novel/workspace_setting 的题材枚举 CHECK 约束；待用户确认后生成迁移
* [M] README 更新 — 「当前开发状态」仍描述旧占位行为，需要同步
* [M] 数据库文档更新 — docs/database-er.md 仍写 20 张表，需要同步 schema
- [x] 类型检查验证 — `pnpm typecheck` 与 `pnpm lint` 已通过；修复章节关系、作品设置、Provider 表单与仓储的类型错误；`pnpm build` 编译通过，预渲染因 `workspace_setting` 表尚未迁移而失败
* [M] 工作台真实数据 — 首页待审批与任务统计来自硬编码空值，需要接入真实数据
* [D] 无用组件清理 — TemplateMenu、CodePanel、TaskCard、ColorPicker、ProviderCard 未被引用，准备移除
* [P] 执行器健壮性 — 任务租约、心跳、重试、幂等及审批结构化变更尚未落地

## 后续方向

* [A] 打通章节 AI 生产闭环 — 实现生成草稿入口，让任务经执行者产出草稿、检查池检查后进入人工审批
* [A] 接入校验规则 AI 判定 — 依据校验规则生成检查结果并在审批中展示审查报告
* [A] 补齐 Agent 工具面 — 注册读取/检索动作，并继续扩展三种身份的动作面
* [M] 工作台状态真实化 — dashboard 接口接入真实待审批与任务统计
* [P] 扩展审批应用 — 为状态抽取与设定变更定义结构化 diff、基准版本与事务应用
* [P] 模型池任务控制 — 支持任务取消、重试与运行中超时回收策略
* [P] 执行器加固 — 实现任务租约、心跳续期、超时回收、重试上限与动作幂等
- [x] 类型检查绿灯 — 已执行 pnpm typecheck 与 pnpm lint 并通过，保持 CI 通过
* [M] 同步项目文档 — 更新 README「当前开发状态」与 docs/database-er.md 至当前 schema
