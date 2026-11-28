import type { ToolDefinition } from '@/core/types'
import { asBool, asNumber, asString, round, ToolError } from '@/lib/common'
import {
  amountToChinese,
  amountToEnglish,
  chineseAmountToNumber,
  convertRadix,
  formatNumber,
  fromRoman,
  fromScientific,
  integerToChinese,
  parseAmount,
  toRoman,
  toScientific,
} from './lib'

const CATEGORY = '/number'

export const numberTools: ToolDefinition[] = [
  {
    id: 'amount-to-cn-uppercase',
    name: '数字转中文大写金额',
    category: 'number',
    description: '把阿拉伯数字金额转换为「壹佰贰拾叁元肆角伍分」形式的中文大写金额',
    keywords: ['金额', '大写', '人民币', '财务', 'money', 'amount'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/amount-to-cn-uppercase` },
    fields: [
      {
        key: 'amount',
        label: '金额',
        kind: 'text',
        default: '123.45',
        placeholder: '例如 123.45',
        mono: true,
        required: true,
        tip: '整数部分最多 16 位，超过 2 位小数会自动四舍五入到分',
      },
      {
        key: 'yuanChar',
        label: '元位用字',
        kind: 'radio',
        default: '元',
        colSpan: 12,
        options: [
          { label: '元', value: '元' },
          { label: '圆', value: '圆' },
        ],
      },
      {
        key: 'zeroSuffix',
        label: '结尾用字',
        kind: 'radio',
        default: '整',
        colSpan: 12,
        options: [
          { label: '整', value: '整' },
          { label: '正', value: '正' },
        ],
      },
      { key: 'prefix', label: '添加「人民币」前缀', kind: 'switch', default: false, colSpan: 12 },
      { key: 'keepZeroSuffix', label: '无角分时保留结尾字', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'result', label: '中文大写金额', kind: 'text' },
      { key: 'normalized', label: '规范化金额', kind: 'text', colSpan: 12 },
      { key: 'reading', label: '读法', kind: 'text', colSpan: 12 },
    ],
    samples: [
      { label: '123.45', values: { amount: '123.45' } },
      { label: '105.06', values: { amount: '105.06' } },
      { label: '一亿零一万零一', values: { amount: '100010001' } },
    ],
    run(values) {
      const amount = asString(values['amount'])
      const result = amountToChinese(amount, {
        upper: true,
        yuanChar: asString(values['yuanChar'], '元') as '元' | '圆',
        zeroSuffix: asString(values['zeroSuffix'], '整') as '整' | '正',
        prefix: asBool(values['prefix']),
        keepZeroSuffix: asBool(values['keepZeroSuffix'], true),
      })
      const parsed = parseAmount(amount)
      const normalized = `${parsed.negative ? '-' : ''}${parsed.intPart}.${parsed.decPart}`
      return {
        result,
        normalized,
        reading: amountToChinese(amount, { upper: false, prefix: false }),
      }
    },
  },

  {
    id: 'cn-uppercase-to-amount',
    name: '中文大写金额转数字',
    category: 'number',
    description: '把「壹佰元整」这样的中文金额反解析为阿拉伯数字，支持大小写与繁体混排',
    keywords: ['中文金额', '反解析', '大写转数字', '壹佰元'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/cn-uppercase-to-amount` },
    fields: [
      {
        key: 'text',
        label: '中文金额',
        kind: 'textarea',
        rows: 3,
        default: '壹佰贰拾叁元肆角伍分',
        placeholder: '例如 壹佰贰拾叁元肆角伍分',
        required: true,
        tip: '可带「人民币」前缀、「圆/元」、「整/正」，负数用「负」开头',
      },
    ],
    results: [
      { key: 'value', label: '数字金额', kind: 'text', colSpan: 12 },
      { key: 'formatted', label: '千分位格式', kind: 'text', colSpan: 12 },
      { key: 'uppercase', label: '回写大写（用于校验）', kind: 'text' },
    ],
    samples: [
      { label: '壹佰元', values: { text: '壹佰元' } },
      { label: '伍分', values: { text: '伍分' } },
      { label: '一佰一拾元整', values: { text: '一佰一拾元整' } },
    ],
    run(values) {
      const text = asString(values['text'])
      const value = chineseAmountToNumber(text)
      const [intPart, decPart] = value.replace('-', '').split('.')
      const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return {
        value,
        formatted: `${value.startsWith('-') ? '-' : ''}${grouped}${decPart ? `.${decPart}` : ''}`,
        uppercase: amountToChinese(value, { upper: true }),
      }
    },
  },

  {
    id: 'amount-to-rmb-bill',
    name: '数字转人民币大写',
    category: 'number',
    description: '按票据填写规范输出人民币大写金额行，同时给出小写金额与规范校验结果',
    keywords: ['票据', '支票', '人民币大写', '财务规范', 'bill'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/amount-to-rmb-bill` },
    fields: [
      {
        key: 'amount',
        label: '金额',
        kind: 'text',
        default: '10506.00',
        placeholder: '例如 10506.00',
        mono: true,
        required: true,
      },
      { key: 'withPrefix', label: '包含「人民币」字样', kind: 'switch', default: true, colSpan: 12 },
      { key: 'sealLine', label: '输出票据填写行', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'uppercase', label: '大写金额（票据规范）', kind: 'text' },
      { key: 'lowercase', label: '小写金额', kind: 'text', colSpan: 12 },
      { key: 'billLine', label: '票据填写行', kind: 'textarea' },
      { key: 'checks', label: '规范校验', kind: 'kv' },
    ],
    samples: [
      { label: '10506.00', values: { amount: '10506.00' } },
      { label: '0.05', values: { amount: '0.05' } },
      { label: '1234567.89', values: { amount: '1234567.89' } },
    ],
    docs: [
      '票据填写规范要点：',
      '1. 大写金额前须写明「人民币」字样，且与大写金额之间不得留空格；',
      '2. 金额到「元」或「角」为止的，后面须写「整」或「正」；有「分」时不写；',
      '3. 阿拉伯数字中间有 0 时，中文大写要写「零」，如 ￥1409.50 → 人民币壹仟肆佰零玖元伍角整；',
      '4. 阿拉伯数字元位是 0 且角位不是 0 时，中文大写可只写角分，如 ￥0.50 → 人民币伍角整。',
    ].join('\n'),
    run(values) {
      const amount = asString(values['amount'])
      const withPrefix = asBool(values['withPrefix'], true)
      const parsed = parseAmount(amount)
      const uppercase = amountToChinese(amount, {
        upper: true,
        prefix: withPrefix,
        yuanChar: '元',
        zeroSuffix: '整',
      })
      const sign = parsed.negative ? '-' : ''
      const lowercase = `${sign}￥${parsed.intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${parsed.decPart}`

      const jiao = Number(parsed.decPart[0] ?? '0')
      const fen = Number(parsed.decPart[1] ?? '0')
      const checks: Record<string, string> = {
        '是否含「人民币」前缀': withPrefix ? '是' : '否',
        '结尾字': fen === 0 ? (jiao === 0 ? '整（无角分）' : '整（有角无分）') : '无（有分不写整）',
        '零的写法':
          parsed.intPart.includes('0') && !/^0+$/.test(parsed.intPart)
            ? '中间零需写「零」，已处理'
            : '无中间零',
        '小数位': `${parsed.decPart} 位（已补足到分）`,
        '是否可入账': parsed.negative ? '负数金额，票据一般不使用' : '符合规范',
      }

      return {
        uppercase,
        lowercase,
        billLine: asBool(values['sealLine'], true)
          ? `大写：${uppercase}\n小写：${lowercase}`
          : uppercase,
        checks,
      }
    },
  },

  {
    id: 'amount-to-english',
    name: '数字转英文金额',
    category: 'number',
    description: '把金额转换为英文读法，支持纯数字读法与支票货币格式（Dollars and Cents）',
    keywords: ['英文金额', 'english', 'check', 'cheque', 'dollar'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/amount-to-english` },
    fields: [
      {
        key: 'amount',
        label: '金额',
        kind: 'text',
        default: '123',
        placeholder: '例如 123.45',
        mono: true,
        required: true,
      },
      {
        key: 'style',
        label: '输出风格',
        kind: 'radio',
        default: 'plain',
        options: [
          { label: '纯数字读法', value: 'plain' },
          { label: '支票货币格式', value: 'currency' },
        ],
      },
      { key: 'useAnd', label: '百位后加 and（英式）', kind: 'switch', default: true, colSpan: 8 },
      { key: 'uppercase', label: '全大写', kind: 'switch', default: false, colSpan: 8 },
      { key: 'currencyUnit', label: '货币单位', kind: 'text', default: 'Dollars', colSpan: 8, showWhen: (v) => v['style'] === 'currency' },
      { key: 'centUnit', label: '辅币单位', kind: 'text', default: 'Cents', colSpan: 8, showWhen: (v) => v['style'] === 'currency' },
    ],
    results: [{ key: 'english', label: '英文金额', kind: 'textarea' }],
    samples: [
      { label: '123', values: { amount: '123' } },
      { label: '1234.56', values: { amount: '1234.56' } },
      { label: '1000000', values: { amount: '1000000' } },
    ],
    run(values) {
      return {
        english: amountToEnglish(asString(values['amount']), {
          style: asString(values['style'], 'plain') as 'plain' | 'currency',
          useAnd: asBool(values['useAnd'], true),
          uppercase: asBool(values['uppercase']),
          currencyUnit: asString(values['currencyUnit'], 'Dollars'),
          centUnit: asString(values['centUnit'], 'Cents'),
        }),
      }
    },
  },

  {
    id: 'radix-convert',
    name: '进制转换',
    category: 'number',
    description: '在二、八、十、十六及任意 2~36 进制之间互转，基于 BigInt 支持超长数值',
    keywords: ['进制', 'binary', 'hex', 'octal', 'base', 'radix'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/radix-convert` },
    fields: [
      {
        key: 'value',
        label: '数值',
        kind: 'text',
        default: '255',
        placeholder: '例如 255 或 ff',
        mono: true,
        required: true,
        tip: '可使用下划线或空格分隔，0x / 0b / 0o 前缀会被自动忽略',
      },
      {
        key: 'from',
        label: '源进制',
        kind: 'select',
        default: 10,
        colSpan: 12,
        options: [
          { label: '二进制 (2)', value: 2 },
          { label: '八进制 (8)', value: 8 },
          { label: '十进制 (10)', value: 10 },
          { label: '十六进制 (16)', value: 16 },
          { label: '三十二进制 (32)', value: 32 },
          { label: '三十六进制 (36)', value: 36 },
        ],
      },
      { key: 'grouping', label: '按 4 位分组显示', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'bin', label: '二进制 BIN', kind: 'text' },
      { key: 'oct', label: '八进制 OCT', kind: 'text', colSpan: 8 },
      { key: 'dec', label: '十进制 DEC', kind: 'text', colSpan: 8 },
      { key: 'hex', label: '十六进制 HEX', kind: 'text', colSpan: 8 },
      { key: 'base32', label: '三十二进制', kind: 'text', colSpan: 8 },
      { key: 'base36', label: '三十六进制', kind: 'text', colSpan: 8 },
      { key: 'bits', label: '位长 / 字节数', kind: 'text', colSpan: 8 },
    ],
    samples: [
      { label: '255', values: { value: '255', from: 10 } },
      { label: 'ff', values: { value: 'ff', from: 16 } },
      { label: '10110', values: { value: '10110', from: 2 } },
    ],
    run(values) {
      const raw = asString(values['value'])
      const from = asNumber(values['from'], 10)
      const grouping = asBool(values['grouping'])
      const group = (text: string, size: number): string => {
        if (!grouping) return text
        const sign = text.startsWith('-') ? '-' : ''
        const body = sign ? text.slice(1) : text
        return sign + body.replace(new RegExp(`\\B(?=(\\d{${size}})+(?!\\d))`, 'g'), ' ')
      }
      const dec = convertRadix(raw, from, 10)
      const unsignedDec = dec.replace('-', '')
      const bitLength = unsignedDec === '0' ? 0 : BigInt(unsignedDec).toString(2).length
      return {
        bin: group(convertRadix(raw, from, 2), 4),
        oct: group(convertRadix(raw, from, 8), 3),
        dec,
        hex: group(convertRadix(raw, from, 16).toUpperCase(), 4),
        base32: convertRadix(raw, from, 32).toUpperCase(),
        base36: convertRadix(raw, from, 36).toUpperCase(),
        bits: `${bitLength} bit / ${Math.ceil(bitLength / 8)} byte`,
      }
    },
  },

  {
    id: 'roman-numeral',
    name: '整数与罗马数字互转',
    category: 'number',
    description: '整数转罗马数字（2026 → MMXXVI）以及罗马数字反解析为整数',
    keywords: ['罗马数字', 'roman', 'MMXXVI'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/roman-numeral` },
    fields: [
      {
        key: 'mode',
        label: '转换方向',
        kind: 'radio',
        default: 'toRoman',
        options: [
          { label: '整数 → 罗马', value: 'toRoman' },
          { label: '罗马 → 整数', value: 'toNumber' },
        ],
      },
      {
        key: 'input',
        label: '输入',
        kind: 'text',
        default: '2026',
        placeholder: '整数 1~3999，或 M D C L X V I',
        mono: true,
        required: true,
      },
    ],
    results: [
      { key: 'result', label: '转换结果', kind: 'text', colSpan: 12 },
      { key: 'breakdown', label: '拆解', kind: 'text', colSpan: 12 },
    ],
    samples: [
      { label: '2026', values: { mode: 'toRoman', input: '2026' } },
      { label: 'MMXXVI', values: { mode: 'toNumber', input: 'MMXXVI' } },
      { label: '3999', values: { mode: 'toRoman', input: '3999' } },
    ],
    run(values) {
      const input = asString(values['input'])
      const toRomanMode = asString(values['mode']) === 'toRoman'
      if (toRomanMode) {
        const value = Math.trunc(asNumber(input, Number.NaN))
        if (!Number.isFinite(value)) throw new ToolError('请输入有效整数')
        const result = toRoman(value)
        return { result, breakdown: result.split('').join(' + ') }
      }
      const value = fromRoman(input)
      return { result: String(value), breakdown: toRoman(value).split('').join(' + ') }
    },
  },

  {
    id: 'number-to-chinese',
    name: '数字转中文',
    category: 'number',
    description: '把数字转成中文读法，123 → 一百二十三，可切换财务大写',
    keywords: ['中文数字', '读法', '一百二十三'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/number-to-chinese` },
    fields: [
      {
        key: 'input',
        label: '数字',
        kind: 'text',
        default: '123',
        placeholder: '例如 123 或 -20260808',
        mono: true,
        required: true,
        tip: '支持负数与小数，整数部分最多 16 位',
      },
      {
        key: 'upper',
        label: '使用财务大写',
        kind: 'switch',
        default: false,
        colSpan: 8,
        tip: '壹贰叁肆伍陆柒捌玖',
      },
      { key: 'perLine', label: '整数与小数分行输出', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'chinese', label: '中文读法', kind: 'textarea' },
      { key: 'digits', label: '逐字读法', kind: 'text' },
    ],
    samples: [
      { label: '123', values: { input: '123' } },
      { label: '20260808', values: { input: '20260808' } },
      { label: '-10086.5', values: { input: '-10086.5' } },
    ],
    run(values) {
      const input = asString(values['input']).trim()
      const upper = asBool(values['upper'])
      const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(input)
      if (!match) throw new ToolError('请输入有效数字')
      const negative = match[1] === '-'
      const intPart = (match[2] ?? '0').replace(/^0+(?=\d)/, '')
      const decPart = match[3] ?? ''
      if (intPart.length > 16) throw new ToolError('整数部分最多 16 位')

      const digits = upper
        ? ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖']
        : ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']

      const intText = integerToChinese(intPart, upper)
      const decText = decPart
        ? `点${decPart
            .split('')
            .map((char) => digits[Number(char)] ?? '')
            .join('')}`
        : ''

      const chinese = asBool(values['perLine'])
        ? `${negative ? '负' : ''}${intText}${decText ? `\n小数部分：${decText}` : ''}`
        : `${negative ? '负' : ''}${intText}${decText}`

      return {
        chinese,
        digits: `${negative ? '负 ' : ''}${input
          .replace('-', '')
          .split('')
          .map((char) => (char === '.' ? '点' : (digits[Number(char)] ?? char)))
          .join(' ')}`,
      }
    },
  },

  {
    id: 'number-to-traditional',
    name: '数字转繁体中文',
    category: 'number',
    description: '把简体数字读法转换为繁体，基于 OpenCC 词典，支持台/港/日多种标准',
    keywords: ['繁体', 'traditional', 'opencc', '壹貳參'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/number-to-traditional` },
    fields: [
      {
        key: 'input',
        label: '数字或中文',
        kind: 'textarea',
        rows: 3,
        default: '1234567.89',
        placeholder: '可输入阿拉伯数字，也可直接输入简体中文',
        required: true,
      },
      {
        key: 'target',
        label: '繁体标准',
        kind: 'radio',
        default: 'tw',
        colSpan: 12,
        options: [
          { label: '台湾 (tw)', value: 'tw' },
          { label: '香港 (hk)', value: 'hk' },
          { label: '日本 (jp)', value: 'jp' },
        ],
      },
      { key: 'upper', label: '使用财务大写数字', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'simplified', label: '简体', kind: 'textarea' },
      { key: 'traditional', label: '繁体', kind: 'textarea' },
    ],
    samples: [
      { label: '1234567.89', values: { input: '1234567.89' } },
      { label: '一亿零五万', values: { input: '一亿零五万', upper: false } },
    ],
    async run(values) {
      const input = asString(values['input']).trim()
      if (!input) throw new ToolError('请输入内容')
      const target = asString(values['target'], 'tw') as 'tw' | 'hk' | 'jp'
      const upper = asBool(values['upper'], true)

      const isNumber = /^[+-]?\d+(\.\d+)?$/.test(input)
      const simplified = isNumber
        ? amountToChinese(input, { upper, prefix: false, yuanChar: '元', zeroSuffix: '整' })
        : input

      const { Converter } = await import('opencc-js')
      const convert = Converter({ from: 'cn', to: target })
      return { simplified, traditional: convert(simplified) }
    },
  },

  {
    id: 'scientific-notation',
    name: '科学计数法转换',
    category: 'number',
    description: '普通数字与科学计数法互转，1234500 ↔ 1.2345e+6，可指定有效数字位数',
    keywords: ['科学计数法', 'scientific', 'exponent', 'e'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/scientific-notation` },
    fields: [
      {
        key: 'mode',
        label: '转换方向',
        kind: 'radio',
        default: 'toScientific',
        options: [
          { label: '普通 → 科学计数法', value: 'toScientific' },
          { label: '科学计数法 → 普通', value: 'toPlain' },
        ],
      },
      {
        key: 'input',
        label: '输入',
        kind: 'text',
        default: '1234500',
        placeholder: '例如 1234500 或 1.23e-5',
        mono: true,
        required: true,
      },
      {
        key: 'precision',
        label: '尾数小数位数',
        kind: 'slider',
        default: 4,
        min: 0,
        max: 15,
        colSpan: 12,
        showWhen: (v) => v['mode'] === 'toScientific',
      },
    ],
    results: [
      { key: 'result', label: '转换结果', kind: 'text' },
      { key: 'scientific', label: '科学计数法形式', kind: 'text', colSpan: 12 },
      { key: 'plain', label: '普通形式', kind: 'text', colSpan: 12 },
      { key: 'detail', label: '拆解', kind: 'kv' },
    ],
    samples: [
      { label: '1234500', values: { mode: 'toScientific', input: '1234500' } },
      { label: '1.23e-5', values: { mode: 'toPlain', input: '1.23e-5' } },
      { label: '6.02e23', values: { mode: 'toPlain', input: '6.02e23' } },
    ],
    run(values) {
      const input = asString(values['input'])
      const toScientificMode = asString(values['mode']) === 'toScientific'
      const precision = asNumber(values['precision'], 4)

      const result = toScientificMode
        ? toScientific(input, precision)
        : fromScientific(input)
      const plain = fromScientific(input.startsWith('e') ? result : input)
      const scientific = toScientificMode ? result : toScientific(input, precision)

      const match = /^([+-]?[\d.]+)e([+-]?\d+)$/i.exec(scientific)
      const mantissa = match?.[1] ?? scientific
      const exponent = Number(match?.[2] ?? 0)

      return {
        result,
        scientific,
        plain,
        detail: {
          尾数: mantissa,
          指数: String(exponent),
          '展开式': `${mantissa} × 10^${exponent}`,
          '数量级': exponent >= 0 ? `10 的 ${exponent} 次方` : `10 的负 ${-exponent} 次方`,
        },
      }
    },
  },

  {
    id: 'number-format',
    name: '数字格式化',
    category: 'number',
    description: '千分位分隔、保留小数位、指定舍入方式，并可添加货币前后缀',
    keywords: ['千分位', '格式化', '小数位', 'format', 'thousands'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/number-format` },
    fields: [
      {
        key: 'input',
        label: '数字',
        kind: 'text',
        default: '1234567.891',
        placeholder: '例如 1234567.891',
        mono: true,
        required: true,
      },
      { key: 'decimals', label: '保留小数位', kind: 'slider', default: 2, min: 0, max: 10, colSpan: 12 },
      {
        key: 'roundMode',
        label: '舍入方式',
        kind: 'select',
        default: 'half-up',
        colSpan: 12,
        options: [
          { label: '四舍五入', value: 'half-up' },
          { label: '银行家舍入（五成双）', value: 'half-even' },
          { label: '向上取整', value: 'ceil' },
          { label: '向下取整', value: 'floor' },
          { label: '直接截断', value: 'trunc' },
        ],
      },
      { key: 'thousands', label: '千分位分隔', kind: 'switch', default: true, colSpan: 8 },
      { key: 'padding', label: '补足小数位零', kind: 'switch', default: true, colSpan: 8 },
      { key: 'prefix', label: '前缀', kind: 'text', default: '￥', colSpan: 4 },
      { key: 'suffix', label: '后缀', kind: 'text', default: '', colSpan: 4 },
    ],
    results: [
      { key: 'formatted', label: '格式化结果', kind: 'text' },
      { key: 'plain', label: '无前后缀', kind: 'text', colSpan: 12 },
      { key: 'rounded', label: '仅舍入', kind: 'text', colSpan: 12 },
    ],
    samples: [
      { label: '1234567.891', values: { input: '1234567.891' } },
      { label: '0.005', values: { input: '0.005', decimals: 2 } },
      { label: '-9876543.21', values: { input: '-9876543.21' } },
    ],
    run(values) {
      const input = asString(values['input'])
      const options = {
        decimals: asNumber(values['decimals'], 2),
        thousands: asBool(values['thousands'], true),
        roundMode: asString(values['roundMode'], 'half-up') as
          | 'half-up'
          | 'half-even'
          | 'ceil'
          | 'floor'
          | 'trunc',
        prefix: asString(values['prefix']),
        suffix: asString(values['suffix']),
        padding: asBool(values['padding'], true),
      }
      const formatted = formatNumber(input, options)
      const plain = formatNumber(input, { ...options, prefix: '', suffix: '' })
      const numeric = Number(input.replace(/,/g, ''))
      if (!Number.isFinite(numeric)) throw new ToolError('请输入有效数字')
      return { formatted, plain, rounded: String(round(numeric, options.decimals)) }
    },
  },

  {
    id: 'percent-calc',
    name: '百分比计算',
    category: 'number',
    description: '数字与百分比互转、求占比、求涨跌幅、求某个百分比对应的数值',
    keywords: ['百分比', 'percent', '占比', '增长率', '折扣'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/percent-calc` },
    fields: [
      {
        key: 'mode',
        label: '计算类型',
        kind: 'select',
        default: 'toPercent',
        options: [
          { label: '小数 → 百分比', value: 'toPercent' },
          { label: '百分比 → 小数', value: 'toDecimal' },
          { label: 'A 是 B 的百分之几', value: 'ratio' },
          { label: 'A 到 B 的涨跌幅', value: 'change' },
          { label: '求 A 的 B% 是多少', value: 'of' },
        ],
      },
      { key: 'value', label: '数值', kind: 'text', default: '0.1234', mono: true, colSpan: 12, showWhen: (v) => v['mode'] === 'toPercent' },
      { key: 'percent', label: '百分比（%）', kind: 'text', default: '12.34', mono: true, colSpan: 12, showWhen: (v) => v['mode'] === 'toDecimal' },
      { key: 'a', label: 'A', kind: 'text', default: '30', mono: true, colSpan: 12, showWhen: (v) => ['ratio', 'change', 'of'].includes(asString(v['mode'])) },
      { key: 'b', label: 'B', kind: 'text', default: '120', mono: true, colSpan: 12, showWhen: (v) => ['ratio', 'change', 'of'].includes(asString(v['mode'])) },
      { key: 'decimals', label: '结果小数位', kind: 'slider', default: 4, min: 0, max: 10 },
    ],
    results: [
      { key: 'result', label: '计算结果', kind: 'text' },
      { key: 'formula', label: '计算过程', kind: 'textarea' },
    ],
    samples: [
      { label: '0.1234 → %', values: { mode: 'toPercent', value: '0.1234' } },
      { label: '30 / 120', values: { mode: 'ratio', a: '30', b: '120' } },
      { label: '涨幅 100→135', values: { mode: 'change', a: '100', b: '135' } },
    ],
    run(values) {
      const mode = asString(values['mode'], 'toPercent')
      const decimals = asNumber(values['decimals'], 4)
      const percentOf = (value: number): string => `${round(value * 100, decimals)}%`

      if (mode === 'toPercent') {
        const value = asNumber(values['value'], Number.NaN)
        if (!Number.isFinite(value)) throw new ToolError('请输入有效数值')
        return {
          result: percentOf(value),
          formula: `${value} × 100% = ${percentOf(value)}\n等价分数：${value} = ${round(value, decimals + 2)}`,
        }
      }

      if (mode === 'toDecimal') {
        const percent = asNumber(String(values['percent'] ?? '').replace('%', ''), Number.NaN)
        if (!Number.isFinite(percent)) throw new ToolError('请输入有效百分比')
        const decimal = round(percent / 100, decimals + 2)
        return { result: String(decimal), formula: `${percent}% ÷ 100 = ${decimal}` }
      }

      const a = asNumber(values['a'], Number.NaN)
      const b = asNumber(values['b'], Number.NaN)
      if (!Number.isFinite(a) || !Number.isFinite(b)) throw new ToolError('请输入有效的 A 与 B')

      if (mode === 'ratio') {
        if (b === 0) throw new ToolError('B 不能为 0')
        const ratio = a / b
        return {
          result: percentOf(ratio),
          formula: `A ÷ B × 100% = ${a} ÷ ${b} × 100% = ${percentOf(ratio)}\n即 A 是 B 的 ${percentOf(ratio)}`,
        }
      }

      if (mode === 'change') {
        if (a === 0) throw new ToolError('A 不能为 0')
        const change = (b - a) / Math.abs(a)
        return {
          result: `${change >= 0 ? '+' : ''}${percentOf(change)}`,
          formula: [
            '(B - A) ÷ |A| × 100%',
            `= (${b} - ${a}) ÷ ${Math.abs(a)} × 100%`,
            `= ${percentOf(change)}`,
            change >= 0 ? `增长 ${percentOf(change)}` : `下降 ${percentOf(-change)}`,
            `差值：${round(b - a, decimals)}`,
          ].join('\n'),
        }
      }

      const portion = round((a * b) / 100, decimals)
      return {
        result: String(portion),
        formula: `A × B% = ${a} × ${b}% = ${portion}`,
      }
    },
  },

  {
    id: 'letter-case',
    name: '大小写字母转换',
    category: 'number',
    description: '一键在全大写、全小写、首字母大写与大小写互换之间转换文本',
    keywords: ['大小写', 'upper', 'lower', 'capitalize', 'ABC', 'abc'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/letter-case` },
    fields: [
      {
        key: 'text',
        label: '文本',
        kind: 'textarea',
        rows: 5,
        default: 'Hello World 2026',
        placeholder: '输入需要转换的文本',
        required: true,
        mono: false,
      },
      {
        key: 'mode',
        label: '转换方式',
        kind: 'radio',
        default: 'upper',
        options: [
          { label: '全大写', value: 'upper' },
          { label: '全小写', value: 'lower' },
          { label: '首字母大写', value: 'capitalize' },
          { label: '大小写互换', value: 'toggle' },
        ],
      },
      { key: 'perWord', label: '按单词处理（每个单词首字母）', kind: 'switch', default: true, colSpan: 12 },
      { key: 'keepDigits', label: '保留数字与符号', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'result', label: '转换结果', kind: 'textarea' },
      { key: 'stats', label: '字符统计', kind: 'kv' },
    ],
    samples: [
      { label: 'Hello World', values: { text: 'Hello World 2026', mode: 'upper' } },
      { label: 'aBcDeF', values: { text: 'aBcDeF', mode: 'toggle' } },
    ],
    run(values) {
      const text = asString(values['text'])
      const mode = asString(values['mode'], 'upper')
      const perWord = asBool(values['perWord'], true)

      const capitalize = (word: string): string =>
        word.length === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()

      let result: string
      switch (mode) {
        case 'lower':
          result = text.toLowerCase()
          break
        case 'capitalize':
          result = perWord
            ? text.replace(/[\p{L}\p{N}]+/gu, (word) => capitalize(word))
            : capitalize(text)
          break
        case 'toggle':
          result = text
            .split('')
            .map((char) => {
              const upper = char.toUpperCase()
              return char === upper ? char.toLowerCase() : upper
            })
            .join('')
          break
        default:
          result = text.toUpperCase()
      }

      const letters = text.replace(/[^\p{L}]/gu, '')
      return {
        result,
        stats: {
          总字符数: String([...text].length),
          字母数: String([...letters].length),
          大写字母: String([...letters].filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length),
          小写字母: String([...letters].filter((c) => c === c.toLowerCase() && c !== c.toUpperCase()).length),
          数字: String(text.replace(/[^\d]/g, '').length),
        },
      }
    },
  },
]
