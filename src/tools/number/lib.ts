import { ToolError } from '@/lib/common'

export const UPPER_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'] as const
export const LOWER_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'] as const
export const TRADITIONAL_DIGITS = ['零', '壹', '貳', '參', '肆', '伍', '陸', '柒', '捌', '玖'] as const

const SMALL_UNITS = ['', '拾', '佰', '仟']
const BIG_UNITS = ['', '万', '亿', '万亿']

/** 金额最大支持 16 位整数（万亿级），超出后中文读法本身也不再有统一约定 */
const MAX_INTEGER_DIGITS = 16

export interface AmountOptions {
  upper?: boolean
  /** 单位用「圆」还是「元」，票据上两者都常见 */
  yuanChar?: '元' | '圆'
  /** 无角分时的结尾字 */
  zeroSuffix?: '整' | '正'
  /** 是否输出「人民币」前缀 */
  prefix?: boolean
  /** 角分为 0 时是否仍然补结尾字 */
  keepZeroSuffix?: boolean
}

export interface ParsedAmount {
  negative: boolean
  intPart: string
  decPart: string
}

/** 校验并拆分金额字符串，全程按字符串处理避免浮点精度丢失 */
export function parseAmount(input: string): ParsedAmount {
  const text = String(input ?? '').trim().replace(/[,，\s¥￥]/g, '')
  if (!text) throw new ToolError('请输入金额')

  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text)
  if (!match) throw new ToolError('金额格式不正确，例如 123.45')

  const negative = match[1] === '-'
  let intPart = (match[2] ?? '0').replace(/^0+(?=\d)/, '')
  let decPart = match[3] ?? ''

  if (intPart.length > MAX_INTEGER_DIGITS) {
    throw new ToolError(`整数部分最多 ${MAX_INTEGER_DIGITS} 位`)
  }

  // 超过 2 位小数按四舍五入到分
  if (decPart.length > 2) {
    const rounded = roundDecimalString(decPart, 2)
    if (rounded.length > 2) {
      intPart = incrementDigitString(intPart)
      decPart = rounded.slice(1)
    } else {
      decPart = rounded
    }
    if (intPart.length > MAX_INTEGER_DIGITS) {
      throw new ToolError(`整数部分最多 ${MAX_INTEGER_DIGITS} 位`)
    }
  }

  return { negative, intPart, decPart: decPart.padEnd(2, '0').slice(0, 2) }
}

/** 对小数串四舍五入到 digits 位；返回长度可能为 digits+1（表示向整数位进位） */
function roundDecimalString(dec: string, digits: number): string {
  const keep = dec.slice(0, digits).padEnd(digits, '0')
  const next = Number(dec[digits] ?? '0')
  if (next < 5) return keep
  return incrementDigitString(keep)
}

function incrementDigitString(digits: string): string {
  const result = digits.split('')
  for (let i = result.length - 1; i >= 0; i--) {
    const current = result[i] ?? '0'
    if (current === '9') {
      result[i] = '0'
    } else {
      result[i] = String(Number(current) + 1)
      return result.join('')
    }
  }
  return `1${result.join('')}`
}

/** 4 位以内的段转中文 */
function sectionToChinese(section: string, digits: readonly string[]): string {
  let out = ''
  let pendingZero = false
  for (let i = 0; i < section.length; i++) {
    const value = Number(section[i])
    const position = section.length - 1 - i
    if (value === 0) {
      pendingZero = out.length > 0
    } else {
      if (pendingZero) {
        out += digits[0]
        pendingZero = false
      }
      out += (digits[value] ?? '') + (SMALL_UNITS[position] ?? '')
    }
  }
  return out
}

/** 任意长度整数字符串转中文（不含「元」） */
export function integerToChinese(intPart: string, upper: boolean): string {
  const digits = upper ? UPPER_DIGITS : LOWER_DIGITS
  const stripped = intPart.replace(/^0+(?=\d)/, '')
  if (stripped === '0') return String(digits[0])

  const groups: string[] = []
  let rest = stripped
  while (rest.length > 4) {
    groups.unshift(rest.slice(-4))
    rest = rest.slice(0, -4)
  }
  groups.unshift(rest)

  let out = ''
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i] ?? ''
    const value = Number(group)
    const unitIndex = groups.length - 1 - i

    if (value === 0) {
      const hasNonZeroLater = groups.slice(i + 1).some((item) => Number(item) !== 0)
      if (hasNonZeroLater && out && !out.endsWith(digits[0])) out += digits[0]
      continue
    }

    // 高位段已存在、当前段不足 4 位（即有前导零）时需要补一个「零」
    if (out && value < 1000 && !out.endsWith(digits[0])) out += digits[0]

    out += sectionToChinese(group, digits) + BIG_UNITS[unitIndex]
  }

  // 小写中文习惯：开头的「一十」写作「十」
  if (!upper && out.startsWith(`${digits[1]}拾`)) {
    out = out.slice(1)
  }
  return out
}

/** 数字金额 → 中文（大写/小写）金额 */
export function amountToChinese(input: string, options: AmountOptions = {}): string {
  const upper = options.upper ?? true
  const digits = upper ? UPPER_DIGITS : LOWER_DIGITS
  const yuanChar = options.yuanChar ?? '元'
  const zeroSuffix = options.zeroSuffix ?? '整'

  const { negative, intPart, decPart } = parseAmount(input)
  const jiao = Number(decPart[0] ?? '0')
  const fen = Number(decPart[1] ?? '0')
  const prefix = options.prefix ? '人民币' : ''
  const sign = negative ? '负' : ''

  const intText = intPart === '0' ? '' : integerToChinese(intPart, upper)

  if (intText === '' && jiao === 0 && fen === 0) {
    return `${sign}${prefix}${digits[0]}${yuanChar}${zeroSuffix}`
  }

  let tail: string
  if (jiao === 0 && fen === 0) {
    tail = options.keepZeroSuffix === false ? '' : zeroSuffix
  } else if (jiao === 0) {
    // 有元位时角分之间要补「零」（壹佰零伍元零陆分）；没有元位则直接写分（伍分）
    tail = `${intText ? digits[0] : ''}${digits[fen]}分`
  } else if (fen === 0) {
    tail = `${digits[jiao]}角${zeroSuffix}`
  } else {
    tail = `${digits[jiao]}角${digits[fen]}分`
  }

  return `${sign}${prefix}${intText}${intText ? yuanChar : ''}${tail}`
}

/** 中文金额（大写或小写）→ 数字字符串 */
export function chineseAmountToNumber(input: string): string {
  const text = String(input ?? '')
    .trim()
    .replace(/[\s,，¥￥]/g, '')
  if (!text) throw new ToolError('请输入中文金额')

  const negative = /^(负|負|-)/.test(text)
  let remainder = text
    .replace(/^(负|負|-)/, '')
    .replace(/^人民币|^人民幣|^RMB/i, '')
    .replace(/[整正]/g, '')

  // 先把角、分摘出来，剩下的才是整数部分。
  // 这样「伍分」「伍角整」这类没有「元」字的写法也能正确解析。
  const jiaoMatch = /([零壹贰叁肆伍陆柒捌玖一二三四五六七八九两貳參陸])角/.exec(remainder)
  if (jiaoMatch) remainder = remainder.replace(jiaoMatch[0], '')
  const fenMatch = /([零壹贰叁肆伍陆柒捌玖一二三四五六七八九貳參陸])分/.exec(remainder)
  if (fenMatch) remainder = remainder.replace(fenMatch[0], '')

  const jiao = jiaoMatch ? digitValue(jiaoMatch[1] ?? '') : 0
  const fen = fenMatch ? digitValue(fenMatch[1] ?? '') : 0

  const integerValue = chineseIntegerToNumber(remainder.replace(/[圆圓元]/g, ''))
  const result =
    jiao === 0 && fen === 0 ? String(integerValue) : `${integerValue}.${jiao}${fen}`
  return negative ? `-${result}` : result
}

function digitValue(char: string): number {
  const upper = UPPER_DIGITS.indexOf(char as (typeof UPPER_DIGITS)[number])
  if (upper >= 0) return upper
  const lower = LOWER_DIGITS.indexOf(char as (typeof LOWER_DIGITS)[number])
  if (lower >= 0) return lower
  const traditional = TRADITIONAL_DIGITS.indexOf(char as (typeof TRADITIONAL_DIGITS)[number])
  if (traditional >= 0) return traditional
  if (char === '两' || char === '兩') return 2
  const numeric = Number(char)
  return Number.isFinite(numeric) ? numeric : 0
}

/** 中文整数（大写/小写/繁体混排均可）→ JS number */
export function chineseIntegerToNumber(input: string): number {
  const text = String(input ?? '').trim()
  if (!text) return 0

  let total = 0
  let section = 0
  let number = 0

  for (const char of text) {
    if (char === '零' || char === '〇' || char === 'O' || char === 'o') continue

    const smallUnit = smallUnitValue(char)
    if (smallUnit > 0) {
      section += (number === 0 ? 1 : number) * smallUnit
      number = 0
      continue
    }

    if (char === '万' || char === '萬') {
      section = (section + number) * 10000
      total += section
      section = 0
      number = 0
      continue
    }

    if (char === '亿' || char === '億') {
      total = (total + section + number) * 100000000
      section = 0
      number = 0
      continue
    }

    const value = digitValue(char)
    if (value > 0) {
      number = value
    } else if (!/\d/.test(char)) {
      throw new ToolError(`无法识别的字符「${char}」，请确认输入为中文金额`)
    } else {
      number = number * 10 + value
    }
  }

  return total + section + number
}

function smallUnitValue(char: string): number {
  switch (char) {
    case '十':
    case '拾':
      return 10
    case '百':
    case '佰':
      return 100
    case '千':
    case '仟':
      return 1000
    default:
      return 0
  }
}

const EN_ONES = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen',
  'Nineteen',
]
const EN_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
const EN_SCALES = ['', ' Thousand', ' Million', ' Billion', ' Trillion', ' Quadrillion']

function threeDigitsToEnglish(group: number, useAnd: boolean): string {
  const parts: string[] = []
  const hundreds = Math.floor(group / 100)
  const rest = group % 100
  if (hundreds > 0) {
    parts.push(`${EN_ONES[hundreds]} Hundred`)
    if (rest > 0 && useAnd) parts.push('and')
  }
  if (rest > 0) {
    parts.push(rest < 20 ? (EN_ONES[rest] ?? '') : compoundTens(rest))
  }
  return parts.join(' ')
}

function compoundTens(value: number): string {
  const tens = Math.floor(value / 10)
  const ones = value % 10
  const tensWord = EN_TENS[tens] ?? ''
  return ones === 0 ? tensWord : `${tensWord}-${EN_ONES[ones]}`
}

export interface EnglishAmountOptions {
  useAnd?: boolean
  uppercase?: boolean
  style?: 'plain' | 'currency'
  currencyUnit?: string
  centUnit?: string
}

/** 数字金额 → 英文金额 */
export function amountToEnglish(input: string, options: EnglishAmountOptions = {}): string {
  const { negative, intPart, decPart } = parseAmount(input)
  const useAnd = options.useAnd ?? true
  const int = BigInt(intPart)

  const groups: number[] = []
  let rest = int
  if (rest === 0n) groups.push(0)
  while (rest > 0n) {
    groups.unshift(Number(rest % 1000n))
    rest /= 1000n
  }
  if (groups.length > EN_SCALES.length) throw new ToolError('数值过大，超出英文金额支持范围')

  const words = groups
    .map((group, index) => {
      if (group === 0) return ''
      const scale = EN_SCALES[groups.length - 1 - index] ?? ''
      return `${threeDigitsToEnglish(group, useAnd)}${scale}`
    })
    .filter(Boolean)
    .join(' ')

  const jiao = Number(decPart[0] ?? '0')
  const fen = Number(decPart[1] ?? '0')
  const cents = jiao * 10 + fen

  let text: string
  if (options.style === 'currency') {
    const unit = options.currencyUnit ?? 'Dollars'
    const cent = options.centUnit ?? 'Cents'
    const intWord = words || 'Zero'
    text =
      cents === 0
        ? `${intWord} ${unit} Only`
        : `${intWord} ${unit} and ${threeDigitsToEnglish(cents, false)} ${cent}`
  } else {
    text = cents === 0 ? words || 'Zero' : `${words || 'Zero'} Point ${decimalWords(decPart)}`
  }

  const final = negative ? `Negative ${text}` : text
  return options.uppercase ? final.toUpperCase() : final
}

function decimalWords(decPart: string): string {
  return decPart
    .replace(/0+$/, '')
    .split('')
    .map((char) => EN_ONES[Number(char)] ?? '')
    .filter(Boolean)
    .join(' ')
}

const ROMAN_TABLE: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
]

export function toRoman(value: number): string {
  if (!Number.isInteger(value)) throw new ToolError('请输入整数')
  if (value <= 0) throw new ToolError('罗马数字只支持大于 0 的整数')
  if (value > 3999) throw new ToolError('标准罗马数字支持范围为 1 ~ 3999')
  let rest = value
  let out = ''
  for (const [number, symbol] of ROMAN_TABLE) {
    while (rest >= number) {
      out += symbol
      rest -= number
    }
  }
  return out
}

export function fromRoman(input: string): number {
  const text = String(input ?? '').trim().toUpperCase()
  if (!text) throw new ToolError('请输入罗马数字')
  if (!/^[MDCLXVI]+$/.test(text)) throw new ToolError('罗马数字只能包含 M D C L X V I')

  const values: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
  let total = 0
  for (let i = 0; i < text.length; i++) {
    const current = values[text[i] ?? 'I'] ?? 0
    const next = values[text[i + 1] ?? ''] ?? 0
    total += current < next ? -current : current
  }
  if (toRoman(total) !== text) throw new ToolError(`「${text}」不是规范的罗马数字写法`)
  return total
}

/** 任意 2~36 进制互转，使用 BigInt 支持超长数值 */
export function convertRadix(value: string, from: number, to: number): string {
  const text = String(value ?? '').trim().replace(/^0[xXbBoO]/, '').replace(/[_\s]/g, '')
  if (!text) throw new ToolError('请输入数值')
  if (from < 2 || from > 36 || to < 2 || to > 36) throw new ToolError('进制范围为 2 ~ 36')

  const negative = text.startsWith('-')
  const digits = negative ? text.slice(1) : text
  const valid = new RegExp(`^[0-${Math.max(0, Math.min(from - 1, 9))}${from > 10 ? `a-${letterFor(from - 1)}` : ''}]+$`, 'i')
  if (!valid.test(digits)) throw new ToolError(`输入包含非法的 ${from} 进制字符`)

  const fromBase = BigInt(from)
  let decimal = 0n
  for (const char of digits.toLowerCase()) {
    const value = char >= 'a' ? char.charCodeAt(0) - 87 : Number(char)
    decimal = decimal * fromBase + BigInt(value)
  }

  const toBase = BigInt(to)
  if (decimal === 0n) return '0'
  let rest = decimal
  let out = ''
  while (rest > 0n) {
    const remainder = Number(rest % toBase)
    out = (remainder < 10 ? String(remainder) : String.fromCharCode(remainder + 87)) + out
    rest /= toBase
  }
  return negative ? `-${out}` : out
}

function letterFor(index: number): string {
  return String.fromCharCode(97 + Math.max(0, index - 10))
}

/** 普通数字 ↔ 科学计数法 */
export function toScientific(input: string, precision: number): string {
  const value = Number(String(input ?? '').trim().replace(/,/g, ''))
  if (!Number.isFinite(value)) throw new ToolError('请输入有效数字')
  if (value === 0) return '0e+0'
  const exponent = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exponent
  return `${mantissa.toFixed(precision).replace(/\.?0+$/, '')}e${exponent >= 0 ? '+' : '-'}${Math.abs(exponent)}`
}

export function fromScientific(input: string): string {
  const text = String(input ?? '').trim().replace(/\s/g, '')
  if (!text) throw new ToolError('请输入科学计数法数值')
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(text)) {
    throw new ToolError('格式不正确，例如 1.23e-5')
  }
  const value = Number(text)
  if (!Number.isFinite(value)) throw new ToolError('数值超出可表示范围')
  // toFixed 无法处理极小值，改用 BigInt 展开
  return expandNumber(value)
}

function expandNumber(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value)
  const text = value.toString()
  if (!text.includes('e') && !text.includes('E')) return text

  const [mantissa, exponentText] = text.split(/[eE]/)
  const exponent = Number(exponentText ?? '0')
  const negative = (mantissa ?? '').startsWith('-')
  const unsigned = (mantissa ?? '').replace(/^-/, '')
  const [intDigits, fracDigits = ''] = unsigned.split('.')
  const allDigits = `${intDigits ?? ''}${fracDigits}`
  const pointPosition = (intDigits ?? '').length + exponent

  let result: string
  if (pointPosition <= 0) {
    result = `0.${'0'.repeat(-pointPosition)}${allDigits}`
  } else if (pointPosition >= allDigits.length) {
    result = `${allDigits}${'0'.repeat(pointPosition - allDigits.length)}`
  } else {
    result = `${allDigits.slice(0, pointPosition)}.${allDigits.slice(pointPosition)}`
  }
  return `${negative ? '-' : ''}${result.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')}`
}

/** 数字格式化：千分位、小数位、前后缀、舍入方式 */
export type RoundingMode = 'half-up' | 'half-even' | 'ceil' | 'floor' | 'trunc'

export interface NumberFormatOptions {
  decimals: number
  thousands: boolean
  roundMode: RoundingMode
  prefix: string
  suffix: string
  padding: boolean
}

export function formatNumber(input: string, options: NumberFormatOptions): string {
  const text = String(input ?? '').trim().replace(/,/g, '')
  if (!text) throw new ToolError('请输入数字')
  const value = Number(text)
  if (!Number.isFinite(value)) throw new ToolError('请输入有效数字')

  const rounded = roundBy(value, options.decimals, options.roundMode)
  let body = Math.abs(rounded).toFixed(options.decimals)
  if (options.padding === false && options.decimals > 0) {
    body = body.replace(/\.?0+$/, '')
  }
  if (options.thousands) {
    const [intPart, decPart] = body.split('.')
    body = `${(intPart ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${decPart ? `.${decPart}` : ''}`
  }
  const sign = rounded < 0 ? '-' : ''
  return `${options.prefix}${sign}${body}${options.suffix}`
}

export function roundBy(value: number, decimals: number, mode: RoundingMode): number {
  const factor = 10 ** decimals
  const scaled = value * factor
  const epsilon = Number.EPSILON * Math.abs(value) * factor
  switch (mode) {
    case 'ceil':
      return Math.ceil(scaled - epsilon) / factor
    case 'floor':
      return Math.floor(scaled + epsilon) / factor
    case 'trunc':
      return Math.trunc(scaled) / factor
    case 'half-even': {
      const floor = Math.floor(scaled)
      const diff = scaled - floor
      if (Math.abs(diff - 0.5) < 1e-9) {
        return (floor % 2 === 0 ? floor : floor + 1) / factor
      }
      return Math.round(scaled) / factor
    }
    default:
      return Math.round(scaled + epsilon * Math.sign(value || 1)) / factor
  }
}
