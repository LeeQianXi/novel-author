/** 启动并管理后台 Agent 池的生命周期。 */
import { startAgentPools } from '../utils/agentPool'

export default defineNitroPlugin((nitro) => {
  const stop = startAgentPools()
  // 服务关闭时停止领取任务并取消正在运行的模型调用。
  nitro.hooks.hook('close', stop)
})
