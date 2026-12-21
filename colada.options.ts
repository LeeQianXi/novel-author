import type { PiniaColadaOptions } from '@pinia/colada'

export default {
  queryOptions: {
    staleTime: 30_000,
    // SSR 预取失败时保留错误状态，由页面局部降级展示，不抛出整页错误
    ssrCatchError: true
  }
} satisfies PiniaColadaOptions
