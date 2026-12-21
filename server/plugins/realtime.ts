/** 服务关闭时释放实时事件监听连接。 */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('close', () => {
    closeRealtimeBridge()
  })
})
