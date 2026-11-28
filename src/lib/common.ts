import type { FieldValue } from '@/core/types'

/** run() 内部抛出的可读错误，界面会以红色提示展示 message */
export class ToolError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ToolError'
  }
}

export function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map((item) => asString(item)).join(',')
  return fallback
}

export function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
  const parsed = Number(String(value ?? '').trim())
  return Number.isFinite(parsed) ? parsed : fallback
}

export function asInt(value: unknown, fallback = 0): number {
  return Math.trunc(asNumber(value, fallback))
}

export function asBool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (value === null || value === undefined || value === '') return fallback
  if (typeof value === 'number') return value !== 0
  const text = String(value).trim().toLowerCase()
  if (['true', '1', 'yes', 'y', 'on', '是'].includes(text)) return true
  if (['false', '0', 'no', 'n', 'off', '否'].includes(text)) return false
  return fallback
}

export function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => asString(item))
  const text = asString(value).trim()
  return text ? text.split(/[\n,，;；]+/).map((item) => item.trim()).filter(Boolean) : []
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** 要求字段非空，否则抛出面向用户的错误 */
export function requireString(values: Record<string, FieldValue>, key: string, label: string): string {
  const text = asString(values[key]).trim()
  if (!text) throw new ToolError(`请填写${label}`)
  return text
}

export function requireNumber(
  values: Record<string, FieldValue>,
  key: string,
  label: string,
): number {
  const raw = values[key]
  if (raw === '' || raw === null || raw === undefined) throw new ToolError(`请填写${label}`)
  const value = asNumber(raw, Number.NaN)
  if (!Number.isFinite(value)) throw new ToolError(`${label}必须是有效数字`)
  return value
}

/** 按小数位四舍五入，规避 1.005.toFixed(2) === '1.00' 之类的浮点陷阱 */
export function round(value: number, digits = 0): number {
  if (!Number.isFinite(value)) return value
  const factor = 10 ** digits
  return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor
}

/** 定点加法，用于金额计算，避免 0.1 + 0.2 !== 0.3 */
export function addExact(a: number, b: number, digits = 8): number {
  return round(a + b, digits)
}

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return String(value)
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** 千分位分隔，保留原始小数位（不补零） */
export function thousands(value: string | number): string {
  const text = String(value).trim()
  const negative = text.startsWith('-')
  const unsigned = negative ? text.slice(1) : text
  const [intPart, decPart] = splitDecimal(unsigned)
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${grouped}${decPart === undefined ? '' : `.${decPart}`}`
}

export function splitDecimal(text: string): [string, string | undefined] {
  const dot = text.indexOf('.')
  if (dot < 0) return [text, undefined]
  return [text.slice(0, dot), text.slice(dot + 1)]
}

export async function copyText(text: string): Promise<boolean> {
  if (!text) return false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 继续走降级方案
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

/** 把任意结果值转成适合复制的纯文本 */
export function stringifyResult(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    if (value.length > 0 && typeof value[0] === 'object' && value[0] !== null) {
      return value.map((row) => JSON.stringify(row)).join('\n')
    }
    return value.map((item) => stringifyResult(item)).join('\n')
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

/** 使用 Web Crypto 的安全随机整数，范围为 [0, max) */
export function secureRandomInt(max: number): number {
  if (max <= 0) return 0
  if (max <= 1) return 0
  const limit = Math.floor(0xffffffff / max) * max
  const buffer = new Uint32Array(1)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0] ?? 0
  } while (value >= limit)
  return value % max
}

/** 从字符集中安全随机取一个字符 */
export function securePick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new ToolError('候选集合为空')
  return items[secureRandomInt(items.length)] as T
}

/** Fisher-Yates 洗牌，返回新数组 */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1)
    const tmp = result[i] as T
    result[i] = result[j] as T
    result[j] = tmp
  }
  return result
}

/** 截断过长文本，用于结果预览 */
export function truncate(text: string, max = 200): string {
  return text.length > max ? `${text.slice(0, max)}…` : text
}
