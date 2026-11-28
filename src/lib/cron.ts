import { ToolError } from './common'

export const MONTH_NAMES: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
}

export const DOW_NAMES: Record<string, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 }

export interface CronFields {
  minute: Set<number>
  hour: Set<number>
  dom: Set<number>
  month: Set<number>
  dow: Set<number>
  second: number | null
  parts: string[]
}

// 支持星号、步长、区间、列表与月份/星期缩写；不支持 Quartz 的 L、W、# 符号
export function parseCronField(field: string, min: number, max: number, names?: Record<string, number>): Set<number> {
  const result = new Set<number>()
  const translate = (token: string): string => {
    if (!names) return token
    const upper = token.toUpperCase()
    return names[upper] !== undefined ? String(names[upper]) : token
  }
  for (const part of field.split(',')) {
    const token = translate(part.trim())
    const stepMatch = /^(.+)\/(\d+)$/.exec(token)
    const base = stepMatch ? (stepMatch[1] ?? '*') : token
    const step = stepMatch ? Number(stepMatch[2]) : 1
    if (step <= 0) throw new ToolError(`Cron 步长必须大于 0：${field}`)

    let from = min
    let to = max
    if (base !== '*' && base !== '?') {
      const rangeMatch = /^(\d+)-(\d+)$/.exec(base)
      if (rangeMatch) {
        from = Number(rangeMatch[1])
        to = Number(rangeMatch[2])
      } else if (/^\d+$/.test(base)) {
        from = Number(base)
        to = stepMatch ? max : from
      } else {
        throw new ToolError(`无法解析的 Cron 字段：${field}`)
      }
    }
    if (from < min || to > max || from > to) throw new ToolError(`Cron 字段超出范围：${field}`)
    for (let value = from; value <= to; value += step) result.add(value)
  }
  return result
}

export function parseCron(expression: string): CronFields {
  const parts = expression.trim().split(/\s+/).filter(Boolean)
  if (parts.length !== 5 && parts.length !== 6 && parts.length !== 7) {
    throw new ToolError('Cron 表达式应为 5、6 或 7 个字段')
  }
  const offset = parts.length === 5 ? 0 : 1
  const [minute, hour, dom, month, dow] = parts.slice(offset, offset + 5)
  const secondField = offset === 1 ? (parts[0] ?? '*') : null
  const second =
    secondField === null || secondField === '*' || secondField === '?' ? null : /^\d+$/.test(secondField) ? Number(secondField) : null

  return {
    minute: parseCronField(minute ?? '*', 0, 59),
    hour: parseCronField(hour ?? '*', 0, 23),
    dom: parseCronField(dom ?? '*', 1, 31),
    month: parseCronField(month ?? '*', 1, 12, MONTH_NAMES),
    dow: parseCronField((dow ?? '*').replace(/^7$/, '0'), 0, 6, DOW_NAMES),
    second,
    parts,
  }
}

/** 以分钟粒度推算未来触发时间；秒字段为单一数值时会附加到结果上 */
export function cronNextRuns(fields: CronFields, count: number, from: Date): string[] {
  const runs: string[] = []
  const cursor = new Date(from.getTime())
  cursor.setSeconds(0, 0)
  const limit = 60 * 24 * 400
  for (let i = 0; i < limit && runs.length < count; i++) {
    cursor.setMinutes(cursor.getMinutes() + 1)
    const matches =
      fields.minute.has(cursor.getMinutes()) &&
      fields.hour.has(cursor.getHours()) &&
      fields.month.has(cursor.getMonth() + 1) &&
      (fields.dom.has(cursor.getDate()) || fields.dow.has(cursor.getDay()))
    if (!matches) continue
    const second = fields.second ?? 0
    const pad = (value: number): string => String(value).padStart(2, '0')
    runs.push(
      `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())} ${pad(cursor.getHours())}:${pad(cursor.getMinutes())}:${pad(second)}`,
    )
  }
  return runs
}

export function describeCronField(raw: string, names: Record<string, number> | undefined, unit: string): string {
  const token = raw.trim()
  if (token === '*' || token === '?') return `每${unit}`
  if (/^\*\/\d+$/.test(token)) return `每 ${token.slice(2)} ${unit}`
  if (/^\d+$/.test(token)) {
    const value = Number(token)
    const named = names ? Object.entries(names).find(([, v]) => v === value)?.[0] : undefined
    return named ? `${named}（${value}）` : `${value}`
  }
  return token
}
