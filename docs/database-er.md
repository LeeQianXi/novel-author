# 墨案数据模型 ER 图

本文基于 [`server/database/schema.ts`](../server/database/schema.ts) 梳理当前 Drizzle schema，包含全部 **24 张表**。
图中使用中文注释说明字段用途；`PK` 为主键，`FK` 为外键。关系使用 Mermaid ER 语法表达，`||` 表示唯一一方，`o{` 表示零到多方，`o|` 表示零或一方。

> 渲染版图可直接打开 [`database-er.svg`](./database-er.svg) 并缩放查看；该 SVG 为早期渲染版本，未包含 `0010` 迁移后的最新表结构，请以本文为准。

> **当前数据库状态**：Drizzle schema 已定义 24 张表；仓库迁移文件覆盖 `0000`–`0010`，实际数据库需执行 `pnpm db:migrate` 后才会具备完整结构。作品域、Provider、密钥、模型目录、工作台设置、全局模型池、三身份队列（`goal` / `task` / `approval`）、三张调用日志和向量索引均已接入数据库；人工章节编辑与状态变更直接保存，不创建审批，审批链仅用于 AI 流程。

## 领域分组

- **小说与写作**：`novel`、`volume`、`chapter`、`chapter_volume`、`chapter_previous`
- **世界观设定**：`level`、`node_type`、`node`、`chapter_node_relation`
- **校验规则**：`validation_rule`、`chapter_rule_relation`
- **模型接入**：`provider`、`provider_credential`、`provider_model`
- **工作台配置**：`workspace_setting`、`model_pool`
- **向量索引**：`chapter_embedding`、`node_embedding`
- **工作流与审计**：`goal`、`task`、`approval`、`planner_call_log`、`worker_call_log`、`checker_call_log`

## ER 图

```mermaid
erDiagram

    %% =========================================================
    %% 一、小说与写作
    %% =========================================================

    %% 小说是项目聚合根；Project 在运行时由 novel 映射。
    NOVEL {
        int id PK "自增主键"
        varchar external_id "接口使用的稳定业务 ID，唯一"
        varchar title "小说标题，非空"
        text cover_url "封面地址，可空"
        varchar cover "封面色机器码，默认 amber"
        text summary "作品梗概，可空"
        varchar genre "自由文本题材，可空"
        jsonb tags "标签数组，默认 []"
        jsonb meta "扩展元数据，默认 {}"
        varchar status "项目状态，默认 draft"
        int target_words "目标字数，默认 0"
        int word_count "已写字数，默认 0"
        int chapter_count "章节数量，默认 0"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 卷属于一部小说；小说内卷标题唯一，并按 sort_order 排序。
    VOLUME {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar title "卷名，非空；与 novel_id 联合唯一"
        text description "卷简介，可空"
        varchar status "planned / writing / completed"
        int sort_order "卷排序，默认 0；1024 间隔插入"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 章节直接归属小说；卷通过 chapter_volume 关联，不在 chapter 上直接存 volume_id。
    CHAPTER {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar title "章节标题，非空"
        text summary "章节摘要，默认空字符串"
        text content "正文内容，默认空字符串"
        varchar status "canon / draft / review / planned"
        int word_count "字数，>= 0"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 章节与卷的连接表；一章只能挂一个卷，连接表保存卷内章节排序。
    CHAPTER_VOLUME {
        int novel_id FK "统一小说归属；与 chapter_id/volume_id 组成复合外键"
        int chapter_id PK, FK "章节；删除章节时级联"
        int volume_id PK, FK "卷；删除卷时限制"
        int sort_order "卷内章节排序，>= 0；1024 间隔插入"
        timestamp created_at "创建时间"
    }

    %% 只保存手动选择的其他前文章节；直接上一章由章节顺序派生，不写入本表。
    CHAPTER_PREVIOUS {
        int novel_id FK "统一小说归属"
        int chapter_id PK, FK "当前章节；删除时级联"
        int previous_chapter_id PK, FK "手动关联的前文章节；删除时级联"
        timestamp created_at "创建时间"
    }

    %% =========================================================
    %% 二、世界观设定
    %% =========================================================

    %% 层级用于节点分类；同一小说内 level 数值唯一。
    LEVEL {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar name "层级名称，非空"
        text description "层级说明，可空"
        int level "层级数值；与 novel_id 联合唯一"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 节点类型属于小说；type 是机器 key，仅允许小写字母和数字。
    NODE_TYPE {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar type "类型 key；小说内唯一，格式 ^[a-z0-9]+$"
        varchar name "类型显示名，非空"
        text description "类型说明，可空"
        varchar icon "图标名，可空"
        varchar color "语义色，可空"
        jsonb fields "字段定义数组，默认 []"
        int sort_order "类型排序，默认 0；1024 间隔插入"
        jsonb meta "扩展元数据，默认 {}"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 节点同时归属小说、节点类型和层级；删除类型或层级时限制删除。
    NODE {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        int node_type_id FK "节点类型，删除类型时限制"
        int level_id FK "层级，删除层级时限制"
        varchar name "节点名称，非空"
        text description "节点说明，可空"
        jsonb data "节点自定义字段值，默认 {}"
        jsonb meta "扩展元数据，默认 {}"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 章节与世界经济设定节点的多对多关联。
    CHAPTER_NODE_RELATION {
        int novel_id FK "统一小说归属"
        int chapter_id PK, FK "章节；删除章节时级联"
        int node_id PK, FK "节点；删除节点时级联"
        varchar relation "关系标签，默认 关联"
        text note "关联说明，默认空字符串"
        timestamp created_at "创建时间"
    }

    %% =========================================================
    %% 三、校验规则
    %% =========================================================

    %% 规则属于小说；severity 用于 AI 审批结果的分类，不是数据库约束。
    VALIDATION_RULE {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar name "规则名称，非空"
        text description "规则说明，默认空字符串"
        text instruction "给 AI 的判定指令，非空"
        varchar severity "blocker / warning / suggestion"
        boolean enabled "规则默认启用状态，默认 true"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 章节规则关联：显式记录章节对规则开关的覆盖；未记录时继承规则默认值。
    CHAPTER_RULE_RELATION {
        int novel_id FK "统一小说归属"
        int chapter_id PK, FK "章节；删除章节时级联"
        int rule_id PK, FK "校验规则；删除规则时级联"
        boolean enabled "章节级覆盖开关，默认 true"
        timestamp created_at "创建时间"
    }

    %% =========================================================
    %% 四、模型接入
    %% =========================================================

    %% Provider 配置；id 使用业务字符串 ID，而非自增整数。
    PROVIDER {
        varchar id PK "Provider 业务 ID"
        varchar name "Provider 名称，非空"
        varchar protocol "openai / anthropic / ollama / openrouter"
        text base_url "接口 Base URL，非空"
        varchar status "connected / configured / unconfigured"
        varchar key_hint "密钥掩码，仅用于展示"
        timestamp last_synced_at "最近一次模型同步时间，可空"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 密钥单独存放，和 Provider 是一对零或一；数据库只保存应用层 AES-256-GCM 密文。
    PROVIDER_CREDENTIAL {
        varchar provider_id PK, FK "Provider；删除 Provider 时级联"
        text api_key_ciphertext "API Key 密文（Base64）"
        varchar api_key_iv "AES-GCM IV（Base64）"
        varchar api_key_auth_tag "AES-GCM 认证标签（Base64）"
        int key_version "主密钥版本，默认 1"
        timestamp updated_at "密钥更新时间"
    }

    %% Provider 同步得到的模型目录；与 Provider 是一对多，模型 ID 只在 Provider 内唯一。
    PROVIDER_MODEL {
        varchar provider_id PK, FK "Provider；删除 Provider 时级联"
        varchar model_id PK "Provider 返回的模型 ID"
        varchar name "模型显示名，非空"
        varchar context_window "上下文窗口展示值，默认 —"
        varchar max_output "最大输出展示值，默认 —"
        jsonb caps "能力标签数组，默认 []"
        varchar price "价格或来源展示值，默认 —"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% =========================================================
    %% 五、向量索引
    %% =========================================================

    %% 章节向量索引；通过 chapter_id + novel_id 复合外键关联章节，不绑定 Provider/模型。
    CHAPTER_EMBEDDING {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        int chapter_id FK "所属章节；与 novel_id 组成复合外键"
        int chunk_index "章节内分块序号，>= 0；与 chapter_id 联合唯一"
        varchar title "章节标题，用于检索结果展示"
        text chunk_text "分块文本"
        varchar chunk_hash "分块内容 SHA-256"
        varchar source_hash "完整来源文本 SHA-256"
        vector embedding "pgvector 向量，固定 1024 维"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 节点向量索引；通过 node_id + novel_id 复合外键关联节点，不绑定 Provider/模型。
    NODE_EMBEDDING {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        int node_id FK "所属节点；与 novel_id 组成复合外键"
        int chunk_index "节点内分块序号，>= 0；与 node_id 联合唯一"
        varchar title "节点名称，用于检索结果展示"
        text chunk_text "分块文本"
        varchar chunk_hash "分块内容 SHA-256"
        varchar source_hash "完整来源文本 SHA-256"
        vector embedding "pgvector 向量，固定 1024 维"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% =========================================================
    %% 六、工作台配置
    %% =========================================================

    %% 工作台全局单行设置；id 固定为 default。
    WORKSPACE_SETTING {
        varchar id PK "固定为 default"
        varchar default_genre "新建作品默认题材，自由文本，默认 东方悬疑"
        int default_target_words "新建作品默认目标字数，默认 200000，> 0"
        int task_refresh_seconds "任务/审批轮询间隔秒数，1..60，默认 5"
        varchar embedding_provider_model "全局唯一 Embedding 模型标识（providerId:modelId），可空"
        timestamp updated_at "更新时间"
    }

    %% 全局模型池；按 planner/worker/checker 三个池配置模型与副本数，与作品无关。
    MODEL_POOL {
        varchar id PK "模型池条目业务 ID"
        varchar role "角色池：planner / worker / checker"
        varchar provider_model "模型标识 providerId:modelId；同池内唯一"
        int scale "副本数 1..16，默认 1"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% =========================================================
    %% 七、工作流与审计
    %% =========================================================

    %% 工单由用户提交进入规划队列，由 planner 池中任意可用模型领取处理。
    GOAL {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar title "工单标题，非空"
        text description "工单描述，非空"
        int chapter_id FK "关联章节，可空；章节删除时置空"
        varchar status "queued / running / blocked / paused / cancelled / done / failed"
        text summary "规划摘要，默认空字符串"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 任务可由 planner 产出或从章节页直接创建、worker 池领取；可选归属工单或直接绑定章节。
    TASK {
        varchar id PK "任务业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        int goal_id FK "所属工单，可空；与 novel_id 组成复合外键，删除工单时限制"
        int chapter_id FK "关联章节，可空；与 novel_id 组成复合外键，删除章节由服务层清空"
        varchar title "任务标题，非空"
        varchar status "queued / running / blocked / paused / cancelled / done / failed"
        int progress "进度 0..100，可空"
        text brief "交接简报，默认空字符串"
        text summary "执行摘要，默认空字符串"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 审批由 task 产出、checker 池检查；检查通过后进入用户审批队列。
    APPROVAL {
        varchar id PK "审批业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar task_id FK "所属任务；任务删除时级联"
        varchar kind "chapter_submit（仅章节文本提交需要审批）"
        varchar title "审批标题，非空"
        text description "审批说明，默认空字符串"
        varchar source "审批来源，默认空字符串"
        varchar risk "low / medium / high，默认 low"
        text evidence "证据摘录，默认空字符串"
        jsonb diff "章节审查版本依据数组，默认 []"
        varchar status "queued / running / blocked / changes_requested / pending / approved / rejected"
        text review "检查意见，默认空字符串"
        timestamp checked_at "检查完成时间，可空"
        timestamp created_at "创建时间"
        timestamp decided_at "用户审批时间，可空"
        timestamp updated_at "更新时间"
    }

    %% 规划者调用日志；通过 (novel_id, goal_id) 绑定工单，模型引用删除时置空。
    PLANNER_CALL_LOG {
        varchar id PK "日志业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        int goal_id FK "所属工单；与 novel_id 组成复合外键，级联删除"
        varchar model "模型展示快照，非空"
        varchar provider_id "模型 Provider，可空；与 model_id 同时为空或非空"
        varchar model_id "模型 ID，可空"
        int input_tokens "输入 token 数，>= 0"
        int output_tokens "输出 token 数，>= 0"
        int latency_ms "调用耗时毫秒，>= 0"
        boolean success "是否成功，默认 true"
        timestamp created_at "调用时间"
    }

    %% 执行者调用日志；绑定任务，任务删除时级联。
    WORKER_CALL_LOG {
        varchar id PK "日志业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar task_id FK "所属任务；任务删除时级联"
        varchar model "模型展示快照，非空"
        varchar provider_id "模型 Provider，可空；与 model_id 同时为空或非空"
        varchar model_id "模型 ID，可空"
        int input_tokens "输入 token 数，>= 0"
        int output_tokens "输出 token 数，>= 0"
        int latency_ms "调用耗时毫秒，>= 0"
        boolean success "是否成功，默认 true"
        timestamp created_at "调用时间"
    }

    %% 检查者调用日志；绑定审批，审批删除时级联。
    CHECKER_CALL_LOG {
        varchar id PK "日志业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar approval_id FK "所属审批；审批删除时级联"
        varchar model "模型展示快照，非空"
        varchar provider_id "模型 Provider，可空；与 model_id 同时为空或非空"
        varchar model_id "模型 ID，可空"
        int input_tokens "输入 token 数，>= 0"
        int output_tokens "输出 token 数，>= 0"
        int latency_ms "调用耗时毫秒，>= 0"
        boolean success "是否成功，默认 true"
        timestamp created_at "调用时间"
    }

    %% =========================================================
    %% 关系
    %% =========================================================

    NOVEL ||--o{ VOLUME : "拥有分卷"
    NOVEL ||--o{ CHAPTER : "拥有章节"
    NOVEL ||--o{ CHAPTER_VOLUME : "统一章节卷归属"
    NOVEL ||--o{ CHAPTER_PREVIOUS : "统一前文归属"
    CHAPTER ||--o{ CHAPTER_VOLUME : "章节归卷"
    VOLUME ||--o{ CHAPTER_VOLUME : "卷内章节"
    CHAPTER ||--o{ CHAPTER_PREVIOUS : "当前章节"
    CHAPTER ||--o{ CHAPTER_PREVIOUS : "前文章节"

    NOVEL ||--o{ LEVEL : "定义层级"
    NOVEL ||--o{ NODE_TYPE : "定义节点类型"
    NOVEL ||--o{ NODE : "拥有节点"
    NODE_TYPE ||--o{ NODE : "节点归类"
    LEVEL ||--o{ NODE : "节点定级"
    CHAPTER ||--o{ CHAPTER_NODE_RELATION : "章节关联节点"
    NODE ||--o{ CHAPTER_NODE_RELATION : "节点被引用"

    NOVEL ||--o{ VALIDATION_RULE : "定义校验规则"
    NOVEL ||--o{ CHAPTER_NODE_RELATION : "统一节点关联归属"
    NOVEL ||--o{ CHAPTER_RULE_RELATION : "统一规则关联归属"
    CHAPTER ||--o{ CHAPTER_RULE_RELATION : "章节应用规则"
    VALIDATION_RULE ||--o{ CHAPTER_RULE_RELATION : "规则被应用"

    PROVIDER ||--o| PROVIDER_CREDENTIAL : "保存密钥"
    PROVIDER ||--o{ PROVIDER_MODEL : "同步模型"
    PROVIDER_MODEL ||--o{ PLANNER_CALL_LOG : "可空模型引用"
    PROVIDER_MODEL ||--o{ WORKER_CALL_LOG : "可空模型引用"
    PROVIDER_MODEL ||--o{ CHECKER_CALL_LOG : "可空模型引用"
    NOVEL ||--o{ CHAPTER_EMBEDDING : "拥有章节向量索引"
    NOVEL ||--o{ NODE_EMBEDDING : "拥有节点向量索引"
    CHAPTER ||--o{ CHAPTER_EMBEDDING : "章节分块"
    NODE ||--o{ NODE_EMBEDDING : "节点分块"
    NOVEL ||--o{ GOAL : "拥有工单"
    CHAPTER ||--o{ GOAL : "关联章节"
    NOVEL ||--o{ TASK : "拥有任务"
    GOAL ||--o{ TASK : "规划出任务"
    CHAPTER ||--o{ TASK : "关联章节"
    NOVEL ||--o{ APPROVAL : "拥有审批"
    TASK ||--o{ APPROVAL : "产出审批"
    NOVEL ||--o{ PLANNER_CALL_LOG : "拥有规划日志"
    GOAL ||--o{ PLANNER_CALL_LOG : "产生规划日志"
    NOVEL ||--o{ WORKER_CALL_LOG : "拥有执行日志"
    TASK ||--o{ WORKER_CALL_LOG : "产生执行日志"
    NOVEL ||--o{ CHECKER_CALL_LOG : "拥有检查日志"
    APPROVAL ||--o{ CHECKER_CALL_LOG : "产生检查日志"
```

## 关系注释

| 关系 | 外键 | 基数 | 删除行为 | 业务说明 |
| --- | --- | --- | --- | --- |
| `novel` → `volume` | `volume.novel_id` | 1:N | 级联 | 一部小说可有多卷；卷标题在小说内唯一 |
| `novel` → `chapter` | `chapter.novel_id` | 1:N | 级联 | 章节必须直接归属小说，不通过卷归属 |
| `chapter` ↔ `volume` | `chapter_volume.novel_id` + `chapter_id` / `volume_id` | 1:N（章节到卷） | 章节删除级联；卷删除限制 | 连接表保存卷内章节顺序 `sort_order`；`chapter_id` 唯一，因此一章只挂一卷；复合外键保证同小说 |
| `chapter` → `chapter_previous` | `chapter_previous.novel_id` + `chapter_id` / `previous_chapter_id` | 1:N × 2 | 级联 | 当前章节与手动选择的前文章节；复合外键保证同小说；紧邻上一章不落表 |
| `novel` → `level` | `level.novel_id` | 1:N | 级联 | 小说内 `level` 数值唯一 |
| `novel` → `node_type` | `node_type.novel_id` | 1:N | 级联 | 小说内节点类型 `type` 唯一 |
| `novel` → `node` | `node.novel_id` | 1:N | 级联 | 节点同时归属小说、类型和层级 |
| `node_type` → `node` | `(novel_id, node_type_id)` 复合外键 | 1:N | 限制 | 删除被节点使用的类型会被阻止；节点类型必须与节点同小说 |
| `level` → `node` | `(novel_id, level_id)` 复合外键 | 1:N | 限制 | 删除被节点使用的层级会被阻止；层级必须与节点同小说 |
| `chapter` ↔ `node` | `chapter_node_relation.novel_id` + `chapter_id` / `node_id` | N:M | 两边均级联 | 记录章节与世界观节点的关系标签和说明；复合外键保证同小说 |
| `novel` → `validation_rule` | `validation_rule.novel_id` | 1:N | 级联 | 规则属于小说，用于 AI 审批 |
| `chapter` ↔ `validation_rule` | `chapter_rule_relation.novel_id` + `chapter_id` / `rule_id` | N:M | 两边均级联 | 记录章节级启用覆盖；未记录则继承规则默认开关；复合外键保证同小说 |
| `provider` → `provider_credential` | `provider_credential.provider_id` | 1:0..1 | 级联 | 密钥以 AES-256-GCM 密文单独存放；主密钥来自 `PROVIDER_ENCRYPTION_KEY` |
| `provider` → `provider_model` | `provider_model.provider_id` | 1:N | 级联 | 同步得到的模型目录；模型 ID 以 Provider 内唯一 |
| `novel` → `chapter_embedding` | `chapter_embedding.novel_id` | 1:N | 级联 | 小说下的章节向量分块 |
| `novel` → `node_embedding` | `node_embedding.novel_id` | 1:N | 级联 | 小说下的节点向量分块 |
| `chapter` → `chapter_embedding` | `(novel_id, chapter_id)` 复合外键 | 1:N | 章节删除级联 | 章节分块；保证向量来源与小说一致 |
| `node` → `node_embedding` | `(novel_id, node_id)` 复合外键 | 1:N | 节点删除级联 | 节点分块；保证向量来源与小说一致 |
| `novel` → `goal` | `goal.novel_id` | 1:N | 级联 | 工单归属作品；`(novel_id, id)` 唯一用于下游复合外键 |
| `chapter` → `goal` | `(novel_id, chapter_id)` 复合外键 | 1:N | 服务层置空 | 工单可选关联同作品章节；复合外键保证同作品，删除章节前服务层显式清空 `chapter_id`，工单保留 |
| `novel` → `task` | `task.novel_id` | 1:N | 级联 | 任务归属作品 |
| `goal` → `task` | `(novel_id, goal_id)` 复合外键 | 1:N | 限制 | 任务可选归属同作品工单；删除工单受 `RESTRICT` 限制，删除作品时由服务层先删任务再删作品 |
| `chapter` → `task` | `(novel_id, chapter_id)` 复合外键 | 1:N | 服务层置空 | 任务可选直接关联同作品章节；删除章节前服务层显式清空 `chapter_id`，任务保留 |
| `novel` → `approval` | `approval.novel_id` | 1:N | 级联 | 审批归属作品；`diff` 保存字段变更快照 |
| `task` → `approval` | `(novel_id, task_id)` 复合外键 | 1:N | 级联 | 检查对象来自同作品任务；任务删除时级联清理审批 |
| `novel` → `planner_call_log` | `planner_call_log.novel_id` | 1:N | 级联 | 规划调用日志归属作品 |
| `goal` → `planner_call_log` | `(novel_id, goal_id)` 复合外键 | 1:N | 级联 | 规划调用日志绑定工单 |
| `novel` → `worker_call_log` | `worker_call_log.novel_id` | 1:N | 级联 | 执行调用日志归属作品 |
| `task` → `worker_call_log` | `worker_call_log.task_id` | 1:N | 级联 | 执行调用日志绑定任务 |
| `novel` → `checker_call_log` | `checker_call_log.novel_id` | 1:N | 级联 | 检查调用日志归属作品 |
| `approval` → `checker_call_log` | `checker_call_log.approval_id` | 1:N | 级联 | 检查调用日志绑定审批 |
| `provider_model` → `planner_call_log` / `worker_call_log` / `checker_call_log` | 可空 `(provider_id, model_id)` 复合外键 | 1:N | 置空 | 结构化模型引用；模型删除后保留 `model` 展示快照 |

## 关键约束与注释

- **小说聚合**：`novel` 是写作项目的根实体；`volume`、`chapter`、`level`、`node_type`、`node`、`validation_rule` 的 `novel_id` 都使用级联删除。
- **章节与卷**：`chapter` 只有 `novel_id`，没有 `volume_id`；章节通过 `chapter_volume` 间接归卷。连接表主键是 `(chapter_id, volume_id)`，并增加了 `UNIQUE(chapter_id)`，因此**一章只能属于一卷**。
- **跨小说一致性**：`node` 通过 `(novel_id, node_type_id)`、`(novel_id, level_id)` 复合外键绑定类型与层级；`chapter_volume`、`chapter_node_relation`、`chapter_rule_relation`、`chapter_previous`、`chapter_embedding`、`node_embedding`、`goal`（`chapter_id`）、`task`（`chapter_id`）、`approval`（`task_id`）均带 `novel_id`，通过复合外键约束关联实体属于同一部小说。`goal` 与 `task` 的章节引用因 `novel_id` 非空不能使用整行 `SET NULL`，采用 `NO ACTION` 并在删除章节事务中先清空对应 `chapter_id`。
- **前文关系**：`chapter_previous` 仅保存手动选择的其他前文章节；紧邻上一章按章节顺序由应用派生，不写入表中，并有 `chapter_id <> previous_chapter_id` 防止自引用。
- **前文顺序**：前文列表按章节阅读顺序展示，不保存自定义排序字段；如果以后允许调整前文顺序，再增加 `sort_order`。
- **层级删除**：`node` 到层级的复合外键使用 `RESTRICT`；删除层级时由服务层在事务中先删除该层级节点，再删除层级，保留当前界面的“删除层级同时删除节点”语义，同时防止直接误删。
- **节点字段**：`node_type.fields` 和 `node.data` 都使用 JSONB。字段结构由应用层校验，数据库只保证 JSON 形态和默认值。
- **校验规则**：`validation_rule.enabled` 是规则默认启用状态；`chapter_rule_relation.enabled` 是章节级覆盖。规则 `severity` 只允许 `blocker`、`warning`、`suggestion`。
- **Provider 与密钥**：Provider 与密钥一对零或一；`provider_credential` 保存 AES-256-GCM 密文、IV、认证标签和密钥版本，主密钥来自环境变量 `PROVIDER_ENCRYPTION_KEY`，接口只返回 `keyHint`。
- **模型与调用日志**：`provider_model` 主键为 `(provider_id, model_id)`，模型 API 对外使用 `provider_id:model_id` 作为全局模型标识；`workspace_setting.embedding_provider_model` 与 `model_pool.provider_model` 保存该标识字符串（不设外键，由应用层校验并清理）。`planner_call_log` / `worker_call_log` / `checker_call_log` 同时保存模型展示快照 `model` 与可空的 `(provider_id, model_id)` 复合外键，模型删除时外键置空但快照保留。
- **工作台配置**：`workspace_setting` 为单行表（`id = 'default'`），保存新建作品默认题材/目标字数、任务轮询间隔和全局唯一 Embedding 模型；`model_pool` 按 `planner` / `worker` / `checker` 三个角色池配置模型与副本数（`scale` 1–16），`(role, provider_model)` 唯一，独立于作品。
- **向量索引**：`chapter_embedding.embedding` 和 `node_embedding.embedding` 使用 pgvector `vector(1024)`；需要 PostgreSQL `vector` 扩展，`0003` 迁移已在开头创建该扩展。两张表分别通过 `(novel_id, chapter_id)` 和 `(novel_id, node_id)` 复合外键级联到章节/节点，不再保存 `provider_id` / `model_id`；唯一约束为 `(chapter_id, chunk_index)` / `(node_id, chunk_index)`，并各自建立基于 `vector_cosine_ops` 的 HNSW 索引。
- **入参检查**：`provider.protocol` 限定为 `openai`、`anthropic`、`ollama`、`openrouter`；`provider.status` 限定为 `connected`、`configured`、`unconfigured`。
- **枚举与非负约束**：`novel.status`、`novel.cover`、`node_type.color` 已加枚举 check；`novel.genre` 与 `workspace_setting.default_genre` 为自由文本（最长 50），直接以填写内容存储与展示，不再有题材枚举 check。`novel` 的目标字数/字数/章节数、`volume.sort_order`、`node_type.sort_order`、`goal`/`task`/`approval` 状态与进度、三张调用日志的 token/耗时已加对应 check。
- **工作流队列**：`goal` 为规划队列（`status` 默认 `queued`），`task` 为任务队列（默认 `queued`，可通过 `task_novel_goal_fk` 归属工单且删除工单受 `RESTRICT`，也可由章节页「生成草稿」直接创建并通过 `task_novel_chapter_fk` 绑定章节），`approval` 为检查队列与用户审批队列（检查状态 `queued/running/blocked/changes_requested`，检查通过进入 `pending`，用户决定为 `approved/rejected`）。人工编辑章节与切换状态直接写入 `chapter`，不创建审批；仅 AI 流程写入这三张表。
- **删除作品**：`deleteNovel` 在事务中先删除该作品的任务、`chapter_volume` 与 `node`（规避 `RESTRICT` 外键），再删除 `novel`，其余关联数据通过级联清理。

## sort_order 策略

卷、卷内章节和节点类型统一采用以下排序策略：

- 排序值使用步长 `1024`，初始或末尾追加取 `当前最大值 + 1024`。
- 显式上移/下移时，在事务内按组加 advisory lock，把该组按新顺序重排为 `1024、2048、3072…`。
- 同组唯一约束存在，因此重排使用“临时偏移 → 最终值”的两阶段更新，避免唯一约束冲突。
- 作品域 API 已直接读写数据库：`Volume.sortOrder` 对应 `volume.sort_order`，`Chapter.sortOrder` 是 `chapter_volume.sort_order` 的映射，`NodeType.sortOrder` 对应 `node_type.sort_order`。

## 向量化与检索

- 工作台设置 → 向量化选择全局唯一的 Embedding 模型（存入 `workspace_setting.embedding_provider_model`），只能选择带 `Embedding` 能力的模型；预置独立 Provider「BGE-M3 API」，协议为 OpenAI 兼容，模型为 `BAAI/bge-m3`，固定输出 1024 维向量。
- 索引对象为章节与节点。章节按标题、摘要、正文分块；节点按名称、说明和 `data` 分块；分块使用内容 hash 复用已有向量，保存后自动增量刷新，并支持手动全量重建。
- 语义检索按作品检索章节与节点；章节编辑页的「召回」标签使用当前章节标题、摘要和正文，只召回此前章节与该项目节点，排除当前章节。
- 向量记录直接读写 pgvector 表：章节映射到 `chapter_embedding`，节点映射到 `node_embedding`；来源章节/节点、当前 Embedding Provider 模型和密钥均从数据库解析。检索使用 `embedding <=> query` 的数据库端余弦距离查询。切换向量化模型、修改当前向量化 Provider 的 Base URL/协议或移除模型的 Embedding 能力会清理受影响索引，需要重新重建。
- 分块写入与来源删除通过数据库外键级联保持一致：章节或节点删除时对应向量自动清理；重建索引会替换该作品的旧向量。

## 工作流与审计表

`Project` 已由 `novel` 映射，`DashboardData`、章节召回结果等属于派生数据，不需要单独建表。工作流相关的 6 张表均通过队列仓储与接口读写；人工章节编辑与状态变更不走审批。

| 表 | 用途 | 主要关系 | 说明 |
| --- | --- | --- | --- |
| `goal` | 规划队列（工单） | `novel_id` → `novel.id`；`(novel_id, chapter_id)` → `chapter`（可空，NO ACTION + 服务层置空） | 用户新建/编辑工单直接进入 `queued` 队列，由 planner 池领取；保存状态与规划摘要 |
| `task` | 任务队列 | `novel_id` → `novel.id`；`(novel_id, goal_id)` → `goal`（可空，RESTRICT）；`(novel_id, chapter_id)` → `chapter`（可空，NO ACTION + 服务层置空） | 标题、状态、进度、交接简报 `brief`、执行摘要 `summary`、创建/更新时间；可由工单拆解或章节页直接创建；保存交接摘要 |
| `approval` | 检查队列 / 用户审批队列 | `novel_id` → `novel.id`；`(novel_id, task_id)` → `task`（级联） | 类型（仅 `chapter_submit`）、标题、来源、风险、证据、章节版本依据 `diff` JSONB、检查状态与 `review`、`checked_at`、用户决定状态与 `decided_at` |
| `planner_call_log` | 规划者调用日志 | `novel_id` → `novel.id`；`(novel_id, goal_id)` → `goal`（级联）；可空 `(provider_id, model_id)` → `provider_model`（置空） | 模型展示快照、输入/输出 token、耗时、成功标记、调用时间 |
| `worker_call_log` | 执行者调用日志 | `novel_id` → `novel.id`；`task_id` → `task.id`（级联）；可空 `(provider_id, model_id)` → `provider_model`（置空） | 同上 |
| `checker_call_log` | 检查者调用日志 | `novel_id` → `novel.id`；`approval_id` → `approval.id`（级联）；可空 `(provider_id, model_id)` → `provider_model`（置空） | 同上 |

## 已定义表的主要逻辑缺口

已定义表的结构与人工流程已闭环；章节页「生成草稿」已接入独立任务队列，AI 执行侧的依据校验规则判定以及任务租约/重试/幂等等健壮性能力仍需后续实现。

## 3NF 策略

采用以下原则：**完整性优先、控制推导深度、避免多余缓存、区分高频与低频数据**。

- 完整性优先：保留关联表上的 `novel_id` 和复合外键，接受这部分完整性冗余。
- 控制推导深度：保留 `chapter.novel_id`、`node.novel_id` 这类直接归属键，避免为了取值经过多层关联推导。
- 高频读取的统计缓存保留：`novel.word_count`、`novel.chapter_count`、`chapter.word_count`。
- 高频按小说过滤的归属键保留：`chapter.novel_id`、`node.novel_id`。
- `provider.key_hint` 作为密钥展示缓存保留，避免 Provider 列表每次读取密钥。
- `chapter_embedding` / `node_embedding` 作为显式物化向量索引缓存，允许保存 `novel_id`、标题、分块文本和 hash；向量索引不是业务源数据。
- 三张调用日志的 `model` 作为调用时的展示快照保留；结构化模型引用放在可空的 `(provider_id, model_id)` 复合外键中，模型删除后仍可展示历史记录。
- 关联表上的 `novel_id`（`chapter_volume`、`chapter_node_relation`、`chapter_rule_relation`、`chapter_previous`）是为了复合外键完整性保留的受控冗余；它不是高频读取缓存，而是明确接受的 3NF 例外。
- 低频数据不额外缓存：低频读取的归属信息优先从源表查询；除上述例外，新增字段应直接依赖主键或候选键。

统计缓存仍需要在写入章节内容或增删章节时由服务层事务维护，避免缓存漂移。

服务端另对高频读取的准静态配置数据做进程内缓存：按作品缓存 `node_type`、`level`、`validation_rule` 列表及其字段定义，供 API 与 Action Service 共享读取；缓存默认 TTL 60 秒，并在对应仓储写入事务提交后显式失效（含节点类型排序与作品删除）。缓存仅存于单进程内存，多进程部署时以 TTL 作为跨进程一致性上限。

## 索引与唯一键速览

- `volume`：`UNIQUE(novel_id, title)`；`UNIQUE(novel_id, sort_order)`；`UNIQUE(novel_id, id)`（复合外键支持）
- `task`：`UNIQUE(novel_id, id)`（供 `approval` 复合外键引用）
- `goal`：`UNIQUE(novel_id, id)`（供 `task` / `planner_call_log` 复合外键引用）；`(novel_id, chapter_id)` 外键引用 `chapter(novel_id, id)`
- `level`：`UNIQUE(novel_id, level)`
- `node_type`：`UNIQUE(novel_id, type)`；`UNIQUE(novel_id, sort_order)`；`type` 由 `^[a-z0-9]+$` 约束
- `chapter`：`INDEX(novel_id)`
- `chapter_volume`：`PRIMARY KEY(chapter_id, volume_id)`；`UNIQUE(chapter_id)`；`UNIQUE(volume_id, sort_order)`；`UNIQUE(novel_id, chapter_id)` / `UNIQUE(novel_id, volume_id)` 复合外键支持
- `chapter_previous`：`PRIMARY KEY(chapter_id, previous_chapter_id)`；`INDEX(previous_chapter_id)`
- `node`：`INDEX(novel_id)`、`INDEX(node_type_id)`、`INDEX(level_id)`
- `chapter_node_relation`：`PRIMARY KEY(chapter_id, node_id)`；`INDEX(node_id)`
- `chapter_rule_relation`：`PRIMARY KEY(chapter_id, rule_id)`；`INDEX(rule_id)`
- `provider_model`：`PRIMARY KEY(provider_id, model_id)`；`INDEX(provider_id)`
- `workspace_setting`：`PRIMARY KEY(id)` 且固定 `default`
- `model_pool`：`UNIQUE(role, provider_model)`；`INDEX(role)`
- `goal`：`UNIQUE(novel_id, id)`；`INDEX(novel_id)`；`INDEX(chapter_id)`；`INDEX(status)`
- `task`：`INDEX(novel_id)`；`INDEX(novel_id, goal_id)`；`INDEX(novel_id, chapter_id)`；`INDEX(status, created_at)`
- `approval`：`INDEX(novel_id)`；`INDEX(task_id)`；`INDEX(status)`
- `planner_call_log`：`INDEX(novel_id)`；`INDEX(goal_id)`；`INDEX(created_at)`；`INDEX(provider_id, model_id)`
- `worker_call_log`：`INDEX(novel_id)`；`INDEX(task_id)`；`INDEX(created_at)`；`INDEX(provider_id, model_id)`
- `checker_call_log`：`INDEX(novel_id)`；`INDEX(approval_id)`；`INDEX(created_at)`；`INDEX(provider_id, model_id)`
- `chapter_embedding`：`UNIQUE(chapter_id, chunk_index)`；`INDEX(novel_id)`；HNSW `vector_cosine_ops`
- `node_embedding`：`UNIQUE(node_id, chunk_index)`；`INDEX(novel_id)`；HNSW `vector_cosine_ops`
