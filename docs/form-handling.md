# 表单校验规范

前端所有可提交表单统一使用 Nuxt UI `UForm` + `UFormField` + Zod，不在组件里手写校验或重复 `trim()`。

## 基本写法

```vue
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'

const formSchema = z.object({
  name: z.string().trim().min(1, '请填写名称'),
  count: z.number('请输入正整数').int('请输入正整数').min(1, '请输入正整数')
})
type FormSchema = z.output<typeof formSchema>

const form = reactive<Partial<FormSchema>>({
  name: undefined,
  count: undefined
})

async function save(event: FormSubmitEvent<FormSchema>) {
  await saveMutation(event.data)
}
</script>

<template>
  <UForm
    id="example-form"
    :schema="formSchema"
    :state="form"
    @submit="save"
  >
    <UFormField
      label="名称"
      name="name"
    >
      <UInput v-model="form.name" class="w-full" />
    </UFormField>
  </UForm>
</template>
```

## 约定

- 每个可提交表单都包在 `UForm` 中，字段控件包在 `UFormField` 中，`UFormField` 的 `name` 必须与 schema 字段名一致。
- 校验规则、错误文案、`trim()` 以及不改变输入输出类型的转换都写在 Zod schema 内；`superRefine` 用于重复名、跨字段等业务校验。需要改变类型的字段（如把字符串 ID 转成数字）不要放在 schema 中，避免表单 state 与 `z.output` 不一致，改在提交处理函数里构造 payload。
- `@submit` 只在校验通过后触发，处理函数接收 `FormSubmitEvent<XxxSchema>`，直接使用 `event.data`（已按 schema 解析和转换），不再读取 reactive state 后重复 `trim()` 或手写 `if` 校验提示。
- 表单 state 统一写成 `type XxxSchema = z.output<typeof xxxSchema>` + `reactive<Partial<XxxSchema>>({ ... })`；有默认值的字段保留初始值，其余字段可用 `undefined`。提交按钮使用 `type="submit"`，在表单外时通过 `form="<UForm id>"` 关联。
- 校验失败由 `UFormField` 自动展示错误并标记输入框错误态，不再手动维护 `xxxValid` computed、`:color` 或错误文案节点。
- 字段外的操作确认（如删除确认弹窗、章节状态切换前的空正文检查）仍由操作函数处理；列表筛选、章节编辑器防抖自动保存等非提交型输入不强行套用 `UForm`。
