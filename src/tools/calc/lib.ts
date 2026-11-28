import { ToolError } from '@/lib/common'

export type AngleMode = 'deg' | 'rad'

interface Token {
  type: 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma'
  value: string
  position: number
}

const FUNCTIONS: Record<string, (args: number[], angle: AngleMode) => number> = {
  sin: ([x], a) => Math.sin(toRad(x ?? 0, a)),
  cos: ([x], a) => Math.cos(toRad(x ?? 0, a)),
  tan: ([x], a) => Math.tan(toRad(x ?? 0, a)),
  asin: ([x], a) => fromRad(Math.asin(x ?? 0), a),
  acos: ([x], a) => fromRad(Math.acos(x ?? 0), a),
  atan: ([x], a) => fromRad(Math.atan(x ?? 0), a),
  atan2: ([y, x], a) => fromRad(Math.atan2(y ?? 0, x ?? 0), a),
  sinh: ([x]) => Math.sinh(x ?? 0),
  cosh: ([x]) => Math.cosh(x ?? 0),
  tanh: ([x]) => Math.tanh(x ?? 0),
  sqrt: ([x]) => Math.sqrt(x ?? 0),
  cbrt: ([x]) => Math.cbrt(x ?? 0),
  abs: ([x]) => Math.abs(x ?? 0),
  exp: ([x]) => Math.exp(x ?? 0),
  ln: ([x]) => Math.log(x ?? 0),
  log: ([x, base]) => (base === undefined ? Math.log10(x ?? 0) : Math.log(x ?? 0) / Math.log(base)),
  lg: ([x]) => Math.log2(x ?? 0),
  log2: ([x]) => Math.log2(x ?? 0),
  ceil: ([x]) => Math.ceil(x ?? 0),
  floor: ([x]) => Math.floor(x ?? 0),
  round: ([x, digits]) => {
    const scale = 10 ** (digits ?? 0)
    return Math.round((x ?? 0) * scale) / scale
  },
  trunc: ([x]) => Math.trunc(x ?? 0),
  sign: ([x]) => Math.sign(x ?? 0),
  min: (args) => Math.min(...args),
  max: (args) => Math.max(...args),
  pow: ([x, y]) => (x ?? 0) ** (y ?? 0),
  hypot: (args) => Math.hypot(...args),
  gcd: (args) => args.reduce((acc, value) => gcd(acc, value)),
  lcm: (args) => args.reduce((acc, value) => (acc === 0 || value === 0 ? 0 : Math.abs(acc * value) / gcd(acc, value))),
  factorial: ([x]) => factorial(x ?? 0),
  deg: ([x]) => (x ?? 0) * (180 / Math.PI),
  rad: ([x]) => ((x ?? 0) * Math.PI) / 180,
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2,
  golden: (1 + Math.sqrt(5)) / 2,
}

const OPERATORS = ['+', '-', '*', '/', '%', '^', '!', ',', '(', ')']

function gcd(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a))
  const y = Math.abs(Math.trunc(b))
  if (y === 0) return x
  return gcd(y, x % y)
}

function factorial(value: number): number {
  if (value < 0 || !Number.isInteger(value)) throw new ToolError('阶乘只支持非负整数')
  if (value > 170) throw new ToolError('阶乘参数过大（最大 170）')
  let result = 1
  for (let i = 2; i <= value; i++) result *= i
  return result
}

function toRad(value: number, angle: AngleMode): number {
  return angle === 'deg' ? (value * Math.PI) / 180 : value
}

function fromRad(value: number, angle: AngleMode): number {
  return angle === 'deg' ? (value * 180) / Math.PI : value
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let index = 0
  while (index < input.length) {
    const char = input[index] ?? ''
    if (/\s/.test(char)) {
      index++
      continue
    }
    if (/[0-9.]/.test(char)) {
      const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(input.slice(index))
      if (!match) throw new ToolError(`无法识别的数字：${input.slice(index, index + 6)}`)
      tokens.push({ type: 'number', value: match[0], position: index })
      index += match[0].length
      continue
    }
    if (/[a-zA-Zπ_]/.test(char)) {
      const match = /^[a-zA-Zπ_][a-zA-Z0-9π_]*/.exec(input.slice(index))
      const word = match?.[0] ?? char
      tokens.push({ type: 'ident', value: word, position: index })
      index += word.length
      continue
    }
    if (char === '(') {
      tokens.push({ type: 'lparen', value: char, position: index })
      index++
      continue
    }
    if (char === ')') {
      tokens.push({ type: 'rparen', value: char, position: index })
      index++
      continue
    }
    if (char === ',') {
      tokens.push({ type: 'comma', value: char, position: index })
      index++
      continue
    }
    if (OPERATORS.includes(char)) {
      tokens.push({ type: 'op', value: char, position: index })
      index++
      continue
    }
    throw new ToolError(`不支持的字符 "${char}"（位置 ${index + 1}）`)
  }
  return tokens
}

class Parser {
  private index = 0
  constructor(private tokens: Token[], private angle: AngleMode) {}

  parse(): number {
    const value = this.parseExpression()
    if (this.index < this.tokens.length) {
      const token = this.tokens[this.index]
      throw new ToolError(`表达式解析在 "${token?.value ?? ''}" 处中断（位置 ${token?.position ?? 0}）`)
    }
    return value
  }

  private peek(): Token | undefined {
    return this.tokens[this.index]
  }

  private isOp(value: string): boolean {
    const token = this.peek()
    return token?.type === 'op' && token.value === value
  }

  private parseExpression(): number {
    let value = this.parseTerm()
    for (;;) {
      if (this.isOp('+')) {
        this.index++
        value += this.parseTerm()
      } else if (this.isOp('-')) {
        this.index++
        value -= this.parseTerm()
      } else {
        return value
      }
    }
  }

  private parseTerm(): number {
    let value = this.parseUnary()
    for (;;) {
      const token = this.peek()
      if (token?.type === 'op' && (token.value === '*' || token.value === '/' || token.value === '%')) {
        this.index++
        const right = this.parseUnary()
        if (token.value === '*') value *= right
        else if (token.value === '/') {
          if (right === 0) throw new ToolError('除数不能为 0')
          value /= right
        } else value %= right
      } else if (token?.type === 'lparen' || token?.type === 'ident') {
        // 隐式乘法：2(3+4)、3pi、2sin(30)
        value *= this.parseUnary()
      } else {
        return value
      }
    }
  }

  private parseUnary(): number {
    if (this.isOp('-')) {
      this.index++
      return -this.parseUnary()
    }
    if (this.isOp('+')) {
      this.index++
      return this.parseUnary()
    }
    return this.parsePower()
  }

  private parsePower(): number {
    const base = this.parsePostfix()
    if (this.isOp('^')) {
      this.index++
      return base ** this.parseUnary()
    }
    return base
  }

  private parsePostfix(): number {
    let value = this.parsePrimary()
    while (this.isOp('!')) {
      this.index++
      value = factorial(value)
    }
    return value
  }

  private parsePrimary(): number {
    const token = this.peek()
    if (!token) throw new ToolError('表达式不完整，缺少操作数')

    if (token.type === 'number') {
      this.index++
      return Number(token.value)
    }

    if (token.type === 'lparen') {
      this.index++
      const value = this.parseExpression()
      if (!this.isOp(')') && this.peek()?.type !== 'rparen') throw new ToolError('缺少右括号 )')
      this.index++
      return value
    }

    if (token.type === 'ident') {
      const name = token.value.toLowerCase()
      this.index++
      if (this.peek()?.type === 'lparen') {
        const fn = FUNCTIONS[name]
        if (!fn) throw new ToolError(`不支持的函数 ${token.value}()`)
        this.index++
        const args: number[] = []
        if (this.peek()?.type !== 'rparen') {
          args.push(this.parseExpression())
          while (this.peek()?.type === 'comma') {
            this.index++
            args.push(this.parseExpression())
          }
        }
        if (this.peek()?.type !== 'rparen') throw new ToolError(`函数 ${token.value}() 缺少右括号`)
        this.index++
        return fn(args, this.angle)
      }
      const constant = CONSTANTS[name]
      if (constant !== undefined) return constant
      throw new ToolError(`未知标识符 "${token.value}"`)
    }

    throw new ToolError(`无法解析的记号 "${token.value}"（位置 ${token.position + 1}）`)
  }
}

/** 计算一个数学表达式，angle 决定三角函数的角度制/弧度制 */
export function evaluateExpression(input: string, angle: AngleMode = 'rad'): number {
  const text = input.trim()
  if (text === '') throw new ToolError('请输入表达式')
  if (text.length > 500) throw new ToolError('表达式过长（最多 500 字符）')
  const tokens = tokenize(text)
  if (tokens.length === 0) throw new ToolError('请输入表达式')
  const value = new Parser(tokens, angle).parse()
  if (Number.isNaN(value)) throw new ToolError('计算结果为 NaN，请检查表达式（如对负数开平方、log(0) 等）')
  return value
}

/** 数值展示：整数直接输出，浮点保留 12 位有效数字并去掉尾部 0 */
export function formatCalcResult(value: number): string {
  if (!Number.isFinite(value)) return value > 0 ? '正无穷（Infinity）' : '负无穷（-Infinity）'
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value)
  if (Math.abs(value) >= 1e15 || (Math.abs(value) < 1e-6 && value !== 0)) return value.toExponential(8)
  return Number.parseFloat(value.toPrecision(12)).toString()
}

export interface UnitDef {
  key: string
  label: string
  /** 1 个该单位 = factor 个基准单位 */
  factor: number
}

export interface UnitSystem {
  base: string
  units: UnitDef[]
}

export const LENGTH_UNITS: UnitSystem = {
  base: '米（m）',
  units: [
    { key: 'nm', label: '纳米 nm', factor: 1e-9 },
    { key: 'um', label: '微米 μm', factor: 1e-6 },
    { key: 'mm', label: '毫米 mm', factor: 0.001 },
    { key: 'cm', label: '厘米 cm', factor: 0.01 },
    { key: 'dm', label: '分米 dm', factor: 0.1 },
    { key: 'm', label: '米 m', factor: 1 },
    { key: 'km', label: '千米 km', factor: 1000 },
    { key: 'cun', label: '市寸', factor: 1 / 30 },
    { key: 'chi', label: '市尺', factor: 1 / 3 },
    { key: 'zhang', label: '市丈', factor: 10 / 3 },
    { key: 'li', label: '市里', factor: 500 },
    { key: 'in', label: '英寸 in', factor: 0.0254 },
    { key: 'ft', label: '英尺 ft', factor: 0.3048 },
    { key: 'yd', label: '码 yd', factor: 0.9144 },
    { key: 'mi', label: '英里 mi', factor: 1609.344 },
    { key: 'nmi', label: '海里 nmi', factor: 1852 },
    { key: 'px', label: '像素 px（96dpi）', factor: 0.0254 / 96 },
    { key: 'au', label: '天文单位 AU', factor: 1.495978707e11 },
    { key: 'ly', label: '光年 ly', factor: 9.4607304725808e15 },
  ],
}

export const WEIGHT_UNITS: UnitSystem = {
  base: '克（g）',
  units: [
    { key: 'ug', label: '微克 μg', factor: 1e-6 },
    { key: 'mg', label: '毫克 mg', factor: 0.001 },
    { key: 'g', label: '克 g', factor: 1 },
    { key: 'kg', label: '千克 kg', factor: 1000 },
    { key: 't', label: '吨 t', factor: 1e6 },
    { key: 'qian', label: '市钱', factor: 5 },
    { key: 'liang', label: '市两', factor: 50 },
    { key: 'jin', label: '市斤', factor: 500 },
    { key: 'dan', label: '市担', factor: 50000 },
    { key: 'oz', label: '盎司 oz', factor: 28.349523125 },
    { key: 'lb', label: '磅 lb', factor: 453.59237 },
    { key: 'st', label: '英石 st', factor: 6350.29318 },
    { key: 'gr', label: '格令 gr', factor: 0.06479891 },
    { key: 'ct', label: '克拉 ct', factor: 0.2 },
    { key: 'ton_us', label: '短吨（美吨）', factor: 907184.74 },
    { key: 'ton_uk', label: '长吨（英吨）', factor: 1016046.9088 },
  ],
}

export const AREA_UNITS: UnitSystem = {
  base: '平方米（m²）',
  units: [
    { key: 'mm2', label: '平方毫米 mm²', factor: 1e-6 },
    { key: 'cm2', label: '平方厘米 cm²', factor: 1e-4 },
    { key: 'm2', label: '平方米 m²', factor: 1 },
    { key: 'are', label: '公亩 a', factor: 100 },
    { key: 'ha', label: '公顷 ha', factor: 1e4 },
    { key: 'km2', label: '平方公里 km²', factor: 1e6 },
    { key: 'mu', label: '亩', factor: 2000 / 3 },
    { key: 'fen', label: '分', factor: 200 / 3 },
    { key: 'in2', label: '平方英寸 in²', factor: 0.00064516 },
    { key: 'ft2', label: '平方英尺 ft²', factor: 0.09290304 },
    { key: 'yd2', label: '平方码 yd²', factor: 0.83612736 },
    { key: 'acre', label: '英亩 acre', factor: 4046.8564224 },
    { key: 'mi2', label: '平方英里 mi²', factor: 2589988.110336 },
  ],
}

export const SPEED_UNITS: UnitSystem = {
  base: '米/秒（m/s）',
  units: [
    { key: 'mm_s', label: '毫米/秒 mm/s', factor: 0.001 },
    { key: 'cm_s', label: '厘米/秒 cm/s', factor: 0.01 },
    { key: 'm_s', label: '米/秒 m/s', factor: 1 },
    { key: 'km_s', label: '千米/秒 km/s', factor: 1000 },
    { key: 'km_h', label: '千米/时 km/h', factor: 1 / 3.6 },
    { key: 'm_h', label: '米/时 m/h', factor: 1 / 3600 },
    { key: 'ft_s', label: '英尺/秒 ft/s', factor: 0.3048 },
    { key: 'mph', label: '英里/时 mph', factor: 0.44704 },
    { key: 'kn', label: '节 kn', factor: 1852 / 3600 },
    { key: 'mach', label: '马赫（海平面音速）', factor: 340.29 },
    { key: 'c', label: '光速 c', factor: 299792458 },
  ],
}

export const DATA_UNITS: UnitSystem = {
  base: '字节（B）',
  units: [
    { key: 'bit', label: '比特 bit', factor: 0.125 },
    { key: 'B', label: '字节 B', factor: 1 },
    { key: 'KB', label: '千字节 KB（1000）', factor: 1e3 },
    { key: 'MB', label: '兆字节 MB（1000²）', factor: 1e6 },
    { key: 'GB', label: '吉字节 GB（1000³）', factor: 1e9 },
    { key: 'TB', label: '太字节 TB（1000⁴）', factor: 1e12 },
    { key: 'PB', label: '拍字节 PB（1000⁵）', factor: 1e15 },
    { key: 'KiB', label: 'Kibibyte KiB（1024）', factor: 1024 },
    { key: 'MiB', label: 'Mebibyte MiB（1024²）', factor: 1024 ** 2 },
    { key: 'GiB', label: 'Gibibyte GiB（1024³）', factor: 1024 ** 3 },
    { key: 'TiB', label: 'Tebibyte TiB（1024⁴）', factor: 1024 ** 4 },
    { key: 'PiB', label: 'Pebibyte PiB（1024⁵）', factor: 1024 ** 5 },
  ],
}

export function unitOptions(system: UnitSystem): { label: string; value: string }[] {
  return system.units.map((unit) => ({ label: unit.label, value: unit.key }))
}

export function findUnit(system: UnitSystem, key: string, label: string): UnitDef {
  const unit = system.units.find((item) => item.key === key)
  if (!unit) throw new ToolError(`未知的${label}单位：${key}`)
  return unit
}

/** 通用单位换算：先折算为基准单位，再换算到目标单位 */
export function convertUnit(value: number, fromKey: string, toKey: string, system: UnitSystem, label: string): number {
  const from = findUnit(system, fromKey, label)
  const to = findUnit(system, toKey, label)
  return (value * from.factor) / to.factor
}

/** 输出所有单位的换算表，digits 控制小数位（0 表示自适应） */
export function convertAll(value: number, fromKey: string, system: UnitSystem, label: string, digits = 6): Record<string, string>[] {
  const from = findUnit(system, fromKey, label)
  const base = value * from.factor
  return system.units.map((unit) => {
    const converted = base / unit.factor
    return {
      unit: unit.label,
      key: unit.key,
      value: formatCalcResult(Number.isInteger(converted) ? converted : Number.parseFloat(converted.toFixed(digits))),
      scientific: Number.isFinite(converted) ? converted.toExponential(4) : '-',
    }
  })
}

export type TemperatureScale = 'c' | 'f' | 'k' | 'r'

export const TEMPERATURE_SCALES: { label: string; value: TemperatureScale }[] = [
  { label: '摄氏度 °C', value: 'c' },
  { label: '华氏度 °F', value: 'f' },
  { label: '开尔文 K', value: 'k' },
  { label: '兰氏度 °R', value: 'r' },
]

export function toCelsius(value: number, scale: TemperatureScale): number {
  switch (scale) {
    case 'c':
      return value
    case 'f':
      return ((value - 32) * 5) / 9
    case 'k':
      return value - 273.15
    case 'r':
      return ((value - 491.67) * 5) / 9
  }
}

export function fromCelsius(celsius: number, scale: TemperatureScale): number {
  switch (scale) {
    case 'c':
      return celsius
    case 'f':
      return (celsius * 9) / 5 + 32
    case 'k':
      return celsius + 273.15
    case 'r':
      return ((celsius + 273.15) * 9) / 5
  }
}

/** 静态参考汇率（1 单位外币 ≈ ? 人民币），仅用于离线估算；实时汇率由后端接口提供 */
export const CURRENCY_RATES: Record<string, { name: string; symbol: string; cny: number }> = {
  CNY: { name: '人民币', symbol: '¥', cny: 1 },
  USD: { name: '美元', symbol: '$', cny: 7.1 },
  EUR: { name: '欧元', symbol: '€', cny: 7.7 },
  GBP: { name: '英镑', symbol: '£', cny: 9.0 },
  JPY: { name: '日元', symbol: 'JP¥', cny: 0.047 },
  HKD: { name: '港币', symbol: 'HK$', cny: 0.91 },
  MOP: { name: '澳门元', symbol: 'MOP$', cny: 0.88 },
  TWD: { name: '新台币', symbol: 'NT$', cny: 0.22 },
  KRW: { name: '韩元', symbol: '₩', cny: 0.0052 },
  SGD: { name: '新加坡元', symbol: 'S$', cny: 5.3 },
  AUD: { name: '澳大利亚元', symbol: 'A$', cny: 4.6 },
  NZD: { name: '新西兰元', symbol: 'NZ$', cny: 4.2 },
  CAD: { name: '加拿大元', symbol: 'C$', cny: 5.1 },
  CHF: { name: '瑞士法郎', symbol: 'CHF', cny: 8.0 },
  THB: { name: '泰铢', symbol: '฿', cny: 0.2 },
  MYR: { name: '马来西亚林吉特', symbol: 'RM', cny: 1.55 },
  IDR: { name: '印尼盾', symbol: 'Rp', cny: 0.00044 },
  PHP: { name: '菲律宾比索', symbol: '₱', cny: 0.125 },
  VND: { name: '越南盾', symbol: '₫', cny: 0.00028 },
  INR: { name: '印度卢比', symbol: '₹', cny: 0.085 },
  RUB: { name: '俄罗斯卢布', symbol: '₽', cny: 0.075 },
  AED: { name: '阿联酋迪拉姆', symbol: 'AED', cny: 1.93 },
  SAR: { name: '沙特里亚尔', symbol: 'SAR', cny: 1.89 },
  TRY: { name: '土耳其里拉', symbol: '₺', cny: 0.21 },
  ZAR: { name: '南非兰特', symbol: 'R', cny: 0.39 },
  BRL: { name: '巴西雷亚尔', symbol: 'R$', cny: 1.25 },
  MXN: { name: '墨西哥比索', symbol: 'Mex$', cny: 0.36 },
  SEK: { name: '瑞典克朗', symbol: 'kr', cny: 0.68 },
  NOK: { name: '挪威克朗', symbol: 'kr', cny: 0.66 },
  DKK: { name: '丹麦克朗', symbol: 'kr', cny: 1.04 },
  PLN: { name: '波兰兹罗提', symbol: 'zł', cny: 1.8 },
  XAU: { name: '黄金（盎司）', symbol: 'XAU', cny: 19000 },
}

export function currencyOptions(): { label: string; value: string }[] {
  return Object.entries(CURRENCY_RATES).map(([code, item]) => ({ label: `${code} ${item.name}`, value: code }))
}

/** 个人所得税：月度税率表（综合所得，2019 年起） */
export const CN_TAX_BRACKETS: { min: number; max: number; rate: number; deduction: number }[] = [
  { min: 0, max: 3000, rate: 0.03, deduction: 0 },
  { min: 3000, max: 12000, rate: 0.1, deduction: 210 },
  { min: 12000, max: 25000, rate: 0.2, deduction: 1410 },
  { min: 25000, max: 35000, rate: 0.25, deduction: 2660 },
  { min: 35000, max: 55000, rate: 0.3, deduction: 4410 },
  { min: 55000, max: 80000, rate: 0.35, deduction: 7160 },
  { min: 80000, max: Number.POSITIVE_INFINITY, rate: 0.45, deduction: 15160 },
]

/** 年终奖单独计税税率表（按月换算后的综合所得税率表） */
export const CN_BONUS_BRACKETS = CN_TAX_BRACKETS

export function findTaxBracket(taxable: number): { rate: number; deduction: number } {
  const bracket = CN_TAX_BRACKETS.find((item) => taxable > item.min && taxable <= item.max)
  return bracket ? { rate: bracket.rate, deduction: bracket.deduction } : { rate: 0, deduction: 0 }
}

/** 等额本息：每月还款额 */
export function equalInstallment(principal: number, monthlyRate: number, months: number): number {
  if (months <= 0) throw new ToolError('贷款期限必须大于 0')
  if (monthlyRate === 0) return principal / months
  const factor = (1 + monthlyRate) ** months
  return (principal * monthlyRate * factor) / (factor - 1)
}

/** 等额本金：第 index 期（从 1 开始）的还款明细 */
export function equalPrincipalRow(
  principal: number,
  monthlyRate: number,
  months: number,
  index: number,
): { principal: number; interest: number; payment: number; remaining: number } {
  const base = principal / months
  const remainingBefore = principal - base * (index - 1)
  const interest = remainingBefore * monthlyRate
  return { principal: base, interest, payment: base + interest, remaining: remainingBefore - base }
}
