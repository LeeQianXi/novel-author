/** 提取 Nuxt / ofetch 错误信息。 */

/** 提取错误消息，优先读取服务端返回的 message。
 * 500 表示未处理的内部错误，服务端 message 可能包含内部细节，统一返回兜底文案。
 * @param error - 未知错误
 * @param fallback - 兜底文案
 */
export function getErrorMessage(error: unknown, fallback = '请稍后重试') {
  if (error && typeof error === 'object') {
    if (getErrorStatusCode(error) === 500) {
      return fallback
    }
    if ('data' in error && error.data && typeof error.data === 'object') {
      const payload = error.data as Record<string, unknown>
      if (typeof payload.message === 'string' && payload.message.trim()) {
        return payload.message
      }
      if (typeof payload.statusMessage === 'string' && payload.statusMessage.trim()) {
        return payload.statusMessage
      }
    }
    if ('statusMessage' in error && typeof error.statusMessage === 'string' && error.statusMessage.trim()) {
      return error.statusMessage
    }
    if ('message' in error && typeof error.message === 'string' && error.message.trim()) {
      return error.message
    }
  }
  return fallback
}

/** 提取错误的 HTTP 状态码。
 * @param error - 未知错误
 */
export function getErrorStatusCode(error: unknown) {
  if (!error || typeof error !== 'object') {
    return null
  }
  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode
  }
  if ('status' in error && typeof error.status === 'number') {
    return error.status
  }
  if ('data' in error && error.data && typeof error.data === 'object') {
    const payload = error.data as Record<string, unknown>
    if (typeof payload.statusCode === 'number') {
      return payload.statusCode
    }
    if (typeof payload.status === 'number') {
      return payload.status
    }
  }
  return null
}
