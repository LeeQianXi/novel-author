# 墨案数据模型 ER 图

本文基于 [`server/database/schema.ts`](../server/database/schema.ts) 梳理当前 Drizzle schema，包含全部 **20 张表**。
图中使用中文注释说明字段用途；`PK` 为主键，`FK` 为外键。关系使用 Mermaid ER 语法表达，`||` 表示唯一一方，`o{` 表示零到多方，`o|` 表示零或一方。

> 渲染版图可直接打开 [`database-er.svg`](./database-er.svg) 并缩放查看。

> **当前数据库状态**：Drizzle schema 已定义 20 张表；工作流表的 `0006` 迁移已撤回，待 schema 调整完成后再应用。当前运行库仍为 17 张表，已应用 `0000` 到 `0005` 六条迁移，并通过 `pnpm db:seed` 导入作品、Provider、模型和角色绑定种子数据。作品域、Provider、模型目录、角色绑定和向量索引 API 已切换到数据库；`task`、`approval`、`call_log` 对应接口保持空返回。

## 领域分组

- **小说与写作**：`novel`、`volume`、`chapter`、`chapter_volume`、`chapter_previous`
- **世界观设定**：`level`、`node_type`、`node`、`chapter_node_relation`
- **校验规则**：`validation_rule`、`chapter_rule_relation`
- **模型接入**：`provider`、`provider_credential`、`provider_model`、`role_binding`
- **向量索引**：`chapter_embedding`、`node_embedding`
- **工作流与审计**：`task`、`approval`、`call_log`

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
        varchar genre "题材机器码，可空"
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

    %% 项目级角色模型绑定；主/备用模型使用 provider_id + model_id 复合外键。
    ROLE_BINDING {
        varchar id PK "业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar role "角色机器码；同一小说内唯一"
        varchar primary_provider_id FK "主模型 Provider"
        varchar primary_model_id FK "主模型 ID"
        varchar backup_provider_id FK "备用模型 Provider，可空"
        varchar backup_model_id FK "备用模型 ID，可空"
        text output "输出形态展示文案"
        text permission "权限说明"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 章节向量索引；通过 chapter_id + novel_id 复合外键关联章节。
    CHAPTER_EMBEDDING {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        int chapter_id FK "所属章节；与 novel_id 组成复合外键"
        int chunk_index "章节内分块序号，>= 0"
        varchar title "章节标题，用于检索结果展示"
        text chunk_text "分块文本"
        varchar chunk_hash "分块内容 SHA-256"
        varchar source_hash "完整来源文本 SHA-256"
        varchar provider_id FK "执行 Embedding 的 Provider；删除时级联"
        varchar model_id "Embedding 模型 ID"
        vector embedding "pgvector 向量，固定 1024 维"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 节点向量索引；通过 node_id + novel_id 复合外键关联节点。
    NODE_EMBEDDING {
        int id PK "自增主键"
        int novel_id FK "所属小说，删除小说时级联删除"
        int node_id FK "所属节点；与 novel_id 组成复合外键"
        int chunk_index "节点内分块序号，>= 0"
        varchar title "节点名称，用于检索结果展示"
        text chunk_text "分块文本"
        varchar chunk_hash "分块内容 SHA-256"
        varchar source_hash "完整来源文本 SHA-256"
        varchar provider_id FK "执行 Embedding 的 Provider；删除时级联"
        varchar model_id "Embedding 模型 ID"
        vector embedding "pgvector 向量，固定 1024 维"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% =========================================================
    %% 五、工作流与审计
    %% =========================================================

    %% 任务预留表：API 尚未接入；模型展示快照与可选结构化模型引用并存。
    TASK {
        varchar id PK "业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar title "任务标题，非空"
        varchar role "角色机器码"
        varchar model "模型展示快照，非空"
        varchar provider_id FK "模型 Provider，可空"
        varchar model_id FK "模型 ID，可空"
        varchar status "queued / running / blocked / done / failed"
        int progress "进度 0..100，可空"
        text summary "任务摘要，默认空字符串"
        timestamp created_at "创建时间"
        timestamp updated_at "更新时间"
    }

    %% 审批预留表：保存状态抽取、章节提交等审批建议与 diff 快照。
    APPROVAL {
        varchar id PK "业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar kind "setting_change / chapter_submit / new_node / state_extraction"
        varchar title "审批标题，非空"
        text description "审批说明"
        varchar source "审批来源"
        varchar risk "low / medium / high"
        text evidence "证据摘录"
        jsonb diff "字段变更展示数组"
        varchar status "pending / approved / rejected"
        timestamp created_at "创建时间"
        timestamp decided_at "处理时间，可空"
        timestamp updated_at "更新时间"
    }

    %% 调用日志预留表：模型调用记录，任务删除后保留日志。
    CALL_LOG {
        varchar id PK "业务 ID"
        int novel_id FK "所属小说，删除小说时级联删除"
        varchar task_id FK "关联任务，可空；任务删除时置空"
        varchar role "角色机器码"
        varchar model "模型展示快照，非空"
        varchar provider_id FK "模型 Provider，可空"
        varchar model_id FK "模型 ID，可空"
        int input_tokens "输入 token 数，>= 0"
        int output_tokens "输出 token 数，>= 0"
        int latency_ms "调用耗时毫秒，>= 0"
        boolean success "是否成功"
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
    NOVEL ||--o{ ROLE_BINDING : "配置角色"
    PROVIDER_MODEL ||--o{ ROLE_BINDING : "主模型"
    PROVIDER_MODEL ||--o{ ROLE_BINDING : "备用模型"
    NOVEL ||--o{ CHAPTER_EMBEDDING : "拥有章节向量索引"
    NOVEL ||--o{ NODE_EMBEDDING : "拥有节点向量索引"
    CHAPTER ||--o{ CHAPTER_EMBEDDING : "章节分块"
    NODE ||--o{ NODE_EMBEDDING : "节点分块"
    PROVIDER_MODEL ||--o{ CHAPTER_EMBEDDING : "模型标识"
    PROVIDER_MODEL ||--o{ NODE_EMBEDDING : "模型标识"
    NOVEL ||--o{ TASK : "拥有任务"
    NOVEL ||--o{ APPROVAL : "拥有审批"
    NOVEL ||--o{ CALL_LOG : "拥有调用日志"
    TASK ||--o{ CALL_LOG : "产生调用日志"
    PROVIDER_MODEL ||--o{ TASK : "可选模型引用"
    PROVIDER_MODEL ||--o{ CALL_LOG : "可选模型引用"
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
| `novel` → `role_binding` | `role_binding.novel_id` | 1:N | 级联 | 每个项目按角色保存主模型和备用模型；同一小说内 `role` 唯一 |
| `provider_model` → `role_binding` | 主/备用 `(provider_id, model_id)` 复合外键 | 1:N | 限制 | 角色绑定的模型必须存在于模型目录；被绑定的模型不能被 Provider 同步移除 |
| `novel` → `chapter_embedding` | `chapter_embedding.novel_id` | 1:N | 级联 | 小说下的章节向量分块 |
| `novel` → `node_embedding` | `node_embedding.novel_id` | 1:N | 级联 | 小说下的节点向量分块 |
| `chapter` → `chapter_embedding` | `(novel_id, chapter_id)` 复合外键 | 1:N | 章节删除级联 | 章节分块；保证向量来源与小说一致 |
| `node` → `node_embedding` | `(novel_id, node_id)` 复合外键 | 1:N | 节点删除级联 | 节点分块；保证向量来源与小说一致 |
| `provider_model` → `chapter_embedding` / `node_embedding` | `(provider_id, model_id)` 复合外键 | 1:N | 级联 | 向量记录绑定可用模型；删除模型时级联清理对应缓存 |
| `novel` → `task` | `task.novel_id` | 1:N | 级联 | 任务归属作品；`provider_id` / `model_id` 同时存在时绑定模型目录 |
| `novel` → `approval` | `approval.novel_id` | 1:N | 级联 | 审批归属作品；`diff` 保存字段变更快照 |
| `novel` → `call_log` | `call_log.novel_id` | 1:N | 级联 | 调用日志归属作品 |
| `task` → `call_log` | `call_log.task_id` | 1:N | 置空 | 任务删除后保留调用历史 |
| `provider_model` → `task` / `call_log` | 可选 `(provider_id, model_id)` 复合外键 | 1:N | 置空 | 结构化模型引用；模型删除后保留 `model` 展示快照 |

## 关键约束与注释

- **小说聚合**：`novel` 是写作项目的根实体；`volume`、`chapter`、`level`、`node_type`、`node`、`validation_rule` 的 `novel_id` 都使用级联删除。
- **章节与卷**：`chapter` 只有 `novel_id`，没有 `volume_id`；章节通过 `chapter_volume` 间接归卷。连接表主键是 `(chapter_id, volume_id)`，并增加了 `UNIQUE(chapter_id)`，因此**一章只能属于一卷**。
- **跨小说一致性**：`node` 通过 `(novel_id, node_type_id)`、`(novel_id, level_id)` 复合外键绑定类型与层级；`chapter_volume`、`chapter_node_relation`、`chapter_rule_relation`、`chapter_previous`、`chapter_embedding`、`node_embedding` 均带 `novel_id`，通过复合外键约束关联实体属于同一部小说。
- **前文关系**：`chapter_previous` 仅保存手动选择的其他前文章节；紧邻上一章按章节顺序由应用派生，不写入表中，并有 `chapter_id <> previous_chapter_id` 防止自引用。
- **前文顺序**：前文列表按章节阅读顺序展示，不保存自定义排序字段；如果以后允许调整前文顺序，再增加 `sort_order`。
- **层级删除**：`node` 到层级的复合外键使用 `RESTRICT`；删除层级时由服务层在事务中先删除该层级节点，再删除层级，保留当前界面的“删除层级同时删除节点”语义，同时防止直接误删。
- **节点字段**：`node_type.fields` 和 `node.data` 都使用 JSONB。字段结构由应用层校验，数据库只保证 JSON 形态和默认值。
- **校验规则**：`validation_rule.enabled` 是规则默认启用状态；`chapter_rule_relation.enabled` 是章节级覆盖。规则 `severity` 只允许 `blocker`、`warning`、`suggestion`。
- **Provider 与密钥**：Provider 与密钥一对零或一；`provider_credential` 保存 AES-256-GCM 密文、IV、认证标签和密钥版本，主密钥来自环境变量 `PROVIDER_ENCRYPTION_KEY`，接口只返回 `keyHint`。Provider 管理 API 已走数据库。
- **模型与角色绑定**：`provider_model` 主键为 `(provider_id, model_id)`，模型 API 对外使用 `provider_id:model_id` 作为全局模型标识；`role_binding` 显式保存主/备用 Provider 和模型 ID，通过复合外键保证模型身份。`task`、`call_log` 同时保存模型展示快照与可空的 Provider/模型外键；模型删除后快照仍保留历史展示。
- **向量索引**：`chapter_embedding.embedding` 和 `node_embedding.embedding` 使用 pgvector `vector(1024)`；需要 PostgreSQL `vector` 扩展，`0003` 迁移已在开头创建该扩展。两张表分别通过 `(novel_id, chapter_id)` 和 `(novel_id, node_id)` 复合外键级联到章节/节点，通过 `(provider_id, model_id)` 复合外键关联 `provider_model`（模型删除时级联清理向量），唯一约束包含 `provider_id + model_id`，并各自建立基于 `vector_cosine_ops` 的 HNSW 索引；`0003` 已执行。
- **入参检查**：`provider.protocol` 限定为 `openai`、`anthropic`、`ollama`、`openrouter`；`provider.status` 限定为 `connected`、`configured`、`unconfigured`。
- **枚举与非负约束**：`novel.status`、`novel.genre`、`node_type.color` 已加枚举 check；`novel.genre` 的持久化值是英文机器码，中文仅用于展示层。`novel` 的目标字数/字数/章节数、`volume.sort_order`、`node_type.sort_order` 已加非负 check。
- **工作流预留表**：`task`、`approval`、`call_log` 已在 schema 中建模，迁移待 schema 调整完成后重新生成；运行时 API 尚未接入，接口当前返回空数据。`ChapterInsights` 返回空结构。作品域、Provider、模型目录、角色绑定和向量索引已使用数据库。

## sort_order 策略

卷、卷内章节和节点类型统一采用以下排序策略：

- 排序值使用步长 `1024`，初始或末尾追加取 `当前最大值 + 1024`。
- 显式上移/下移时，在事务内按组加 advisory lock，把该组按新顺序重排为 `1024、2048、3072…`。
- 同组唯一约束存在，因此重排使用“临时偏移 → 最终值”的两阶段更新，避免唯一约束冲突。
- 作品域 API 已直接读写数据库：`Volume.sortOrder` 对应 `volume.sort_order`，`Chapter.sortOrder` 是 `chapter_volume.sort_order` 的映射，`NodeType.sortOrder` 对应 `node_type.sort_order`。

## 向量化与检索

- 模型管理新增「向量化」角色绑定，只能选择带 `Embedding` 能力的模型；当前预置独立 Provider「BGE-M3 API」，协议为 OpenAI 兼容，模型为 `BAAI/bge-m3`，固定输出 1024 维向量。
- 索引对象为章节与节点。章节按标题、摘要、正文分块；节点按名称、说明和 `data` 分块；分块使用内容 hash 复用已有向量，保存后自动增量刷新，并支持手动全量重建。
- 语义检索按作品检索章节与节点；章节编辑页的「召回」标签使用当前章节标题、摘要和正文，只召回此前章节与该项目节点，排除当前章节。
- 向量记录直接读写 pgvector 表：章节映射到 `chapter_embedding`，节点映射到 `node_embedding`；来源章节/节点、Provider 模型和密钥均从数据库解析。检索使用 `embedding <=> query` 的数据库端余弦距离查询。切换向量化模型、修改 Provider 的 Base URL/协议或移除模型的 Embedding 能力会清理受影响索引，需要重新重建。
- 分块写入与来源删除通过数据库外键级联保持一致：章节或节点删除时对应向量自动清理；重建索引会替换该作品的旧向量。

## 工作流与审计表

`Project` 已由 `novel` 映射，`DashboardData`、`ChapterInsights` 和章节召回结果属于派生数据，不需要单独建表。`task`、`approval`、`call_log` 已预留持久化 schema，当前 API 尚未接入，表内没有业务数据。

| 表 | 当前 API 状态 | 主要关系 | 说明 |
| --- | --- | --- | --- |
| `task` | 返回 `[]` | `novel_id` → `novel.id`；可选 `(provider_id, model_id)` → `provider_model` | 标题、角色、模型展示快照、状态、进度、摘要、创建/更新时间 |
| `approval` | 返回 `[]` | `novel_id` → `novel.id` | 类型、标题、来源、风险、证据、`diff` JSONB、状态、创建/处理时间 |
| `call_log` | 返回 `[]` | `novel_id` → `novel.id`；`task_id` → `task.id`（可空）；可选 `(provider_id, model_id)` → `provider_model` | 模型展示快照、输入/输出 token、耗时、成功标记、调用时间 |

后续接入时可在上述基础上补充章节/节点目标关联；当前不引入假设性字段。

## 已定义表的主要逻辑缺口

已定义表的逻辑/功能缺口已逐项确认并处理；`task`、`approval`、`call_log` 已有 schema，但功能接入仍需后续实现。

## 3NF 策略

采用以下原则：**完整性优先、控制推导深度、避免多余缓存、区分高频与低频数据**。

- 完整性优先：保留关联表上的 `novel_id` 和复合外键，接受这部分完整性冗余。
- 控制推导深度：保留 `chapter.novel_id`、`node.novel_id` 这类直接归属键，避免为了取值经过多层关联推导。
- 高频读取的统计缓存保留：`novel.word_count`、`novel.chapter_count`、`chapter.word_count`。
- 高频按小说过滤的归属键保留：`chapter.novel_id`、`node.novel_id`。
- `provider.key_hint` 作为密钥展示缓存保留，避免 Provider 列表每次读取密钥。
- `chapter_embedding` / `node_embedding` 作为显式物化向量索引缓存，允许保存 `novel_id`、标题、分块文本和 hash；向量索引不是业务源数据。
- `task.model` / `call_log.model` 作为调用时的展示快照保留；结构化模型引用放在可空的 `(provider_id, model_id)` 复合外键中，模型删除后仍可展示历史记录。
- 关联表上的 `novel_id`（`chapter_volume`、`chapter_node_relation`、`chapter_rule_relation`、`chapter_previous`）是为了复合外键完整性保留的受控冗余；它不是高频读取缓存，而是明确接受的 3NF 例外。
- 低频数据不额外缓存：低频读取的归属信息优先从源表查询；除上述例外，新增字段应直接依赖主键或候选键。

统计缓存仍需要在写入章节内容或增删章节时由服务层事务维护，避免缓存漂移。

## 索引与唯一键速览

- `volume`：`UNIQUE(novel_id, title)`；`UNIQUE(novel_id, sort_order)`；`UNIQUE(novel_id, id)`（复合外键支持）
- `level`：`UNIQUE(novel_id, level)`
- `node_type`：`UNIQUE(novel_id, type)`；`UNIQUE(novel_id, sort_order)`；`type` 由 `^[a-z0-9]+$` 约束
- `chapter`：`INDEX(novel_id)`
- `chapter_volume`：`PRIMARY KEY(chapter_id, volume_id)`；`UNIQUE(chapter_id)`；`UNIQUE(volume_id, sort_order)`；`UNIQUE(novel_id, chapter_id)` / `UNIQUE(novel_id, volume_id)` 复合外键支持
- `chapter_previous`：`PRIMARY KEY(chapter_id, previous_chapter_id)`；`INDEX(previous_chapter_id)`
- `node`：`INDEX(novel_id)`、`INDEX(node_type_id)`、`INDEX(level_id)`
- `chapter_node_relation`：`PRIMARY KEY(chapter_id, node_id)`；`INDEX(node_id)`
- `chapter_rule_relation`：`PRIMARY KEY(chapter_id, rule_id)`；`INDEX(rule_id)`
- `provider_model`：`PRIMARY KEY(provider_id, model_id)`；`INDEX(provider_id)`
- `task`：`INDEX(novel_id)`；`INDEX(provider_id, model_id)`
- `approval`：`INDEX(novel_id)`；`INDEX(status)`
- `call_log`：`INDEX(novel_id)`；`INDEX(task_id)`；`INDEX(created_at)`；`INDEX(provider_id, model_id)`
- `chapter_embedding`：`UNIQUE(chapter_id, chunk_index, provider_id, model_id)`；`INDEX(novel_id)`；`INDEX(provider_id, model_id)`；HNSW `vector_cosine_ops`
- `node_embedding`：`UNIQUE(node_id, chunk_index, provider_id, model_id)`；`INDEX(novel_id)`；`INDEX(provider_id, model_id)`；HNSW `vector_cosine_ops`
