/** 加解密供应方凭据。 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const KEY_VERSION = 1
const IV_LENGTH = 12
const ENV_KEY = 'PROVIDER_ENCRYPTION_KEY'

/** Encrypted 供应方 凭据的数据结构。 */
export interface EncryptedProviderCredential {
  /** 密文。 */
  ciphertext: string
  /** 初始化向量。 */
  iv: string
  /** 认证标签。 */
  authTag: string
  /** 键Version。 */
  keyVersion: number
}

/** encryption键。 */
function encryptionKey() {
  const raw = process.env[ENV_KEY]?.trim()
  if (!raw) {
    throw new Error(`${ENV_KEY} 未配置`)
  }
  const base64Key = Buffer.from(raw, 'base64')
  if (base64Key.length === 32) {
    return base64Key
  }
  const rawKey = Buffer.from(raw, 'utf8')
  if (rawKey.length === 32) {
    return rawKey
  }
  throw new Error(`${ENV_KEY} 必须是 32 字节密钥（Base64 编码或 32 字符原始密钥）`)
}

/** 加密供应方 API 键。
 * @param apiKey - API 键
 */
export function encryptProviderApiKey(apiKey: string): EncryptedProviderCredential {
  const value = apiKey.trim()
  if (!value) {
    throw new Error('API Key 不能为空')
  }
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    keyVersion: KEY_VERSION
  }
}

/** 解密供应方 API 键。
 * @param credential - 凭据
 */
export function decryptProviderApiKey(credential: EncryptedProviderCredential) {
  if (credential.keyVersion !== KEY_VERSION) {
    throw new Error(`不支持的 Provider 密钥版本：${credential.keyVersion}`)
  }
  try {
    const decipher = createDecipheriv(
      ALGORITHM,
      encryptionKey(),
      Buffer.from(credential.iv, 'base64')
    )
    decipher.setAuthTag(Buffer.from(credential.authTag, 'base64'))
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(credential.ciphertext, 'base64')),
      decipher.final()
    ])
    return plaintext.toString('utf8')
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('不支持的 Provider 密钥版本')) {
      throw error
    }
    throw new Error('Provider 密钥解密失败，请检查主密钥是否正确', { cause: error })
  }
}
