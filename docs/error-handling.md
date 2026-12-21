# 异常抛错与展示规范

本文约定本项目什么时候抛 `createError`、什么时候抛普通 `Error`，以及前端如何展示各类错误。框架默认行为（h3 参数校验、Nitro 默认错误处理、Nuxt `error.vue`）负责兜底，不额外实现全局自定义错误处理流程。

## 服务端

### HTTP API 可预期错误

可预期的业务或 HTTP 错误使用 `createError`，用户可读文案统一放 `message`，不使用 `statusMessage` 传长文本：

```ts
throw createError({ statusCode: 404, message: '章节不存在' })
throw createError({ statusCode: 409, message: '目标仍关联任务，请先处理任务' })
```

状态码约定：

- `400`：参数或业务前置条件不满足。
- `404`：资源不存在或不属于当前作品。
- `409`：状态冲突、唯一约束冲突。
- `502`：外部 Provider、Embedding 或模型调用失败，可附带 `cause`。

`500` 保留给未处理的内部错误，不用 `createError({ statusCode: 500 })` 传递业务文案。

### 参数校验

请求体、查询参数和路由参数使用 h3 校验助手配合 Zod，由 h3 自动转换为 `400`：

- 请求体：`readValidatedBody(event, data => schema.parse(data))`
- 查询参数：`getValidatedQuery(event, data => schema.parse(data ?? {}))`
- 路径 ID：`readIdParam`、`readRouteParam`（`server/utils/validation.ts`）

不要在路由里手动 `catch` `ZodError` 再拼装错误响应。

### 内部与未知异常

数据库连接失败、写入后回读不到记录等未知内部异常，直接 `throw` 原始错误或普通 `Error`，不捕获改写，交给 Nitro 默认处理。也不要配置自定义 `nitro.errorHandler` 拦截或归一化响应。

### 非 HTTP 层

Action 实现、模型池执行器、Provider Client 等非 HTTP 上下文使用普通 `throw new Error(...)`：

- Action Service 捕获后返回 `{ ok: false, error }` 作为工具结果。
- 后台执行器自行记录日志并更新任务状态。
- Provider 测试/同步在 API 边界把外部调用异常包装为 `502`，并更新连接状态。

## 前端

### 查询失败

查询失败留在解构出的 `error`，不向上抛出到路由渲染：

- `colada.options.ts` 全局开启 `ssrCatchError: true`，SSR 预取失败不导致整页 500。
- 查询请求统一通过 `queryFetch`（`app/composables/useStudioQueries.ts`）发起，把请求错误转换为 Nuxt `createError({ statusCode, message })`，只保留状态码与可展示文案，避免 `FetchError` 无法被 payload 序列化，也避免把服务端错误详情带入页面。
- 页面和局部区域用 `InlineError` 展示紧凑错误条并保留原有页面结构，支持重试；`404` 仍使用「找不到」空状态。
- 组件通过 `const { data, error, refresh } = useXxxQuery()` 解构使用查询结果；`useQuery` 会自动发起初始请求，setup 中不调用 `refresh()`，`refresh` 只用于重试、操作后刷新或轮询。
- `InlineError` 根据解构出的 `error` 决定是否显示，不再在 setup 中把查询错误二次抛出。

### 操作失败

用户主动触发的操作（mutation）在调用处 `catch`，通过 toast 提示：

```ts
toast.add({
  title: '保存失败',
  description: getErrorMessage(error, '请稍后重试'),
  color: 'error'
})
```

`queryFetch` 仅用于查询；mutation 保持直接 `$fetch` 并在调用处处理错误。

### 错误信息提取

统一使用 `app/utils/error.ts`：

- `getErrorMessage(error, fallback)`：优先读服务端 `message`，兼容框架错误的 `statusMessage` 与 `error.message`；状态码为 `500` 时直接返回兜底文案，避免在界面暴露 SQL 等内部细节。
- `getErrorStatusCode(error)`：提取状态码，用于 `404` 空状态、`409` 冲突提示等分支。

### 最终兜底

路由级不可恢复错误由 `app/error.vue` 展示，`500` 页面使用统一文案，不展示服务端内部错误信息。`error.vue` 只作最终兜底，普通加载失败优先局部降级。
