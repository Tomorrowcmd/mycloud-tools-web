/**
 * Web Crypto 兼容层。
 *
 * 非 HTTPS（不安全上下文，如 http://服务器IP 直接访问）下浏览器不提供 crypto.subtle，
 * 直接调用会抛 `Cannot read properties of undefined (reading 'digest')` 这类错误。
 * 本模块对摘要 / HMAC / PBKDF2 提供 crypto-js 等价回退；
 * 仅 subtle 能做的能力（如 RSA 密钥生成）通过 requireSubtle 抛出可读的 ToolError。
 */
import { ToolError } from './common'

export type DigestAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'

async function loadCryptoJs() {
  return (await import('crypto-js')).default
}

type CryptoJsModule = Awaited<ReturnType<typeof loadCryptoJs>>

const textEncoder = new TextEncoder()

export function subtleAvailable(): boolean {
  return typeof crypto !== 'undefined' && crypto.subtle != null
}

/** 仅 Web Crypto 可用的能力（RSA 等）在 insecure context 下给出明确提示 */
export function requireSubtle(feature: string): void {
  if (!subtleAvailable()) {
    throw new ToolError(
      `当前页面处于非 HTTPS（不安全）环境，浏览器未提供 Web Crypto API，无法执行「${feature}」。请改用 HTTPS 或 localhost 访问`,
    )
  }
}

function bytesToWordArray(CryptoJS: CryptoJsModule, bytes: Uint8Array) {
  const words: number[] = []
  for (let i = 0; i < bytes.length; i++) {
    const slot = i >>> 2
    const byte = bytes[i] ?? 0
    words[slot] = (words[slot] ?? 0) | (byte << (24 - (i % 4) * 8))
  }
  return CryptoJS.lib.WordArray.create(words, bytes.length)
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return bytes
}

/** SHA-1/256/384/512 摘要：优先 Web Crypto，insecure context 回退 crypto-js */
export async function digestBytes(algorithm: DigestAlgorithm, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (subtleAvailable()) {
    return new Uint8Array(await crypto.subtle.digest(algorithm, data))
  }
  const CryptoJS = await loadCryptoJs()
  const words = bytesToWordArray(CryptoJS, data)
  const hash =
    algorithm === 'SHA-1'
      ? CryptoJS.SHA1(words)
      : algorithm === 'SHA-384'
        ? CryptoJS.SHA384(words)
        : algorithm === 'SHA-512'
          ? CryptoJS.SHA512(words)
          : CryptoJS.SHA256(words)
  return hexToBytes(CryptoJS.enc.Hex.stringify(hash))
}

/** HMAC 签名：优先 Web Crypto，insecure context 回退 crypto-js */
export async function hmacBytes(
  algorithm: DigestAlgorithm,
  key: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array> {
  if (subtleAvailable()) {
    const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: algorithm }, false, ['sign'])
    return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, data))
  }
  const CryptoJS = await loadCryptoJs()
  const keyWords = bytesToWordArray(CryptoJS, key)
  const dataWords = bytesToWordArray(CryptoJS, data)
  const mac =
    algorithm === 'SHA-1'
      ? CryptoJS.HmacSHA1(dataWords, keyWords)
      : algorithm === 'SHA-384'
        ? CryptoJS.HmacSHA384(dataWords, keyWords)
        : algorithm === 'SHA-512'
          ? CryptoJS.HmacSHA512(dataWords, keyWords)
          : CryptoJS.HmacSHA256(dataWords, keyWords)
  return hexToBytes(CryptoJS.enc.Hex.stringify(mac))
}

/** PBKDF2 派生 256 bit：优先 Web Crypto，insecure context 回退 crypto-js */
export async function pbkdf2Bytes(
  password: string,
  salt: string,
  iterations: number,
  hash: 'SHA-256' | 'SHA-512',
): Promise<Uint8Array> {
  if (subtleAvailable()) {
    const key = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveBits'])
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: textEncoder.encode(salt), iterations, hash },
      key,
      256,
    )
    return new Uint8Array(bits)
  }
  const CryptoJS = await loadCryptoJs()
  const derived = CryptoJS.PBKDF2(password, salt, {
    keySize: 8, // 256 bit = 8 个 32 bit 字，与 WebCrypto deriveBits(..., 256) 一致
    iterations,
    hasher: hash === 'SHA-512' ? CryptoJS.algo.SHA512 : CryptoJS.algo.SHA256,
  })
  return hexToBytes(CryptoJS.enc.Hex.stringify(derived))
}
