import { startAgentPools } from '../utils/agentPool'

export default defineNitroPlugin((nitro) => {
  const stop = startAgentPools()
  nitro.hooks.hook('close', stop)
})
