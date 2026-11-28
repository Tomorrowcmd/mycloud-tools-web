import type { ToolDefinition } from '@/core/types'
import {
  asBool,
  asInt,
  asNumber,
  asString,
  asStringArray,
  clamp,
  requireString,
  round,
  secureRandomInt,
  securePick,
  shuffle,
  ToolError,
} from '@/lib/common'
import {
  COMMON_HANZI,
  generatePassword,
  maskPhone,
  passwordStrength,
  randomChineseName,
  randomColor,
  randomIpv4,
  randomIpv4InCidr,
  randomPhone,
} from './lib'

const CATEGORY = '/random'

const countField = (key: string, label: string, max: number, def: number) => ({
  key,
  label,
  kind: 'int' as const,
  default: def,
  min: 1,
  max,
  colSpan: 12 as const,
})

export const randomTools: ToolDefinition[] = [
  {
    id: 'password-generator',
    name: '随机密码生成',
    category: 'random',
    description: '自定义长度与字符类型的安全随机密码，支持排除易混淆字符与批量生成',
    keywords: ['密码', 'password', '随机', '安全', '生成器'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/password-generator` },
    fields: [
      { key: 'length', label: '密码长度（8~128）', kind: 'slider', default: 16, min: 8, max: 128 },
      { key: 'useUpper', label: '包含大写字母 A-Z', kind: 'switch', default: true, colSpan: 6 },
      { key: 'useLower', label: '包含小写字母 a-z', kind: 'switch', default: true, colSpan: 6 },
      { key: 'useDigit', label: '包含数字 0-9', kind: 'switch', default: true, colSpan: 6 },
      { key: 'useSymbol', label: '包含特殊符号', kind: 'switch', default: true, colSpan: 6 },
      { key: 'excludeConfusing', label: '排除易混淆字符（0 O 1 l I 等）', kind: 'switch', default: true, colSpan: 12 },
      { key: 'count', label: '生成数量', kind: 'int', default: 5, min: 1, max: 50, colSpan: 12 },
    ],
    results: [
      { key: 'passwords', label: '生成的密码', kind: 'list' },
      { key: 'strength', label: '首个密码强度', kind: 'meter' },
      { key: 'detail', label: '强度明细', kind: 'kv' },
    ],
    samples: [
      { label: '16 位全字符', values: { length: 16, count: 5 } },
      { label: '24 位仅字母数字', values: { length: 24, useSymbol: false, count: 3 } },
    ],
    run(values) {
      const options = {
        length: asInt(values['length'], 16),
        useUpper: asBool(values['useUpper'], true),
        useLower: asBool(values['useLower'], true),
        useDigit: asBool(values['useDigit'], true),
        useSymbol: asBool(values['useSymbol'], true),
        excludeConfusing: asBool(values['excludeConfusing'], true),
      }
      const count = clamp(asInt(values['count'], 5), 1, 50)
      const passwords: string[] = []
      for (let i = 0; i < count; i++) passwords.push(generatePassword(options))
      const info = passwordStrength(passwords[0] ?? '')
      return {
        passwords,
        strength: { value: info.score, label: `${info.label} · 熵 ${info.entropy} bit` },
        detail: info.checks,
      }
    },
  },

  {
    id: 'strong-password',
    name: '强密码生成',
    category: 'random',
    description: '一键生成字母、数字、特殊符号齐全的强密码，并给出合规性检查',
    keywords: ['强密码', 'strong', 'password', '合规'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/strong-password` },
    fields: [
      {
        key: 'length',
        label: '长度',
        kind: 'radio',
        default: 16,
        options: [12, 16, 20, 24, 32].map((value) => ({ label: String(value), value })),
      },
      { key: 'count', label: '生成数量', kind: 'int', default: 3, min: 1, max: 20, colSpan: 12 },
      { key: 'noAmbiguous', label: '排除易混淆字符', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'passwords', label: '强密码', kind: 'list' },
      { key: 'strength', label: '强度', kind: 'meter' },
      { key: 'checks', label: '合规检查', kind: 'kv' },
    ],
    samples: [{ label: '16 位', values: { length: 16 } }],
    run(values) {
      const length = asInt(values['length'], 16)
      const count = clamp(asInt(values['count'], 3), 1, 20)
      const exclude = asBool(values['noAmbiguous'], true)
      const passwords: string[] = []
      for (let i = 0; i < count; i++) {
        passwords.push(
          generatePassword({
            length,
            useUpper: true,
            useLower: true,
            useDigit: true,
            useSymbol: true,
            excludeConfusing: exclude,
          }),
        )
      }
      const info = passwordStrength(passwords[0] ?? '')
      return {
        passwords,
        strength: { value: info.score, label: info.label },
        checks: {
          ...info.checks,
          字符池大小: `${info.poolSize} 个可选字符`,
          结论: info.entropy >= 70 ? '符合强密码要求' : '强度不足，请增加长度',
        },
      }
    },
  },

  {
    id: 'uuid-generator',
    name: 'UUID 生成',
    category: 'random',
    description: '批量生成 UUID v4，支持大小写、花括号与 nil/max 特殊值',
    keywords: ['uuid', 'guid', '唯一标识', 'v4'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/uuid-generator` },
    fields: [
      {
        key: 'variant',
        label: '变体',
        kind: 'radio',
        default: 'v4',
        options: [
          { label: 'v4 随机', value: 'v4' },
          { label: 'nil 全零', value: 'nil' },
          { label: 'max 全 F', value: 'max' },
        ],
      },
      { key: 'count', label: '数量', kind: 'int', default: 5, min: 1, max: 100, colSpan: 8 },
      { key: 'uppercase', label: '大写', kind: 'switch', default: false, colSpan: 8 },
      { key: 'braces', label: '带花括号', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'first', label: '首个 UUID', kind: 'text' },
      { key: 'list', label: 'UUID 列表', kind: 'list' },
    ],
    samples: [{ label: '5 个 v4', values: { count: 5 } }],
    run(values) {
      const variant = asString(values['variant'], 'v4')
      const count = clamp(asInt(values['count'], 5), 1, 100)
      const format = (raw: string): string => {
        let text = asBool(values['uppercase']) ? raw.toUpperCase() : raw
        if (asBool(values['braces'])) text = `{${text}}`
        return text
      }
      const make = (): string => {
        if (variant === 'nil') return '00000000-0000-0000-0000-000000000000'
        if (variant === 'max') return 'ffffffff-ffff-ffff-ffff-ffffffffffff'
        return crypto.randomUUID()
      }
      const list: string[] = []
      for (let i = 0; i < count; i++) list.push(format(make()))
      return { first: list[0] ?? '', list }
    },
  },

  {
    id: 'guid-generator',
    name: 'GUID 生成',
    category: 'random',
    description: '生成 Windows 风格的 GUID 标准格式：大写并带花括号',
    keywords: ['guid', 'windows', 'clsid', '唯一标识'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/guid-generator` },
    fields: [
      { key: 'count', label: '数量', kind: 'int', default: 3, min: 1, max: 100, colSpan: 8 },
      { key: 'lowercase', label: '小写', kind: 'switch', default: false, colSpan: 8 },
      { key: 'noBraces', label: '去掉花括号', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'first', label: '首个 GUID', kind: 'text' },
      { key: 'list', label: 'GUID 列表', kind: 'list' },
    ],
    samples: [{ label: '3 个', values: { count: 3 } }],
    run(values) {
      const count = clamp(asInt(values['count'], 3), 1, 100)
      const list: string[] = []
      for (let i = 0; i < count; i++) {
        let text = crypto.randomUUID().toUpperCase()
        if (asBool(values['lowercase'])) text = text.toLowerCase()
        if (!asBool(values['noBraces'])) text = `{${text}}`
        list.push(text)
      }
      return { first: list[0] ?? '', list }
    },
  },

  {
    id: 'random-number',
    name: '随机数字生成',
    category: 'random',
    description: '在指定最小值与最大值之间生成随机数，支持去重、排序与小数位',
    keywords: ['随机数', 'random', 'number', '抽奖'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-number` },
    fields: [
      { key: 'min', label: '最小值', kind: 'number', default: 1, colSpan: 8 },
      { key: 'max', label: '最大值', kind: 'number', default: 100, colSpan: 8 },
      { key: 'count', label: '数量', kind: 'int', default: 10, min: 1, max: 500, colSpan: 8 },
      { key: 'decimals', label: '小数位（0 为整数）', kind: 'int', default: 0, min: 0, max: 6, colSpan: 8 },
      { key: 'unique', label: '去重', kind: 'switch', default: false, colSpan: 8 },
      { key: 'sorted', label: '升序排序', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'numbers', label: '随机数', kind: 'list' },
      { key: 'stats', label: '统计', kind: 'kv' },
    ],
    samples: [
      { label: '1~100 取 10', values: { min: 1, max: 100, count: 10 } },
      { label: '去重 1~20 取 5', values: { min: 1, max: 20, count: 5, unique: true } },
    ],
    run(values) {
      const min = asNumber(values['min'], 1)
      const max = asNumber(values['max'], 100)
      if (min > max) throw new ToolError('最小值不能大于最大值')
      const decimals = clamp(asInt(values['decimals'], 0), 0, 6)
      const count = clamp(asInt(values['count'], 10), 1, 500)
      const unique = asBool(values['unique'])

      if (unique && decimals === 0 && max - min + 1 < count) {
        throw new ToolError(`整数区间 [${min}, ${max}] 内不足 ${count} 个不重复的值`)
      }

      const span = max - min
      const next = (): number => round(min + (secureRandomInt(2 ** 31) / 2 ** 31) * span, decimals)

      const numbers: number[] = []
      const seen = new Set<number>()
      let guard = 0
      while (numbers.length < count && guard < count * 200) {
        guard++
        const value = decimals === 0 ? Math.round(min + (secureRandomInt(2 ** 31) / 2 ** 31) * span) : next()
        if (unique && seen.has(value)) continue
        seen.add(value)
        numbers.push(value)
      }
      if (numbers.length < count) throw new ToolError('无法生成足够的不重复随机数，请放宽范围')

      if (asBool(values['sorted'])) numbers.sort((a, b) => a - b)
      const sum = numbers.reduce((acc, item) => acc + item, 0)
      return {
        numbers: numbers.map((item) => String(item)),
        stats: {
          个数: String(numbers.length),
          总和: String(round(sum, 6)),
          平均值: String(round(sum / numbers.length, 6)),
          最小值: String(Math.min(...numbers)),
          最大值: String(Math.max(...numbers)),
        },
      }
    },
  },

  {
    id: 'random-string',
    name: '随机字符串生成',
    category: 'random',
    description: '基于自定义字符集生成随机字符串',
    keywords: ['随机字符串', 'string', '字符集'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-string` },
    fields: [
      {
        key: 'charset',
        label: '字符集',
        kind: 'text',
        default: 'abcdef0123456789',
        placeholder: '例如 abcdef0123456789',
        required: true,
        colSpan: 24,
      },
      { key: 'length', label: '长度', kind: 'int', default: 16, min: 1, max: 512, colSpan: 8 },
      { key: 'count', label: '数量', kind: 'int', default: 5, min: 1, max: 100, colSpan: 8 },
      { key: 'allowRepeat', label: '允许重复字符', kind: 'switch', default: true, colSpan: 8 },
    ],
    results: [{ key: 'list', label: '随机字符串', kind: 'list' }],
    samples: [{ label: 'hex16', values: { charset: 'abcdef0123456789', length: 16 } }],
    run(values) {
      const charset = [...new Set(requireString(values, 'charset', '字符集').split(''))]
      const length = clamp(asInt(values['length'], 16), 1, 512)
      const count = clamp(asInt(values['count'], 5), 1, 100)
      if (!asBool(values['allowRepeat'], true) && charset.length < length) {
        throw new ToolError(`字符集只有 ${charset.length} 个字符，不足以生成长度 ${length} 的不重复字符串`)
      }
      const list: string[] = []
      for (let i = 0; i < count; i++) {
        if (asBool(values['allowRepeat'], true)) {
          let text = ''
          for (let j = 0; j < length; j++) text += securePick(charset)
          list.push(text)
        } else {
          list.push(shuffle(charset).slice(0, length).join(''))
        }
      }
      return { list }
    },
  },

  {
    id: 'random-chinese',
    name: '随机中文生成',
    category: 'random',
    description: '随机生成汉字串，可选常用字或全部汉字范围',
    keywords: ['随机中文', '汉字', 'chinese'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-chinese` },
    fields: [
      { key: 'count', label: '条数', kind: 'int', default: 5, min: 1, max: 100, colSpan: 8 },
      { key: 'length', label: '每条字数', kind: 'int', default: 4, min: 1, max: 64, colSpan: 8 },
      {
        key: 'range',
        label: '字符范围',
        kind: 'select',
        default: 'common',
        colSpan: 8,
        options: [
          { label: '常用汉字', value: 'common' },
          { label: '全部汉字（CJK 基本区）', value: 'all' },
        ],
      },
    ],
    results: [{ key: 'list', label: '随机中文', kind: 'list' }],
    samples: [{ label: '常用字 4 字', values: { length: 4 } }],
    run(values) {
      const count = clamp(asInt(values['count'], 5), 1, 100)
      const length = clamp(asInt(values['length'], 4), 1, 64)
      const useAll = asString(values['range']) === 'all'
      const common = COMMON_HANZI.split('')
      const list: string[] = []
      for (let i = 0; i < count; i++) {
        let text = ''
        for (let j = 0; j < length; j++) {
          text += useAll
            ? String.fromCharCode(0x4e00 + secureRandomInt(0x9fa5 - 0x4e00 + 1))
            : securePick(common)
        }
        list.push(text)
      }
      return { list }
    },
  },

  {
    id: 'random-color',
    name: '随机颜色生成',
    category: 'random',
    description: '随机生成颜色并给出 HEX / RGB / HSL 三种表示与色板预览',
    keywords: ['颜色', 'color', 'hex', 'rgb', 'hsl', '配色'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-color` },
    fields: [
      { key: 'count', label: '数量', kind: 'int', default: 8, min: 1, max: 64, colSpan: 12 },
      {
        key: 'formats',
        label: '输出格式',
        kind: 'multiselect',
        default: ['HEX', 'RGB', 'HSL'],
        colSpan: 12,
        options: ['HEX', 'RGB', 'HSL'].map((value) => ({ label: value, value })),
      },
    ],
    results: [
      { key: 'palette', label: '色板预览', kind: 'html', copyable: false },
      { key: 'list', label: '颜色值', kind: 'list' },
    ],
    samples: [{ label: '8 色', values: { count: 8 } }],
    run(values) {
      const count = clamp(asInt(values['count'], 8), 1, 64)
      const formats = asStringArray(values['formats'])
      const wanted = formats.length > 0 ? formats : ['HEX']
      const colors = Array.from({ length: count }, () => randomColor())
      const list = colors.map((color) =>
        wanted
          .map((format) => (format === 'RGB' ? color.rgb : format === 'HSL' ? color.hsl : color.hex))
          .join('  '),
      )
      const palette = `<div style="display:flex;flex-wrap:wrap;gap:6px">${colors
        .map(
          (color) =>
            `<div title="${color.hex}" style="width:44px;height:44px;border-radius:8px;background:${color.hex}"></div>`,
        )
        .join('')}</div>`
      return { palette, list }
    },
  },

  {
    id: 'random-draw',
    name: '随机抽签',
    category: 'random',
    description: '从名单中随机抽取指定数量的人或条目',
    keywords: ['抽签', '抽奖', '抽取', 'draw', 'lottery'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-draw` },
    fields: [
      {
        key: 'pool',
        label: '名单（每行一个）',
        kind: 'textarea',
        rows: 8,
        default: '张三\n李四\n王五\n赵六\n孙七\n周八',
        required: true,
      },
      { key: 'pick', label: '抽取数量', kind: 'int', default: 2, min: 1, max: 1000, colSpan: 12 },
      { key: 'repeatable', label: '允许重复抽取', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'winners', label: '中签名单', kind: 'list' },
      { key: 'summary', label: '说明', kind: 'text' },
    ],
    samples: [{ label: '6 抽 2', values: { pick: 2 } }],
    run(values) {
      const pool = asStringArray(requireString(values, 'pool', '名单'))
      const pick = clamp(asInt(values['pick'], 2), 1, 1000)
      const repeatable = asBool(values['repeatable'])
      if (!repeatable && pick > pool.length) {
        throw new ToolError(`名单只有 ${pool.length} 项，不允许重复时最多抽 ${pool.length} 个`)
      }
      const winners = repeatable
        ? Array.from({ length: pick }, () => securePick(pool))
        : shuffle(pool).slice(0, pick)
      return {
        winners,
        summary: `从 ${pool.length} 项中${repeatable ? '可重复' : '不重复'}抽取 ${winners.length} 项`,
      }
    },
  },

  {
    id: 'random-group',
    name: '随机分组',
    category: 'random',
    description: '把名单随机打乱后按组数或每组人数均分',
    keywords: ['分组', 'group', '分队', '随机'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-group` },
    fields: [
      {
        key: 'pool',
        label: '名单（每行一个）',
        kind: 'textarea',
        rows: 8,
        default: 'A\nB\nC\nD\nE\nF\nG\nH\nI\nJ',
        required: true,
      },
      {
        key: 'mode',
        label: '分组方式',
        kind: 'radio',
        default: 'byGroups',
        options: [
          { label: '按组数', value: 'byGroups' },
          { label: '按每组人数', value: 'bySize' },
        ],
      },
      { key: 'groupCount', label: '组数', kind: 'int', default: 3, min: 1, max: 200, colSpan: 12, showWhen: (v) => v['mode'] === 'byGroups' },
      { key: 'size', label: '每组人数', kind: 'int', default: 3, min: 1, max: 500, colSpan: 12, showWhen: (v) => v['mode'] === 'bySize' },
    ],
    results: [
      { key: 'groups', label: '分组结果', kind: 'kv' },
      { key: 'summary', label: '说明', kind: 'text' },
    ],
    samples: [{ label: '10 人分 3 组', values: { groupCount: 3 } }],
    run(values) {
      const pool = asStringArray(requireString(values, 'pool', '名单'))
      const byGroups = asString(values['mode'], 'byGroups') === 'byGroups'
      const groupCount = byGroups
        ? clamp(asInt(values['groupCount'], 3), 1, Math.max(1, pool.length))
        : Math.max(1, Math.ceil(pool.length / clamp(asInt(values['size'], 3), 1, 500)))

      const shuffled = shuffle(pool)
      const buckets: string[][] = Array.from({ length: groupCount }, () => [])
      shuffled.forEach((item, index) => {
        (buckets[index % groupCount] ?? []).push(item)
      })

      const result: Record<string, string> = {}
      buckets.forEach((bucket, index) => {
        result[`第 ${index + 1} 组（${bucket.length} 人）`] = bucket.join('、')
      })
      return {
        groups: result,
        summary: `${pool.length} 人随机分为 ${groupCount} 组`,
      }
    },
  },

  {
    id: 'random-name',
    name: '随机姓名生成',
    category: 'random',
    description: '生成中文姓名，支持性别倾向与复姓',
    keywords: ['姓名', '名字', 'name', '测试数据'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-name` },
    fields: [
      { key: 'count', label: '数量', kind: 'int', default: 10, min: 1, max: 200, colSpan: 8 },
      {
        key: 'gender',
        label: '性别',
        kind: 'radio',
        default: 'any',
        colSpan: 8,
        options: [
          { label: '不限', value: 'any' },
          { label: '男', value: 'male' },
          { label: '女', value: 'female' },
        ],
      },
      { key: 'compound', label: '允许复姓', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [{ key: 'list', label: '姓名', kind: 'list' }],
    samples: [{ label: '10 个', values: { count: 10 } }],
    run(values) {
      const count = clamp(asInt(values['count'], 10), 1, 200)
      const gender = asString(values['gender'], 'any') as 'any' | 'male' | 'female'
      const compound = asBool(values['compound'])
      return {
        list: Array.from({ length: count }, () => randomChineseName(gender, compound)),
      }
    },
  },

  {
    id: 'random-phone',
    name: '随机手机号生成',
    category: 'random',
    description: '生成符合号段规则的虚构测试手机号，可脱敏展示',
    keywords: ['手机号', 'phone', '测试数据', '脱敏'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-phone` },
    fields: [
      { key: 'count', label: '数量', kind: 'int', default: 10, min: 1, max: 200, colSpan: 8 },
      {
        key: 'carrier',
        label: '运营商',
        kind: 'select',
        default: 'any',
        colSpan: 8,
        options: [
          { label: '不限', value: 'any' },
          { label: '移动', value: '移动' },
          { label: '联通', value: '联通' },
          { label: '电信', value: '电信' },
        ],
      },
      { key: 'masked', label: '脱敏显示', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'list', label: '手机号', kind: 'list' },
      { key: 'notice', label: '说明', kind: 'text' },
    ],
    samples: [{ label: '10 个', values: { count: 10 } }],
    run(values) {
      const count = clamp(asInt(values['count'], 10), 1, 200)
      const carrier = asString(values['carrier'], 'any') as 'any' | '移动' | '联通' | '电信'
      const masked = asBool(values['masked'])
      const list = Array.from({ length: count }, () => {
        const phone = randomPhone(carrier)
        return masked ? maskPhone(phone) : phone
      })
      return { list, notice: '以上号码为按号段规则随机生成的虚构数据，仅用于测试，请勿用于真实业务。' }
    },
  },

  {
    id: 'random-date',
    name: '随机日期生成',
    category: 'random',
    description: '在指定日期范围内生成随机日期或时间戳',
    keywords: ['随机日期', 'date', '时间戳', '测试数据'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-date` },
    fields: [
      { key: 'start', label: '起始日期', kind: 'date', default: '2020-01-01', colSpan: 8 },
      { key: 'end', label: '结束日期', kind: 'date', default: '2030-12-31', colSpan: 8 },
      { key: 'count', label: '数量', kind: 'int', default: 5, min: 1, max: 200, colSpan: 8 },
      {
        key: 'format',
        label: '输出格式',
        kind: 'select',
        default: 'date',
        options: [
          { label: 'YYYY-MM-DD', value: 'date' },
          { label: 'YYYY-MM-DD HH:mm:ss', value: 'datetime' },
          { label: 'Unix 时间戳（秒）', value: 'timestamp' },
        ],
      },
    ],
    results: [{ key: 'list', label: '随机日期', kind: 'list' }],
    samples: [{ label: '5 个', values: { count: 5 } }],
    run(values) {
      const startText = requireString(values, 'start', '起始日期')
      const endText = requireString(values, 'end', '结束日期')
      const start = new Date(`${startText}T00:00:00`).getTime()
      const end = new Date(`${endText}T23:59:59`).getTime()
      if (Number.isNaN(start) || Number.isNaN(end)) throw new ToolError('日期格式不正确')
      if (start > end) throw new ToolError('起始日期不能晚于结束日期')

      const count = clamp(asInt(values['count'], 5), 1, 200)
      const format = asString(values['format'], 'date')
      const pad = (value: number): string => String(value).padStart(2, '0')
      const list: string[] = []
      for (let i = 0; i < count; i++) {
        const time = start + Math.floor((secureRandomInt(2 ** 31) / 2 ** 31) * (end - start))
        const date = new Date(time)
        if (format === 'timestamp') list.push(String(Math.floor(time / 1000)))
        else if (format === 'datetime') {
          list.push(
            `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
          )
        } else {
          list.push(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`)
        }
      }
      return { list }
    },
  },

  {
    id: 'random-ip',
    name: '随机 IP 生成',
    category: 'random',
    description: '生成随机 IPv4 地址，支持公网、内网与指定 CIDR 网段',
    keywords: ['ip', 'ipv4', '随机', '网段', 'cidr'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-ip` },
    fields: [
      { key: 'count', label: '数量', kind: 'int', default: 5, min: 1, max: 200, colSpan: 8 },
      {
        key: 'kind',
        label: '类型',
        kind: 'radio',
        default: 'public',
        colSpan: 8,
        options: [
          { label: '公网', value: 'public' },
          { label: '内网', value: 'private' },
          { label: '指定网段', value: 'cidr' },
        ],
      },
      { key: 'cidr', label: 'CIDR 网段', kind: 'text', default: '192.168.1.0/24', colSpan: 8, showWhen: (v) => v['kind'] === 'cidr' },
    ],
    results: [{ key: 'list', label: 'IP 地址', kind: 'list' }],
    samples: [
      { label: '公网 5 个', values: { kind: 'public' } },
      { label: '网段内', values: { kind: 'cidr', cidr: '10.0.0.0/24' } },
    ],
    run(values) {
      const count = clamp(asInt(values['count'], 5), 1, 200)
      const kind = asString(values['kind'], 'public')
      const list: string[] = []
      for (let i = 0; i < count; i++) {
        list.push(kind === 'cidr' ? randomIpv4InCidr(asString(values['cidr'])) : randomIpv4(kind as 'public' | 'private'))
      }
      return { list }
    },
  },

  {
    id: 'random-qrcode-content',
    name: '随机二维码内容',
    category: 'random',
    description: '生成可用于二维码测试的随机文本：URL、WiFi 配置、邮箱、电话等',
    keywords: ['二维码', 'qrcode', '随机文本', 'wifi'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/random-qrcode-content` },
    fields: [
      {
        key: 'type',
        label: '内容类型',
        kind: 'select',
        default: 'url',
        options: [
          { label: 'URL', value: 'url' },
          { label: '纯文本', value: 'text' },
          { label: 'WiFi 配置串', value: 'wifi' },
          { label: '邮箱', value: 'mailto' },
          { label: '电话', value: 'tel' },
        ],
      },
      { key: 'count', label: '数量', kind: 'int', default: 3, min: 1, max: 50, colSpan: 12 },
      { key: 'length', label: '文本长度（纯文本）', kind: 'int', default: 32, min: 4, max: 256, colSpan: 12 },
    ],
    results: [{ key: 'list', label: '二维码内容', kind: 'list' }],
    samples: [{ label: 'URL', values: { type: 'url' } }],
    run(values) {
      const type = asString(values['type'], 'url')
      const count = clamp(asInt(values['count'], 3), 1, 50)
      const length = clamp(asInt(values['length'], 32), 4, 256)
      const hex = (n: number): string =>
        Array.from({ length: n }, () => securePick('0123456789abcdef'.split(''))).join('')
      const word = (n: number): string =>
        Array.from({ length: n }, () => securePick('abcdefghijklmnopqrstuvwxyz'.split(''))).join('')

      const list: string[] = []
      for (let i = 0; i < count; i++) {
        switch (type) {
          case 'text':
            list.push(hex(length))
            break
          case 'wifi':
            list.push(`WIFI:T:WPA;S:${word(8)};P:${hex(12)};;`)
            break
          case 'mailto':
            list.push(`mailto:${word(6)}@example.com?subject=${encodeURIComponent('测试')}`)
            break
          case 'tel':
            list.push(`tel:+86${randomPhone('any')}`)
            break
          default:
            list.push(`https://example.com/${word(4)}/${hex(8)}?t=${Date.now()}`)
        }
      }
      return { list }
    },
  },
]
