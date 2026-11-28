import type { FormValues, ToolDefinition } from '@/core/types'
import {
  asBool,
  asInt,
  asNumber,
  asString,
  clamp,
  formatNumber,
  requireNumber,
  requireString,
  round,
  ToolError,
} from '@/lib/common'
import {
  AREA_UNITS,
  CN_TAX_BRACKETS,
  convertAll,
  convertUnit,
  CURRENCY_RATES,
  currencyOptions,
  DATA_UNITS,
  equalInstallment,
  equalPrincipalRow,
  evaluateExpression,
  findUnit,
  formatCalcResult,
  fromCelsius,
  LENGTH_UNITS,
  SPEED_UNITS,
  TEMPERATURE_SCALES,
  toCelsius,
  unitOptions,
  WEIGHT_UNITS,
  type AngleMode,
  type TemperatureScale,
  type UnitSystem,
} from './lib'
import Calculator from './components/Calculator.vue'

const CATEGORY = '/calc'

const CONVERT_COLUMNS = [
  { key: 'unit', label: '单位', width: 140 },
  { key: 'key', label: '代码', width: 80, mono: true },
  { key: 'value', label: '换算结果', mono: true },
  { key: 'scientific', label: '科学计数', mono: true },
]

interface Bracket {
  min: number
  max: number
  rate: number
  deduction: number
}

/** 综合所得年度税率表（月起征点 5000 元 × 12） */
const ANNUAL_BRACKETS: Bracket[] = [
  { min: 0, max: 36000, rate: 0.03, deduction: 0 },
  { min: 36000, max: 144000, rate: 0.1, deduction: 2520 },
  { min: 144000, max: 300000, rate: 0.2, deduction: 16920 },
  { min: 300000, max: 420000, rate: 0.25, deduction: 31920 },
  { min: 420000, max: 660000, rate: 0.3, deduction: 52920 },
  { min: 660000, max: 960000, rate: 0.35, deduction: 85920 },
  { min: 960000, max: Number.POSITIVE_INFINITY, rate: 0.45, deduction: 181920 },
]

function bracketTax(taxable: number, brackets: Bracket[]): { tax: number; rate: number; deduction: number } {
  if (taxable <= 0) return { tax: 0, rate: 0, deduction: 0 }
  const bracket = brackets.find((item) => taxable <= item.max) ?? brackets[brackets.length - 1]!
  return { tax: Math.max(0, taxable * bracket.rate - bracket.deduction), rate: bracket.rate, deduction: bracket.deduction }
}

interface Tier {
  min: number
  max: number
  rate: number
}

function parseTiers(text: string): Tier[] {
  const tiers: Tier[] = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    const match = /^(\d*\.?\d*)\s*[-~至到]\s*(\d*\.?\d*)\s*[:：=,，]\s*(\d*\.?\d+)\s*%?$/.exec(trimmed)
    if (!match) throw new ToolError(`阶梯格式错误：${trimmed}（正确写法：0-100000:3）`)
    const min = Number(match[1] === '' ? '0' : match[1])
    const max = Number(match[2] === '' ? String(Number.POSITIVE_INFINITY) : match[2])
    const rate = Number(match[3])
    if (max < min) throw new ToolError(`阶梯区间错误：${trimmed}`)
    tiers.push({ min, max, rate })
  }
  if (tiers.length === 0) throw new ToolError('请至少填写一条阶梯，例如 0-100000:3')
  return tiers.sort((a, b) => a.min - b.min)
}

function converterRun(values: FormValues, system: UnitSystem, label: string): Record<string, unknown> {
  const value = requireNumber(values, 'value', '数值')
  const from = asString(values['from'])
  const to = asString(values['to'])
  const fromUnit = findUnit(system, from, label)
  const toUnit = findUnit(system, to, label)
  const converted = convertUnit(value, from, to, system, label)
  const base = value * fromUnit.factor
  return {
    result: `${formatCalcResult(value)} ${fromUnit.label} = ${formatCalcResult(converted)} ${toUnit.label}`,
    info: {
      输入: `${formatCalcResult(value)} ${fromUnit.label}`,
      输出: `${formatCalcResult(converted)} ${toUnit.label}`,
      基准单位: system.base,
      基准值: formatCalcResult(base),
      换算式: `1 ${fromUnit.label} = ${formatCalcResult(fromUnit.factor / toUnit.factor)} ${toUnit.label}`,
      反向换算: `1 ${toUnit.label} = ${formatCalcResult(toUnit.factor / fromUnit.factor)} ${fromUnit.label}`,
      科学计数: converted.toExponential(6),
      千分位: formatNumber(converted, 6),
    },
    table: convertAll(value, from, system, label),
  }
}

function converterTool(
  id: string,
  name: string,
  description: string,
  keywords: string[],
  system: UnitSystem,
  label: string,
  defaultFrom: string,
  defaultTo: string,
  defaultValue: number,
): ToolDefinition {
  return {
    id,
    name,
    category: 'calc',
    description,
    keywords,
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/${id}` },
    fields: [
      { key: 'value', label: '数值', kind: 'number', default: defaultValue, colSpan: 8, required: true },
      { key: 'from', label: '源单位', kind: 'select', default: defaultFrom, options: unitOptions(system), colSpan: 8 },
      { key: 'to', label: '目标单位', kind: 'select', default: defaultTo, options: unitOptions(system), colSpan: 8 },
    ],
    results: [
      { key: 'result', label: '换算结果', kind: 'text' },
      { key: 'info', label: '换算详情', kind: 'kv' },
      { key: 'table', label: '全部单位', kind: 'table', copyable: false, columns: CONVERT_COLUMNS },
    ],
    samples: [
      { label: '默认', values: { value: defaultValue, from: defaultFrom, to: defaultTo } },
      { label: '反向', values: { value: defaultValue, from: defaultTo, to: defaultFrom } },
    ],
    run: (values) => converterRun(values, system, label),
  }
}

export const calcTools: ToolDefinition[] = [
  {
    id: 'basic-calculator',
    name: '基础计算器',
    category: 'calc',
    description: '支持四则运算、括号、百分比与历史记录的计算器',
    keywords: ['计算器', '四则运算', '加减乘除', 'calculator', '算数'],
    kind: 'custom',
    component: Calculator,
    api: { method: 'POST', path: `${CATEGORY}/basic-calculator`, note: '后端需实现安全的表达式解析，禁止直接 eval' },
    fields: [
      { key: 'expression', label: '表达式', kind: 'text', default: '(128+256)*3/4', required: true },
      { key: 'angle', label: '角度制', kind: 'radio', default: 'deg', options: [
        { label: '角度 DEG', value: 'deg' },
        { label: '弧度 RAD', value: 'rad' },
      ] },
      { key: 'precision', label: '小数位', kind: 'int', default: 10, min: 0, max: 15 },
      { key: 'mode', label: '模式', kind: 'radio', default: 'basic', options: [
        { label: '基础', value: 'basic' },
        { label: '科学', value: 'scientific' },
      ] },
    ],
    results: [
      { key: 'result', label: '结果', kind: 'text' },
      { key: 'detail', label: '详情', kind: 'kv' },
    ],
    docs: '表达式由前端解析器计算，不使用 eval；后端实现时同样建议自建词法/语法分析（Shunting-yard 或递归下降），避免代码注入风险。',
    samples: [
      { label: '简单四则', values: { expression: '(128+256)*3/4' } },
      { label: '幂与开方', values: { expression: 'sqrt(2)^10' } },
    ],
    run(values) {
      const expression = requireString(values, 'expression', '表达式')
      const angle: AngleMode = asString(values['angle'], 'deg') === 'rad' ? 'rad' : 'deg'
      const precision = clamp(asInt(values['precision'], 10), 0, 15)
      const value = evaluateExpression(expression, angle)
      return {
        result: formatCalcResult(value),
        detail: {
          表达式: expression,
          结果: formatCalcResult(value),
          [`保留${precision}位`]: value.toFixed(precision),
          保留2位: value.toFixed(2),
          千分位: formatNumber(value, 2),
          科学计数: value.toExponential(6),
          角度制: angle === 'deg' ? 'DEG（角度）' : 'RAD（弧度）',
          整数部分: String(Math.trunc(value)),
          小数部分: value.toFixed(precision).split('.')[1] ?? '0',
          正负: value > 0 ? '正数' : value < 0 ? '负数' : '零',
        },
      }
    },
  },

  {
    id: 'scientific-calculator',
    name: '科学计算器',
    category: 'calc',
    description: '三角、对数、指数、阶乘、最大公约数等科学函数计算',
    keywords: ['科学计算器', '三角函数', '对数', 'sin', 'log', '阶乘'],
    kind: 'custom',
    component: Calculator,
    api: { method: 'POST', path: `${CATEGORY}/scientific-calculator`, note: '与基础计算器共用表达式解析实现' },
    fields: [
      { key: 'expression', label: '表达式', kind: 'text', default: 'sin(30)+cos(60)', required: true },
      { key: 'angle', label: '角度制', kind: 'radio', default: 'deg', options: [
        { label: '角度 DEG', value: 'deg' },
        { label: '弧度 RAD', value: 'rad' },
      ] },
      { key: 'precision', label: '小数位', kind: 'int', default: 12, min: 0, max: 15 },
      { key: 'mode', label: '模式', kind: 'radio', default: 'scientific', options: [
        { label: '基础', value: 'basic' },
        { label: '科学', value: 'scientific' },
      ] },
    ],
    results: [
      { key: 'result', label: '结果', kind: 'text' },
      { key: 'detail', label: '详情', kind: 'kv' },
    ],
    docs: '支持函数：sin cos tan asin acos atan atan2 sinh cosh tanh ln log(x[,base]) lg/log2 exp sqrt cbrt abs ceil floor round trunc sign min max pow hypot gcd lcm factorial deg rad；常量：pi e tau phi；运算符：+ - * / %（取模） ^（幂） !（阶乘）。',
    samples: [
      { label: '三角函数', values: { expression: 'sin(30)+cos(60)' } },
      { label: '对数', values: { expression: 'log(1000)+ln(e^3)' } },
      { label: '阶乘与组合数', values: { expression: '10!/(7!*3!)' } },
    ],
    run(values) {
      const expression = requireString(values, 'expression', '表达式')
      const angle: AngleMode = asString(values['angle'], 'deg') === 'rad' ? 'rad' : 'deg'
      const precision = clamp(asInt(values['precision'], 12), 0, 15)
      const value = evaluateExpression(expression, angle)
      return {
        result: formatCalcResult(value),
        detail: {
          表达式: expression,
          结果: formatCalcResult(value),
          [`保留${precision}位`]: value.toFixed(precision),
          科学计数: value.toExponential(8),
          角度制: angle === 'deg' ? 'DEG（角度）' : 'RAD（弧度）',
          绝对值: formatCalcResult(Math.abs(value)),
          平方: formatCalcResult(value ** 2),
          平方根: value >= 0 ? formatCalcResult(Math.sqrt(value)) : '负数无实数平方根',
          自然对数: value > 0 ? formatCalcResult(Math.log(value)) : '仅正数可取对数',
          倒数: value === 0 ? '无定义' : formatCalcResult(1 / value),
        },
      }
    },
  },

  {
    id: 'bmi-calculator',
    name: 'BMI 计算',
    category: 'calc',
    description: '身体质量指数、健康体重范围与体脂率估算',
    keywords: ['bmi', '体重', '身高', '肥胖', '体脂率', '健康'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/bmi-calculator` },
    fields: [
      { key: 'height', label: '身高（cm）', kind: 'number', default: 170, min: 50, max: 260, colSpan: 8, required: true },
      { key: 'weight', label: '体重（kg）', kind: 'number', default: 65, min: 2, max: 400, colSpan: 8, required: true },
      { key: 'age', label: '年龄', kind: 'int', default: 30, min: 2, max: 120, colSpan: 8 },
      {
        key: 'gender',
        label: '性别',
        kind: 'radio',
        default: 'male',
        colSpan: 12,
        options: [
          { label: '男', value: 'male' },
          { label: '女', value: 'female' },
        ],
      },
      { key: 'waist', label: '腰围（cm，可选）', kind: 'number', default: 0, min: 0, max: 200, colSpan: 12 },
    ],
    results: [
      { key: 'bmi', label: 'BMI', kind: 'text' },
      { key: 'meter', label: 'BMI 区间', kind: 'meter', meterColor: (value) => (value < 46 ? '#67c23a' : value < 60 ? '#e6a23c' : value < 70 ? '#f56c6c' : '#c45656') },
      { key: 'info', label: '评估详情', kind: 'kv' },
    ],
    docs: '中国标准：BMI < 18.5 偏瘦，18.5–23.9 正常，24–27.9 超重，≥ 28 肥胖。体脂率采用 Deurenberg 公式估算，仅供参考；腰围用于判断中心性肥胖（男 ≥ 90cm、女 ≥ 85cm）。',
    samples: [
      { label: '标准体型', values: { height: 170, weight: 65 } },
      { label: '超重示例', values: { height: 175, weight: 92 } },
    ],
    run(values) {
      const height = requireNumber(values, 'height', '身高')
      const weight = requireNumber(values, 'weight', '体重')
      if (height <= 0 || weight <= 0) throw new ToolError('身高与体重必须大于 0')
      const age = clamp(asInt(values['age'], 30), 2, 120)
      const male = asString(values['gender'], 'male') === 'male'
      const meters = height / 100
      const bmi = weight / (meters * meters)
      const category =
        bmi < 18.5 ? '偏瘦' : bmi < 24 ? '正常' : bmi < 28 ? '超重' : '肥胖'
      const whoCategory =
        bmi < 16 ? '重度消瘦' : bmi < 17 ? '中度消瘦' : bmi < 18.5 ? '轻度消瘦' : bmi < 25 ? '正常范围' : bmi < 30 ? '超重（肥胖前期）' : bmi < 35 ? 'I 度肥胖' : bmi < 40 ? 'II 度肥胖' : 'III 度肥胖'
      const healthyMin = 18.5 * meters * meters
      const healthyMax = 23.9 * meters * meters
      const standardWeight = height - 105
      const bodyFat = 1.2 * bmi + 0.23 * age - 10.8 * (male ? 1 : 0) - 5.4
      const waist = asNumber(values['waist'], 0)

      const info: Record<string, string> = {
        中国标准分类: category,
        WHO分类: whoCategory,
        BMI数值: round(bmi, 1).toFixed(1),
        健康体重范围: `${round(healthyMin, 1)} ~ ${round(healthyMax, 1)} kg`,
        标准体重: `${standardWeight} kg（身高cm − 105）`,
        与标准体重差: `${round(weight - standardWeight, 1)} kg`,
        体脂率估算: `${round(bodyFat, 1)}%（${male ? '男性正常 15%~20%' : '女性正常 20%~25%'}）`,
        身高: `${height} cm`,
        体重: `${weight} kg`,
        年龄性别: `${age} 岁 · ${male ? '男' : '女'}`,
      }
      if (waist > 0) {
        info['腰围'] = `${waist} cm`
        info['中心性肥胖'] = waist >= (male ? 90 : 85) ? '是（腰围超标）' : '否'
        info['腰高比'] = round(waist / height, 3).toFixed(3)
      }

      return {
        bmi: `${round(bmi, 2).toFixed(2)}（${category}）`,
        meter: { value: clamp((bmi / 40) * 100, 0, 100), label: `BMI ${round(bmi, 1)} · ${category}` },
        info,
      }
    },
  },

  {
    id: 'mortgage-calculator',
    name: '房贷计算',
    category: 'calc',
    description: '等额本息 / 等额本金月供、总利息与还款明细',
    keywords: ['房贷', '贷款', '月供', '等额本息', '等额本金', '利息'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/mortgage-calculator` },
    fields: [
      { key: 'amount', label: '贷款金额（元）', kind: 'number', default: 1000000, min: 1000, colSpan: 8, required: true },
      { key: 'rate', label: '年利率（%）', kind: 'number', default: 3.6, min: 0, max: 30, step: 0.01, colSpan: 8, required: true },
      { key: 'years', label: '贷款年限', kind: 'number', default: 30, min: 1, max: 50, colSpan: 8, required: true },
      {
        key: 'method',
        label: '还款方式',
        kind: 'radio',
        default: 'equal-installment',
        colSpan: 12,
        options: [
          { label: '等额本息', value: 'equal-installment' },
          { label: '等额本金', value: 'equal-principal' },
        ],
      },
      { key: 'periods', label: '明细期数', kind: 'int', default: 12, min: 1, max: 120, colSpan: 12, tip: '展示前 N 期还款明细' },
    ],
    results: [
      { key: 'summary', label: '还款概要', kind: 'kv' },
      { key: 'table', label: '还款明细', kind: 'table', copyable: false, columns: [
        { key: 'period', label: '期数', width: 70 },
        { key: 'payment', label: '月供（元）', width: 130, mono: true },
        { key: 'principal', label: '本金（元）', width: 130, mono: true },
        { key: 'interest', label: '利息（元）', width: 130, mono: true },
        { key: 'remaining', label: '剩余本金（元）', mono: true },
      ] },
      { key: 'compare', label: '两种方式对比', kind: 'table', copyable: false, columns: [
        { key: 'item', label: '项目', width: 160 },
        { key: 'installment', label: '等额本息', width: 200, mono: true },
        { key: 'principal', label: '等额本金', mono: true },
      ] },
    ],
    docs: '等额本息每月还款额固定，前期利息占比高；等额本金每月本金固定、月供递减，总利息更少。计算按复利月计息，实际以银行还款计划为准。',
    samples: [
      { label: '100万/30年', values: { amount: 1000000, rate: 3.6, years: 30 } },
      { label: '50万/20年', values: { amount: 500000, rate: 3.9, years: 20, method: 'equal-principal' } },
    ],
    run(values) {
      const amount = requireNumber(values, 'amount', '贷款金额')
      const rate = requireNumber(values, 'rate', '年利率')
      const years = requireNumber(values, 'years', '贷款年限')
      if (amount <= 0) throw new ToolError('贷款金额必须大于 0')
      const months = Math.round(years * 12)
      if (months <= 0) throw new ToolError('贷款年限必须大于 0')
      const monthlyRate = rate / 100 / 12
      const method = asString(values['method'], 'equal-installment')
      const periods = clamp(asInt(values['periods'], 12), 1, 120)

      const monthlyPayment = equalInstallment(amount, monthlyRate, months)
      const installmentTotal = monthlyPayment * months
      const installmentInterest = installmentTotal - amount

      const base = amount / months
      const principalFirst = base + amount * monthlyRate
      const principalLast = base + base * monthlyRate
      const principalInterest = (amount * monthlyRate * (months + 1)) / 2
      const principalTotal = amount + principalInterest

      const table: Record<string, string>[] = []
      const limit = Math.min(periods, months)
      for (let index = 1; index <= limit; index++) {
        if (method === 'equal-installment') {
          const interest = monthlyPayment * (1 - 1 / (1 + monthlyRate) ** (months - index + 1))
          const principalPart = monthlyPayment - interest
          let remaining = amount
          for (let i = 1; i < index; i++) {
            const interestI = monthlyPayment * (1 - 1 / (1 + monthlyRate) ** (months - i + 1))
            remaining -= monthlyPayment - interestI
          }
          table.push({
            period: String(index),
            payment: round(monthlyPayment, 2).toFixed(2),
            principal: round(principalPart, 2).toFixed(2),
            interest: round(interest, 2).toFixed(2),
            remaining: round(remaining - principalPart, 2).toFixed(2),
          })
        } else {
          const row = equalPrincipalRow(amount, monthlyRate, months, index)
          table.push({
            period: String(index),
            payment: round(row.payment, 2).toFixed(2),
            principal: round(row.principal, 2).toFixed(2),
            interest: round(row.interest, 2).toFixed(2),
            remaining: round(row.remaining, 2).toFixed(2),
          })
        }
      }

      return {
        summary: {
          贷款金额: `${formatNumber(amount, 2)} 元`,
          年利率: `${rate}%`,
          月利率: `${round(monthlyRate * 100, 6)}%`,
          贷款期限: `${years} 年（${months} 期）`,
          还款方式: method === 'equal-installment' ? '等额本息' : '等额本金',
          每月还款: method === 'equal-installment'
            ? `${formatNumber(monthlyPayment, 2)} 元`
            : `首月 ${formatNumber(principalFirst, 2)} 元，每月递减 ${formatNumber(base * monthlyRate, 2)} 元`,
          最后一期: method === 'equal-installment' ? `${formatNumber(monthlyPayment, 2)} 元` : `${formatNumber(principalLast, 2)} 元`,
          支付利息总额: formatNumber(method === 'equal-installment' ? installmentInterest : principalInterest, 2) + ' 元',
          还款总额: formatNumber(method === 'equal-installment' ? installmentTotal : principalTotal, 2) + ' 元',
        },
        table,
        compare: [
          { item: '每月还款', installment: `${formatNumber(monthlyPayment, 2)} 元（固定）`, principal: `${formatNumber(principalFirst, 2)} → ${formatNumber(principalLast, 2)} 元` },
          { item: '利息总额', installment: `${formatNumber(installmentInterest, 2)} 元`, principal: `${formatNumber(principalInterest, 2)} 元` },
          { item: '还款总额', installment: `${formatNumber(installmentTotal, 2)} 元`, principal: `${formatNumber(principalTotal, 2)} 元` },
          { item: '利息差额', installment: '—', principal: `少 ${formatNumber(installmentInterest - principalInterest, 2)} 元` },
          { item: '适用人群', installment: '收入稳定、追求月供固定', principal: '前期还款能力强、想省利息' },
        ],
      }
    },
  },

  {
    id: 'interest-calculator',
    name: '利息计算',
    category: 'calc',
    description: '单利 / 复利本息合计、有效年利率与逐年明细',
    keywords: ['利息', '单利', '复利', '年化', '存款', '理财'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/interest-calculator` },
    fields: [
      { key: 'principal', label: '本金（元）', kind: 'number', default: 100000, min: 0, colSpan: 8, required: true },
      { key: 'rate', label: '年利率（%）', kind: 'number', default: 3, min: 0, max: 100, step: 0.01, colSpan: 8, required: true },
      { key: 'years', label: '期限（年，支持小数）', kind: 'number', default: 3, min: 0, max: 100, colSpan: 8, required: true },
      {
        key: 'mode',
        label: '计息方式',
        kind: 'radio',
        default: 'compound',
        colSpan: 12,
        options: [
          { label: '单利', value: 'simple' },
          { label: '复利', value: 'compound' },
        ],
      },
      {
        key: 'frequency',
        label: '复利周期',
        kind: 'select',
        default: 'year',
        colSpan: 12,
        showWhen: (values) => asString(values['mode']) === 'compound',
        options: [
          { label: '按年（1 次/年）', value: 'year' },
          { label: '按半年（2 次/年）', value: 'half' },
          { label: '按季（4 次/年）', value: 'quarter' },
          { label: '按月（12 次/年）', value: 'month' },
          { label: '按日（365 次/年）', value: 'day' },
          { label: '连续复利', value: 'continuous' },
        ],
      },
    ],
    results: [
      { key: 'summary', label: '计算结果', kind: 'kv' },
      { key: 'table', label: '逐年明细', kind: 'table', copyable: false, columns: [
        { key: 'year', label: '年份', width: 70 },
        { key: 'begin', label: '期初余额（元）', width: 160, mono: true },
        { key: 'interest', label: '当年利息（元）', width: 160, mono: true },
        { key: 'end', label: '期末余额（元）', width: 160, mono: true },
        { key: 'total', label: '累计利息（元）', mono: true },
      ] },
    ],
    docs: '单利：本息 = 本金 × (1 + 年利率 × 年数)。复利：本息 = 本金 × (1 + 年利率 / n)^(n × 年数)，n 为每年计息次数；连续复利使用 本金 × e^(年利率 × 年数)。',
    samples: [
      { label: '单利', values: { mode: 'simple', principal: 100000, rate: 3, years: 3 } },
      { label: '按月复利', values: { mode: 'compound', frequency: 'month', principal: 100000, rate: 3, years: 5 } },
    ],
    run(values) {
      const principal = requireNumber(values, 'principal', '本金')
      const rate = requireNumber(values, 'rate', '年利率') / 100
      const years = requireNumber(values, 'years', '期限')
      if (principal < 0 || years < 0) throw new ToolError('本金与期限不能为负数')
      const mode = asString(values['mode'], 'compound')
      const frequencyKey = asString(values['frequency'], 'year')
      const frequency =
        frequencyKey === 'half' ? 2 : frequencyKey === 'quarter' ? 4 : frequencyKey === 'month' ? 12 : frequencyKey === 'day' ? 365 : 1

      const amount =
        mode === 'simple'
          ? principal * (1 + rate * years)
          : frequencyKey === 'continuous'
            ? principal * Math.E ** (rate * years)
            : principal * (1 + rate / frequency) ** (frequency * years)
      const interest = amount - principal
      const effectiveRate = mode === 'simple' ? rate : frequencyKey === 'continuous' ? Math.E ** rate - 1 : (1 + rate / frequency) ** frequency - 1

      const fullYears = Math.floor(years)
      const table: Record<string, string>[] = []
      let begin = principal
      let accumulated = 0
      for (let year = 1; year <= Math.min(fullYears, 100); year++) {
        const end =
          mode === 'simple'
            ? principal * (1 + rate * year)
            : frequencyKey === 'continuous'
              ? principal * Math.E ** (rate * year)
              : principal * (1 + rate / frequency) ** (frequency * year)
        const yearInterest = end - begin
        accumulated += yearInterest
        table.push({
          year: String(year),
          begin: formatNumber(begin, 2),
          interest: formatNumber(yearInterest, 2),
          end: formatNumber(end, 2),
          total: formatNumber(accumulated, 2),
        })
        begin = end
      }
      if (years > fullYears) {
        const yearInterest = amount - begin
        table.push({
          year: `第 ${fullYears + 1} 年（不足一年）`,
          begin: formatNumber(begin, 2),
          interest: formatNumber(yearInterest, 2),
          end: formatNumber(amount, 2),
          total: formatNumber(accumulated + yearInterest, 2),
        })
      }

      return {
        summary: {
          本金: `${formatNumber(principal, 2)} 元`,
          年利率: `${round(rate * 100, 4)}%`,
          期限: `${years} 年`,
          计息方式: mode === 'simple' ? '单利' : `复利（${frequencyKey === 'continuous' ? '连续' : `每年 ${frequency} 次`}）`,
          到期本息: `${formatNumber(amount, 2)} 元`,
          利息收入: `${formatNumber(interest, 2)} 元`,
          收益倍数: `${round(amount / (principal || 1), 4)} 倍`,
          有效年利率: `${round(effectiveRate * 100, 4)}%`,
          月均收益: `${formatNumber(interest / Math.max(years * 12, 1), 2)} 元`,
          翻倍所需年数: rate === 0 ? '利率为 0，无法翻倍' : `${round(Math.log(2) / Math.log(1 + (mode === 'simple' ? rate : effectiveRate)), 2)} 年`,
        },
        table,
      }
    },
  },

  {
    id: 'tax-calculator',
    name: '个人所得税计算',
    category: 'calc',
    description: '工资薪金个税、年终奖计税与到手收入测算',
    keywords: ['个税', '税', '工资', '年终奖', '五险一金', 'salary'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/tax-calculator`, note: '税率表由后端配置，便于政策调整' },
    fields: [
      { key: 'salary', label: '税前月薪（元）', kind: 'number', default: 20000, min: 0, colSpan: 8, required: true },
      { key: 'insurance', label: '五险一金（元/月）', kind: 'number', default: 2000, min: 0, colSpan: 8 },
      { key: 'special', label: '专项附加扣除（元/月）', kind: 'number', default: 2000, min: 0, colSpan: 8, tip: '子女教育、房贷利息、赡养老人等合计' },
      { key: 'bonus', label: '年终奖（元）', kind: 'number', default: 0, min: 0, colSpan: 12 },
      { key: 'bonusSeparate', label: '年终奖单独计税', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'summary', label: '计算结果', kind: 'kv' },
      { key: 'bonusDetail', label: '年终奖计税', kind: 'kv' },
      { key: 'brackets', label: '税率表', kind: 'table', copyable: false, columns: [
        { key: 'range', label: '全年应纳税所得额', width: 240 },
        { key: 'monthly', label: '月度对应', width: 200 },
        { key: 'rate', label: '税率', width: 80 },
        { key: 'deduction', label: '速算扣除数', mono: true },
      ] },
    ],
    docs: '按 2019 年起施行的综合所得税率表计算：月度应纳税所得额 = 月薪 − 5000 起征点 − 五险一金 − 专项附加扣除。年度按累计预扣法近似为月度 × 12，实际汇算清缴以税务机关结果为准。年终奖单独计税时使用 年终奖 ÷ 12 查找月度税率表。',
    samples: [
      { label: '月薪 2 万', values: { salary: 20000, insurance: 2000, special: 2000, bonus: 0 } },
      { label: '含年终奖', values: { salary: 30000, insurance: 3000, special: 3000, bonus: 60000, bonusSeparate: true } },
    ],
    run(values) {
      const salary = requireNumber(values, 'salary', '税前月薪')
      const insurance = Math.max(0, asNumber(values['insurance'], 0))
      const special = Math.max(0, asNumber(values['special'], 0))
      const bonus = Math.max(0, asNumber(values['bonus'], 0))
      const separate = asBool(values['bonusSeparate'], true)
      if (salary < 0) throw new ToolError('月薪不能为负数')

      const threshold = 5000
      const monthlyTaxable = Math.max(0, salary - threshold - insurance - special)
      const monthly = bracketTax(monthlyTaxable, CN_TAX_BRACKETS as Bracket[])
      const annualTaxable = monthlyTaxable * 12
      const annual = bracketTax(annualTaxable, ANNUAL_BRACKETS)
      const netMonthly = salary - insurance - monthly.tax

      const bonusInfo: Record<string, string> = {}
      let bonusTax = 0
      let totalNet = netMonthly * 12
      if (bonus > 0 && separate) {
        const monthlyBonus = bonus / 12
        const bracket = bracketTax(monthlyBonus, CN_TAX_BRACKETS as Bracket[])
        bonusTax = Math.max(0, bonus * bracket.rate - bracket.deduction)
        bonusInfo['计税方式'] = '单独计税'
        bonusInfo['查找税率基数'] = `${formatNumber(monthlyBonus, 2)} 元（年终奖 ÷ 12）`
        bonusInfo['适用税率'] = `${round(bracket.rate * 100, 2)}%`
        bonusInfo['速算扣除数'] = `${formatNumber(bracket.deduction, 2)} 元`
        bonusInfo['应纳税额'] = `${formatNumber(bonusTax, 2)} 元`
        bonusInfo['税后年终奖'] = `${formatNumber(bonus - bonusTax, 2)} 元`
        totalNet += bonus - bonusTax
      } else if (bonus > 0) {
        const mergedTaxable = Math.max(0, (salary - threshold - insurance - special) * 12 + bonus)
        const merged = bracketTax(mergedTaxable, ANNUAL_BRACKETS)
        bonusTax = Math.max(0, merged.tax - annual.tax)
        bonusInfo['计税方式'] = '并入综合所得'
        bonusInfo['合并后年应纳税所得额'] = `${formatNumber(mergedTaxable, 2)} 元`
        bonusInfo['合并后年度税额'] = `${formatNumber(merged.tax, 2)} 元`
        bonusInfo['年终奖分摊税额'] = `${formatNumber(bonusTax, 2)} 元`
        bonusInfo['税后年终奖'] = `${formatNumber(bonus - bonusTax, 2)} 元`
        totalNet = (salary - insurance) * 12 + bonus - merged.tax
      } else {
        bonusInfo['提示'] = '未填写年终奖'
      }

      const brackets = ANNUAL_BRACKETS.map((item, index) => ({
        range: item.max === Number.POSITIVE_INFINITY ? `超过 ${formatNumber(item.min, 0)} 元` : `${formatNumber(item.min, 0)} ~ ${formatNumber(item.max, 0)} 元`,
        monthly: item.max === Number.POSITIVE_INFINITY
          ? `超过 ${formatNumber(item.min / 12, 0)} 元`
          : `${formatNumber(item.min / 12, 0)} ~ ${formatNumber(item.max / 12, 0)} 元`,
        rate: `${round(item.rate * 100, 0)}%`,
        deduction: `${formatNumber(item.deduction, 0)}（年度）/ ${formatNumber((CN_TAX_BRACKETS[index]?.deduction ?? 0), 0)}（月度）`,
      }))

      return {
        summary: {
          税前月薪: `${formatNumber(salary, 2)} 元`,
          五险一金: `${formatNumber(insurance, 2)} 元`,
          起征点: `${formatNumber(threshold, 2)} 元`,
          专项附加扣除: `${formatNumber(special, 2)} 元`,
          月应纳税所得额: `${formatNumber(monthlyTaxable, 2)} 元`,
          月适用税率: `${round(monthly.rate * 100, 2)}%`,
          月速算扣除数: `${formatNumber(monthly.deduction, 2)} 元`,
          月应缴个税: `${formatNumber(monthly.tax, 2)} 元`,
          月到手工资: `${formatNumber(netMonthly, 2)} 元`,
          年应纳税所得额: `${formatNumber(annualTaxable, 2)} 元`,
          年应缴个税: `${formatNumber(annual.tax, 2)} 元`,
          年到手收入: `${formatNumber(totalNet, 2)} 元`,
          综合税负率: `${round(((annual.tax + bonusTax) / Math.max(salary * 12 + bonus, 1)) * 100, 2)}%`,
        },
        bonusDetail: bonusInfo,
        brackets,
      }
    },
  },

  {
    id: 'discount-calculator',
    name: '折扣计算',
    category: 'calc',
    description: '打折、直降、满减与叠加折扣后的实付金额',
    keywords: ['折扣', '打折', '满减', '优惠', '促销', '价格'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/discount-calculator` },
    fields: [
      { key: 'price', label: '原价（元）', kind: 'number', default: 599, min: 0, colSpan: 8, required: true },
      { key: 'quantity', label: '数量', kind: 'int', default: 1, min: 1, max: 100000, colSpan: 8 },
      { key: 'extra', label: '叠加优惠（% off）', kind: 'number', default: 0, min: 0, max: 100, colSpan: 8, tip: '在第一重优惠后再打折，0 表示不叠加' },
      {
        key: 'mode',
        label: '优惠方式',
        kind: 'radio',
        default: 'ratio',
        options: [
          { label: '折扣（几折）', value: 'ratio' },
          { label: '直降金额', value: 'amount' },
          { label: '百分比立减', value: 'percent' },
          { label: '满减', value: 'full-reduction' },
        ],
      },
      { key: 'discount', label: '折扣值（如 8.5 表示 8.5 折）', kind: 'number', default: 8.5, min: 0, showWhen: (values) => asString(values['mode']) === 'ratio' },
      { key: 'off', label: '直降 / 立减', kind: 'number', default: 50, min: 0, showWhen: (values) => ['amount', 'percent'].includes(asString(values['mode'])) },
      { key: 'threshold', label: '满（元）', kind: 'number', default: 300, min: 0, colSpan: 12, showWhen: (values) => asString(values['mode']) === 'full-reduction' },
      { key: 'reduce', label: '减（元）', kind: 'number', default: 50, min: 0, colSpan: 12, showWhen: (values) => asString(values['mode']) === 'full-reduction' },
    ],
    results: [
      { key: 'summary', label: '价格明细', kind: 'kv' },
      { key: 'steps', label: '计算过程', kind: 'table', copyable: false, columns: [
        { key: 'step', label: '步骤', width: 80 },
        { key: 'action', label: '优惠动作', width: 220 },
        { key: 'amount', label: '优惠金额（元）', width: 150, mono: true },
        { key: 'price', label: '单价（元）', mono: true },
      ] },
    ],
    samples: [
      { label: '8.5 折', values: { mode: 'ratio', discount: 8.5, price: 599 } },
      { label: '满 300 减 50', values: { mode: 'full-reduction', threshold: 300, reduce: 50, price: 599 } },
    ],
    run(values) {
      const price = requireNumber(values, 'price', '原价')
      if (price < 0) throw new ToolError('原价不能为负数')
      const quantity = clamp(asInt(values['quantity'], 1), 1, 100000)
      const mode = asString(values['mode'], 'ratio')
      const extra = clamp(asNumber(values['extra'], 0), 0, 100)

      const steps: Record<string, string>[] = [{ step: '0', action: '原价', amount: '0.00', price: formatNumber(price, 2) }]
      let unit = price

      if (mode === 'ratio') {
        const ratio = asNumber(values['discount'], 10) / 10
        if (ratio < 0 || ratio > 10) throw new ToolError('折扣应在 0 ~ 10 折之间（8.5 表示 8.5 折）')
        const next = price * ratio
        unit = next
        steps.push({ step: '1', action: `打 ${round(ratio * 10, 2)} 折（${round(ratio * 100, 2)}%）`, amount: formatNumber(price - next, 2), price: formatNumber(next, 2) })
      } else if (mode === 'amount') {
        const off = Math.min(asNumber(values['off'], 0), price)
        unit = price - off
        steps.push({ step: '1', action: '直降金额', amount: formatNumber(off, 2), price: formatNumber(unit, 2) })
      } else if (mode === 'percent') {
        const percent = clamp(asNumber(values['off'], 0), 0, 100)
        const next = price * (1 - percent / 100)
        unit = next
        steps.push({ step: '1', action: `立减 ${percent}%`, amount: formatNumber(price - next, 2), price: formatNumber(next, 2) })
      } else {
        const threshold = Math.max(0, asNumber(values['threshold'], 0))
        const reduce = Math.max(0, asNumber(values['reduce'], 0))
        const total = price * quantity
        if (threshold > 0 && total >= threshold) {
          const times = Math.floor(total / threshold)
          const off = Math.min(reduce * times, total)
          unit = (total - off) / quantity
          steps.push({ step: '1', action: `满 ${formatNumber(threshold, 0)} 减 ${formatNumber(reduce, 0)}（满足 ${times} 次）`, amount: formatNumber(off, 2), price: formatNumber(unit, 2) })
        } else {
          steps.push({ step: '1', action: `未满足满减门槛（需满 ${formatNumber(threshold, 0)} 元，当前 ${formatNumber(total, 2)} 元）`, amount: '0.00', price: formatNumber(unit, 2) })
        }
      }

      if (extra > 0) {
        const next = unit * (1 - extra / 100)
        steps.push({ step: '2', action: `叠加优惠 ${extra}% off`, amount: formatNumber((unit - next) * quantity, 2), price: formatNumber(next, 2) })
        unit = next
      }

      const total = unit * quantity
      const originalTotal = price * quantity
      return {
        summary: {
          原价: `${formatNumber(price, 2)} 元`,
          数量: String(quantity),
          优惠方式: mode === 'ratio' ? '折扣' : mode === 'amount' ? '直降金额' : mode === 'percent' ? '百分比立减' : '满减',
          优惠后单价: `${formatNumber(unit, 2)} 元`,
          应付总额: `${formatNumber(total, 2)} 元`,
          原价总额: `${formatNumber(originalTotal, 2)} 元`,
          共节省: `${formatNumber(originalTotal - total, 2)} 元`,
          实际折扣率: `${round((total / (originalTotal || 1)) * 100, 2)}%（相当于 ${round((total / (originalTotal || 1)) * 10, 2)} 折）`,
        },
        steps,
      }
    },
  },

  {
    id: 'vat-calculator',
    name: '增值税计算',
    category: 'calc',
    description: '含税 / 不含税金额互转与税额计算',
    keywords: ['增值税', '税', '含税', '不含税', '发票', 'vat'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/vat-calculator` },
    fields: [
      { key: 'amount', label: '金额（元）', kind: 'number', default: 10000, min: 0, colSpan: 8, required: true },
      {
        key: 'rate',
        label: '税率 / 征收率',
        kind: 'select',
        default: '13',
        colSpan: 8,
        options: [
          { label: '13%（货物、加工修理修配）', value: '13' },
          { label: '9%（交通运输、建筑、农产品）', value: '9' },
          { label: '6%（现代服务、金融、生活服务）', value: '6' },
          { label: '5%（不动产销售/租赁简易计税）', value: '5' },
          { label: '3%（小规模纳税人征收率）', value: '3' },
          { label: '1%（小规模优惠征收率）', value: '1' },
          { label: '0%（出口退免税）', value: '0' },
        ],
      },
      {
        key: 'direction',
        label: '金额口径',
        kind: 'radio',
        default: 'exclude',
        colSpan: 8,
        options: [
          { label: '不含税 → 含税', value: 'exclude' },
          { label: '含税 → 不含税', value: 'include' },
        ],
      },
      { key: 'quantity', label: '数量', kind: 'int', default: 1, min: 1, max: 1000000 },
    ],
    results: [
      { key: 'summary', label: '计算结果', kind: 'kv' },
      { key: 'rates', label: '常用税率说明', kind: 'table', copyable: false, columns: [
        { key: 'rate', label: '税率', width: 90 },
        { key: 'scope', label: '适用范围', width: 300 },
        { key: 'note', label: '备注' },
      ] },
    ],
    docs: '不含税 → 含税：税额 = 不含税金额 × 税率，价税合计 = 不含税金额 × (1 + 税率)。含税 → 不含税：不含税金额 = 价税合计 ÷ (1 + 税率)，税额 = 价税合计 − 不含税金额。',
    samples: [
      { label: '13% 不含税', values: { amount: 10000, rate: '13', direction: 'exclude' } },
      { label: '6% 含税', values: { amount: 10600, rate: '6', direction: 'include' } },
    ],
    run(values) {
      const amount = requireNumber(values, 'amount', '金额')
      if (amount < 0) throw new ToolError('金额不能为负数')
      const rate = asNumber(values['rate'], 13) / 100
      const direction = asString(values['direction'], 'exclude')
      const quantity = clamp(asInt(values['quantity'], 1), 1, 1000000)

      const exclude = direction === 'exclude' ? amount : amount / (1 + rate)
      const tax = exclude * rate
      const include = exclude + tax

      return {
        summary: {
          输入金额: `${formatNumber(amount, 2)} 元（${direction === 'exclude' ? '不含税' : '含税'}）`,
          税率: `${round(rate * 100, 2)}%`,
          不含税单价: `${formatNumber(exclude, 2)} 元`,
          税额单价: `${formatNumber(tax, 2)} 元`,
          价税合计单价: `${formatNumber(include, 2)} 元`,
          数量: String(quantity),
          不含税总额: `${formatNumber(exclude * quantity, 2)} 元`,
          税额总额: `${formatNumber(tax * quantity, 2)} 元`,
          价税合计总额: `${formatNumber(include * quantity, 2)} 元`,
          计算公式: direction === 'exclude'
            ? `税额 = ${formatNumber(amount, 2)} × ${round(rate * 100, 2)}%`
            : `不含税额 = ${formatNumber(amount, 2)} ÷ (1 + ${round(rate * 100, 2)}%)`,
        },
        rates: [
          { rate: '13%', scope: '销售货物、劳务、有形动产租赁、进口货物', note: '一般纳税人主要税率' },
          { rate: '9%', scope: '交通运输、邮政、基础电信、建筑、不动产租赁与销售、农产品', note: '含粮食、自来水、图书等' },
          { rate: '6%', scope: '增值电信、金融、现代服务、生活服务、销售无形资产', note: '服务业常用' },
          { rate: '5%', scope: '不动产销售与租赁等简易计税项目', note: '一般纳税人可选择简易计税' },
          { rate: '3%', scope: '小规模纳税人应税销售行为', note: '征收率' },
          { rate: '1%', scope: '小规模纳税人阶段性优惠', note: '按政策执行期限适用' },
          { rate: '0%', scope: '出口货物、跨境应税行为', note: '退（免）税' },
        ],
      }
    },
  },

  {
    id: 'commission-calculator',
    name: '提成计算',
    category: 'calc',
    description: '固定比例、阶梯提成与底薪 + 提成的收入测算',
    keywords: ['提成', '佣金', '销售', '绩效', '阶梯', 'commission'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/commission-calculator` },
    fields: [
      { key: 'sales', label: '销售额 / 业绩（元）', kind: 'number', default: 260000, min: 0, colSpan: 8, required: true },
      { key: 'salary', label: '底薪（元）', kind: 'number', default: 6000, min: 0, colSpan: 8 },
      { key: 'rate', label: '固定提成比例（%）', kind: 'number', default: 5, min: 0, max: 100, colSpan: 8, showWhen: (values) => asString(values['mode']) === 'fixed' },
      {
        key: 'mode',
        label: '提成方式',
        kind: 'radio',
        default: 'tier',
        options: [
          { label: '固定比例', value: 'fixed' },
          { label: '阶梯提成', value: 'tier' },
        ],
      },
      {
        key: 'tiers',
        label: '阶梯设置（每行：下限-上限:比例%）',
        kind: 'textarea',
        rows: 5,
        mono: true,
        default: '0-100000:3\n100000-500000:5\n500000-:8',
        tip: '上限留空表示无上限；# 开头的行为注释',
        showWhen: (values) => asString(values['mode']) === 'tier',
      },
      { key: 'target', label: '业绩目标（元，可选）', kind: 'number', default: 300000, min: 0, colSpan: 12 },
      { key: 'taxRate', label: '个税预扣比例（%，可选）', kind: 'number', default: 0, min: 0, max: 45, colSpan: 12 },
    ],
    results: [
      { key: 'summary', label: '收入明细', kind: 'kv' },
      { key: 'table', label: '阶梯计算', kind: 'table', copyable: false, columns: [
        { key: 'range', label: '业绩区间（元）', width: 240 },
        { key: 'rate', label: '比例', width: 90 },
        { key: 'amount', label: '区间业绩（元）', width: 160, mono: true },
        { key: 'commission', label: '提成（元）', mono: true },
      ] },
    ],
    samples: [
      { label: '阶梯 26 万', values: { sales: 260000, mode: 'tier' } },
      { label: '固定 5%', values: { sales: 260000, mode: 'fixed', rate: 5 } },
    ],
    run(values) {
      const sales = requireNumber(values, 'sales', '销售额')
      if (sales < 0) throw new ToolError('销售额不能为负数')
      const salary = Math.max(0, asNumber(values['salary'], 0))
      const mode = asString(values['mode'], 'tier')
      const target = Math.max(0, asNumber(values['target'], 0))
      const taxRate = clamp(asNumber(values['taxRate'], 0), 0, 45) / 100

      const table: Record<string, string>[] = []
      let commission = 0
      if (mode === 'fixed') {
        const rate = clamp(asNumber(values['rate'], 5), 0, 100)
        commission = (sales * rate) / 100
        table.push({ range: '全部业绩', rate: `${rate}%`, amount: formatNumber(sales, 2), commission: formatNumber(commission, 2) })
      } else {
        const tiers = parseTiers(asString(values['tiers']))
        for (const tier of tiers) {
          const upper = tier.max === Number.POSITIVE_INFINITY ? sales : Math.min(tier.max, sales)
          const portion = Math.max(0, upper - tier.min)
          const part = (portion * tier.rate) / 100
          commission += part
          table.push({
            range: tier.max === Number.POSITIVE_INFINITY ? `${formatNumber(tier.min, 0)} 以上` : `${formatNumber(tier.min, 0)} ~ ${formatNumber(tier.max, 0)}`,
            rate: `${tier.rate}%`,
            amount: formatNumber(portion, 2),
            commission: formatNumber(part, 2),
          })
        }
      }

      const gross = salary + commission
      const tax = gross * taxRate
      const net = gross - tax
      const summary: Record<string, string> = {
        销售额: `${formatNumber(sales, 2)} 元`,
        提成方式: mode === 'fixed' ? '固定比例' : '阶梯提成',
        提成金额: `${formatNumber(commission, 2)} 元`,
        底薪: `${formatNumber(salary, 2)} 元`,
        税前收入: `${formatNumber(gross, 2)} 元`,
        综合提成率: `${round((commission / Math.max(sales, 1)) * 100, 2)}%`,
      }
      if (taxRate > 0) {
        summary['预扣个税'] = `${formatNumber(tax, 2)} 元（${round(taxRate * 100, 2)}%）`
        summary['税后收入'] = `${formatNumber(net, 2)} 元`
      }
      if (target > 0) {
        summary['业绩目标'] = `${formatNumber(target, 2)} 元`
        summary['目标完成率'] = `${round((sales / target) * 100, 2)}%`
        summary['距目标差额'] = sales >= target ? '已达成' : `${formatNumber(target - sales, 2)} 元`
      }
      return { summary, table }
    },
  },

  {
    id: 'currency-converter',
    name: '货币汇率换算',
    category: 'calc',
    description: '常见货币兑换换算（内置参考汇率，实时汇率由后端提供）',
    keywords: ['汇率', '货币', '美元', '人民币', '兑换', 'currency'],
    kind: 'transform',
    api: { method: 'GET', path: `${CATEGORY}/currency-converter`, note: '后端对接实时汇率源（如 exchangerate.host）并缓存，返回 rate 与 updatedAt' },
    fields: [
      { key: 'amount', label: '金额', kind: 'number', default: 100, min: 0, colSpan: 8, required: true },
      { key: 'from', label: '源币种', kind: 'select', default: 'USD', options: currencyOptions(), colSpan: 8 },
      { key: 'to', label: '目标币种', kind: 'select', default: 'CNY', options: currencyOptions(), colSpan: 8 },
    ],
    results: [
      { key: 'result', label: '换算结果', kind: 'text' },
      { key: 'info', label: '汇率详情', kind: 'kv' },
      { key: 'table', label: '全部币种对照', kind: 'table', copyable: false, columns: [
        { key: 'code', label: '代码', width: 80, mono: true },
        { key: 'name', label: '币种', width: 160 },
        { key: 'symbol', label: '符号', width: 80 },
        { key: 'amount', label: '金额', mono: true },
      ] },
    ],
    docs: '本地模式使用内置静态参考汇率（以人民币为中间价折算），仅用于估算；开启后端模式后由服务器返回实时汇率与更新时间。',
    samples: [
      { label: 'USD → CNY', values: { amount: 100, from: 'USD', to: 'CNY' } },
      { label: 'CNY → JPY', values: { amount: 1000, from: 'CNY', to: 'JPY' } },
    ],
    run(values) {
      const amount = requireNumber(values, 'amount', '金额')
      const from = asString(values['from'], 'USD')
      const to = asString(values['to'], 'CNY')
      const fromRate = CURRENCY_RATES[from]?.cny
      const toRate = CURRENCY_RATES[to]?.cny
      if (fromRate === undefined) throw new ToolError(`不支持的币种：${from}`)
      if (toRate === undefined) throw new ToolError(`不支持的币种：${to}`)

      const cny = amount * fromRate
      const converted = cny / toRate
      const rate = fromRate / toRate

      return {
        result: `${formatNumber(amount, 2)} ${from} = ${formatNumber(converted, 2)} ${to}`,
        info: {
          源币种: `${from} ${CURRENCY_RATES[from]?.name ?? ''}`,
          目标币种: `${to} ${CURRENCY_RATES[to]?.name ?? ''}`,
          汇率: `1 ${from} = ${round(rate, 6)} ${to}`,
          反向汇率: `1 ${to} = ${round(1 / rate, 6)} ${from}`,
          折人民币: `${formatNumber(cny, 2)} 元`,
          汇率口径: '内置静态参考汇率（非实时）',
          实时汇率: '开启后端模式后由 GET /api/v1/calc/currency-converter 返回',
        },
        table: Object.entries(CURRENCY_RATES).map(([code, item]) => ({
          code,
          name: item.name,
          symbol: item.symbol,
          amount: formatNumber(cny / item.cny, 2),
        })),
      }
    },
  },

  converterTool(
    'length-convert',
    '长度换算',
    '纳米、毫米、米、千米、英寸、英尺、海里、光年等长度单位互转',
    ['长度', '换算', '米', '千米', '英寸', '英尺', 'length'],
    LENGTH_UNITS,
    '长度',
    'm',
    'ft',
    1,
  ),

  converterTool(
    'weight-convert',
    '重量换算',
    '克、千克、吨、斤、两、磅、盎司等重量单位互转',
    ['重量', '质量', '千克', '斤', '磅', '盎司', 'weight'],
    WEIGHT_UNITS,
    '重量',
    'kg',
    'jin',
    1,
  ),

  converterTool(
    'area-convert',
    '面积换算',
    '平方米、公顷、亩、平方公里、平方英尺、英亩等面积单位互转',
    ['面积', '平方米', '亩', '公顷', '平方公里', 'acre'],
    AREA_UNITS,
    '面积',
    'm2',
    'mu',
    100,
  ),

  converterTool(
    'speed-convert',
    '速度换算',
    '米/秒、千米/时、英里/时、节、马赫、光速等速度单位互转',
    ['速度', 'km/h', 'mph', '节', '马赫', '光速'],
    SPEED_UNITS,
    '速度',
    'km_h',
    'm_s',
    100,
  ),

  converterTool(
    'data-size-convert',
    '存储容量换算',
    'bit、B、KB、MB、GB、TB 与 KiB/MiB/GiB（1024 进制）互转',
    ['存储', '容量', '字节', 'KB', 'MB', 'GB', 'bit', '带宽'],
    DATA_UNITS,
    '存储',
    'GB',
    'MiB',
    1,
  ),

  {
    id: 'temperature-convert',
    name: '温度换算',
    category: 'calc',
    description: '摄氏度、华氏度、开尔文、兰氏度互转',
    keywords: ['温度', '摄氏度', '华氏度', '开尔文', 'temperature'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/temperature-convert` },
    fields: [
      { key: 'value', label: '温度值', kind: 'number', default: 25, colSpan: 8, required: true },
      { key: 'from', label: '源单位', kind: 'select', default: 'c', options: TEMPERATURE_SCALES.map((item) => ({ label: item.label, value: item.value })), colSpan: 8 },
      { key: 'to', label: '目标单位', kind: 'select', default: 'f', options: TEMPERATURE_SCALES.map((item) => ({ label: item.label, value: item.value })), colSpan: 8 },
    ],
    results: [
      { key: 'result', label: '换算结果', kind: 'text' },
      { key: 'info', label: '换算详情', kind: 'kv' },
      { key: 'table', label: '全部温标', kind: 'table', copyable: false, columns: [
        { key: 'scale', label: '温标', width: 100 },
        { key: 'value', label: '数值', width: 120, mono: true },
        { key: 'formula', label: '换算公式' },
      ] },
    ],
    samples: [
      { label: '25°C', values: { value: 25, from: 'c', to: 'f' } },
      { label: '98.6°F', values: { value: 98.6, from: 'f', to: 'c' } },
      { label: '300K', values: { value: 300, from: 'k', to: 'c' } },
    ],
    run(values) {
      const value = requireNumber(values, 'value', '温度值')
      const from = asString(values['from'], 'c') as TemperatureScale
      const to = asString(values['to'], 'f') as TemperatureScale
      const celsius = toCelsius(value, from)
      const converted = fromCelsius(celsius, to)
      const label = (scale: TemperatureScale): string => TEMPERATURE_SCALES.find((item) => item.value === scale)?.label ?? scale
      return {
        result: `${formatCalcResult(value)} ${label(from)} = ${formatCalcResult(converted)} ${label(to)}`,
        info: {
          摄氏度: `${round(celsius, 4)} °C`,
          华氏度: `${round(fromCelsius(celsius, 'f'), 4)} °F`,
          开尔文: `${round(fromCelsius(celsius, 'k'), 4)} K`,
          兰氏度: `${round(fromCelsius(celsius, 'r'), 4)} °R`,
          距绝对零度: `${round(celsius + 273.15, 4)} K`,
          水的状态: celsius <= 0 ? '低于冰点（结冰）' : celsius >= 100 ? '高于沸点（标准大气压下沸腾）' : '液态水区间',
          人体参考: celsius > 37.3 ? '高于正常体温' : celsius >= 36 && celsius <= 37.3 ? '接近人体体温区间' : '低于人体体温',
          换算公式: `${label(from)} → °C → ${label(to)}`,
        },
        table: TEMPERATURE_SCALES.map((item) => ({
          scale: item.label,
          value: formatCalcResult(fromCelsius(celsius, item.value)),
          formula:
            item.value === 'c'
              ? '°C = (°F − 32) × 5/9 = K − 273.15'
              : item.value === 'f'
                ? '°F = °C × 9/5 + 32'
                : item.value === 'k'
                  ? 'K = °C + 273.15'
                  : '°R = (°C + 273.15) × 9/5',
        })),
      }
    },
  },
]
