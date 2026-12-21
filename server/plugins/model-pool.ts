/** 启动并管理全局模型池轮询的生命周期。 */
import { startModelPool } from '../utils/modelPoolRunner'

export default defineNitroPlugin((nitro) => {
  const stop = startModelPool()
  // 服务关闭时停止领取任务并取消正在运行的模型调用。
  nitro.hooks.hook('close', stop)
})
