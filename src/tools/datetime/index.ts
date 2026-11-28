import type { ToolDefinition } from '@/core/types'
import { asBool, asInt, asString, asStringArray, clamp, requireString, round, ToolError } from '@/lib/common'
import { cronNextRuns, describeCronField, DOW_NAMES, MONTH_NAMES, parseCron } from '@/lib/cron'
import CurrentTimestamp from './components/CurrentTimestamp.vue'
import Countdown from './components/Countdown.vue'
import {
  CHINESE_ZODIAC,
  CN_HOLIDAYS,
  CN_WORKDAY_SWAP,
  COMMON_ZONES,
  dayjs,
  describeDuration,
  FORMAT_PRESETS,
  isWorkday,
  parseFlexible,
  WEEKDAY_CN,
  ZODIAC,
  zoneOffsetLabel,
} from './lib'

const CATEGORY = '/datetime'

const ZONE_OPTIONS = [{ label: '本地时区', value: 'local' }, ...COMMON_ZONES]

function resolveZone(value: string): string | undefined {
  return value === 'local' || value === '' ? undefined : value
}

function baseOf(value: unknown, zone: string): dayjs.Dayjs {
  const text = asString(value).trim()
  const parsed = text === '' ? dayjs() : parseFlexible(text)
  const zoned = resolveZone(zone)
  return zoned ? parsed.tz(zoned, true) : parsed
}

function formatDate(value: dayjs.Dayjs, format: string, zone: string): string {
  const zoned = resolveZone(zone)
  return (zoned ? value.tz(zoned) : value).format(format)
}

function pickFormat(preset: string, custom: string): string {
  return preset === 'custom' ? custom : preset
}

const FORMAT_OPTIONS = [
  ...FORMAT_PRESETS.map((item) => ({ label: item.label, value: item.value })),
  { label: '自定义', value: 'custom' },
]

export const datetimeTools: ToolDefinition[] = [
  {
    id: 'timestamp-to-date',
    name: '时间戳转日期',
    category: 'datetime',
    description: 'Unix Timestamp 转日期，支持秒/毫秒/微秒/纳秒与任意时区',
    keywords: ['时间戳', 'timestamp', 'unix', '转日期', 'epoch'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/timestamp-to-date` },
    fields: [
      { key: 'timestamp', label: 'Unix 时间戳', kind: 'text', default: '', placeholder: '留空表示当前时间', mono: true },
      {
        key: 'unit',
        label: '单位',
        kind: 'radio',
        default: 'auto',
        options: [
          { label: '自动识别', value: 'auto' },
          { label: '秒', value: 's' },
          { label: '毫秒', value: 'ms' },
          { label: '微秒', value: 'us' },
          { label: '纳秒', value: 'ns' },
        ],
      },
      { key: 'zone', label: '显示时区', kind: 'select', default: 'local', options: ZONE_OPTIONS },
      { key: 'format', label: '输出格式', kind: 'select', default: 'YYYY-MM-DD HH:mm:ss', options: FORMAT_OPTIONS },
      { key: 'customFormat', label: '自定义格式', kind: 'text', default: 'YYYY年MM月DD日 HH:mm', showWhen: (values) => asString(values['format']) === 'custom' },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'text' },
      { key: 'detail', label: '各种格式', kind: 'kv' },
    ],
    samples: [
      { label: '秒', values: { timestamp: '1794899400', unit: 's' } },
      { label: '毫秒', values: { timestamp: '1794899400000', unit: 'ms' } },
    ],
    run(values) {
      const raw = asString(values['timestamp']).trim()
      const unit = asString(values['unit'], 'auto')
      const zone = asString(values['zone'], 'local')
      let ms: number
      let fromNow = false
      if (raw === '') {
        ms = Date.now()
        fromNow = true
      } else {
        const digits = raw.replace(/[^\d-]/g, '')
        if (digits === '' || digits === '-') throw new ToolError('请输入数字时间戳')
        const numeric = Number(digits)
        if (unit === 's') ms = numeric * 1000
        else if (unit === 'ms') ms = numeric
        else if (unit === 'us') ms = numeric / 1000
        else if (unit === 'ns') ms = numeric / 1e6
        else {
          const length = digits.replace('-', '').length
          ms = length <= 10 ? numeric * 1000 : length <= 13 ? numeric : length <= 16 ? numeric / 1000 : numeric / 1e6
        }
      }
      const time = dayjs(ms)
      if (!time.isValid()) throw new ToolError('时间戳超出可表示范围')
      const format = pickFormat(asString(values['format'], 'YYYY-MM-DD HH:mm:ss'), asString(values['customFormat'], 'YYYY-MM-DD HH:mm:ss'))
      return {
        output: formatDate(time, format, zone),
        detail: {
          数据来源: fromNow ? '输入为空，使用当前时间' : `时间戳 ${raw}（${unit === 'auto' ? '自动识别' : unit}）`,
          本地时间: time.format('YYYY-MM-DD HH:mm:ss'),
          UTC时间: time.utc().format('YYYY-MM-DD HH:mm:ss'),
          ISO8601: time.format(),
          星期: WEEKDAY_CN[time.day()] ?? '',
          Unix秒: String(time.unix()),
          Unix毫秒: String(time.valueOf()),
          当年第几天: `${time.dayOfYear()} / ${time.daysInMonth() && time.isLeapYear() ? 366 : 365}`,
          第几周: `ISO 第 ${time.isoWeek()} 周`,
          显示时区: resolveZone(zone) ? `${zone}（${zoneOffsetLabel(zone, time)}）` : `本地（${zoneOffsetLabel(dayjs.tz.guess(), time)}）`,
          距现在: `${describeDuration(time.valueOf() - Date.now())}${time.valueOf() < Date.now() ? '前' : '后'}`,
        },
      }
    },
  },

  {
    id: 'date-to-timestamp',
    name: '日期转时间戳',
    category: 'datetime',
    description: '日期转 Unix Timestamp，可指定该日期所属时区',
    keywords: ['日期', '时间戳', 'timestamp', '转换', 'unix'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/date-to-timestamp` },
    fields: [
      { key: 'date', label: '日期时间', kind: 'datetime', default: '' },
      { key: 'zone', label: '所属时区', kind: 'select', default: 'local', options: ZONE_OPTIONS },
      { key: 'textMode', label: '或直接输入文本', kind: 'text', default: '', placeholder: '如 2026-11-15 09:30:00，优先于日期选择器' },
    ],
    results: [
      { key: 'seconds', label: 'Unix 秒', kind: 'text' },
      { key: 'milliseconds', label: 'Unix 毫秒', kind: 'text' },
      { key: 'detail', label: '详情', kind: 'kv' },
    ],
    samples: [{ label: '指定时间', values: { textMode: '2026-11-15 09:30:00', zone: 'local' } }],
    run(values) {
      const text = asString(values['textMode']).trim()
      const zone = asString(values['zone'], 'local')
      const time = text === '' ? baseOf(values['date'], zone) : baseOf(text, zone)
      if (!time.isValid()) throw new ToolError('日期无效')
      return {
        seconds: String(time.unix()),
        milliseconds: String(time.valueOf()),
        detail: {
          解析结果: time.format('YYYY-MM-DD HH:mm:ss'),
          ISO8601: time.format(),
          UTC: time.utc().format('YYYY-MM-DD HH:mm:ss'),
          时区偏移: resolveZone(zone) ? zoneOffsetLabel(zone, time) : zoneOffsetLabel(dayjs.tz.guess(), time),
          微秒: String(time.valueOf() * 1000),
          纳秒: String(time.valueOf() * 1e6),
          星期: WEEKDAY_CN[time.day()] ?? '',
        },
      }
    },
  },

  {
    id: 'current-timestamp',
    name: '当前时间戳',
    category: 'datetime',
    description: '实时显示当前 Unix 时间戳与各种时间表示形式',
    keywords: ['当前时间', 'now', '实时', '时间戳'],
    kind: 'custom',
    component: CurrentTimestamp,
    api: { method: 'GET', path: `${CATEGORY}/current-timestamp`, note: '返回服务器时间与本地时间差异，便于校时' },
    fields: [],
    results: [],
    docs: '页面每秒刷新，计时由本机时钟驱动，无需后端即可使用；开启后端模式后会额外请求接口，展示服务端时间与本机时钟偏差（校时）。',
    run() {
      return { timestamp: String(Date.now()) }
    },
  },

  {
    id: 'time-format-convert',
    name: '时间格式转换',
    category: 'datetime',
    description: '多种日期格式互转，一次输出全部常见格式',
    keywords: ['格式', 'format', '日期格式', '转换', 'parse'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/time-format-convert` },
    fields: [
      { key: 'input', label: '原始时间', kind: 'text', default: '2026-11-15 09:30:00', required: true },
      { key: 'sourceFormat', label: '原始格式', kind: 'select', default: 'auto', options: [{ label: '自动识别', value: 'auto' }, ...FORMAT_OPTIONS] },
      { key: 'customSource', label: '自定义原始格式', kind: 'text', default: '', showWhen: (values) => asString(values['sourceFormat']) === 'custom' },
      { key: 'targetFormat', label: '目标格式', kind: 'select', default: 'YYYY/MM/DD HH:mm:ss', options: FORMAT_OPTIONS },
      { key: 'customTarget', label: '自定义目标格式', kind: 'text', default: '', showWhen: (values) => asString(values['targetFormat']) === 'custom' },
      { key: 'zone', label: '时区', kind: 'select', default: 'local', options: ZONE_OPTIONS },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'text' },
      { key: 'all', label: '全部格式', kind: 'kv' },
    ],
    samples: [
      { label: 'ISO → 中文', values: { input: '2026-11-15T09:30:00+08:00', targetFormat: 'YYYY年MM月DD日 HH:mm:ss' } },
      { label: '斜杠格式', values: { input: '2026/11/15 09:30:00' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '原始时间')
      const sourceFormat = asString(values['sourceFormat'], 'auto')
      const parsed =
        sourceFormat === 'auto'
          ? parseFlexible(input)
          : parseFlexible(input, pickFormat(sourceFormat, asString(values['customSource'])))
      if (!parsed.isValid()) throw new ToolError(`无法按格式解析：${input}`)
      const zone = asString(values['zone'], 'local')
      const target = pickFormat(asString(values['targetFormat'], 'YYYY/MM/DD HH:mm:ss'), asString(values['customTarget'], 'YYYY/MM/DD HH:mm:ss'))
      const all: Record<string, string> = {}
      for (const preset of FORMAT_PRESETS) all[preset.label] = formatDate(parsed, preset.value, zone)
      return { output: formatDate(parsed, target, zone), all }
    },
  },

  {
    id: 'date-calculator',
    name: '日期计算器',
    category: 'datetime',
    description: '日期加减天数、月数、年数，可跳过周末',
    keywords: ['日期', '加减', '计算', '天数', 'date'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/date-calculator` },
    fields: [
      { key: 'base', label: '基准日期', kind: 'datetime', default: '' },
      {
        key: 'operation',
        label: '运算',
        kind: 'radio',
        default: 'add',
        colSpan: 8,
        options: [
          { label: '之后', value: 'add' },
          { label: '之前', value: 'subtract' },
        ],
      },
      { key: 'amount', label: '数量', kind: 'int', default: 7, min: 0, max: 100000, colSpan: 8 },
      {
        key: 'unit',
        label: '单位',
        kind: 'select',
        default: 'day',
        colSpan: 8,
        options: [
          { label: '年', value: 'year' },
          { label: '月', value: 'month' },
          { label: '周', value: 'week' },
          { label: '天', value: 'day' },
          { label: '小时', value: 'hour' },
          { label: '分钟', value: 'minute' },
          { label: '工作日', value: 'workday' },
        ],
      },
      { key: 'excludeHoliday', label: '工作日模式排除法定节假日', kind: 'switch', default: true, showWhen: (values) => asString(values['unit']) === 'workday' },
    ],
    results: [
      { key: 'output', label: '计算结果', kind: 'text' },
      { key: 'detail', label: '详情', kind: 'kv' },
    ],
    samples: [
      { label: '7 天后', values: { operation: 'add', amount: 7, unit: 'day' } },
      { label: '30 个工作日后', values: { operation: 'add', amount: 30, unit: 'workday' } },
    ],
    run(values) {
      const base = baseOf(values['base'], 'local')
      const amount = clamp(asInt(values['amount'], 0), 0, 100000)
      const unit = asString(values['unit'], 'day')
      const forward = asString(values['operation'], 'add') === 'add'
      const excludeHoliday = asBool(values['excludeHoliday'], true)

      let result: dayjs.Dayjs
      if (unit === 'workday') {
        result = base
        const step = forward ? 1 : -1
        let left = amount
        while (left > 0) {
          result = result.add(step, 'day')
          if (isWorkday(result, excludeHoliday)) left--
        }
      } else {
        result = forward
          ? base.add(amount, unit as dayjs.ManipulateType)
          : base.subtract(amount, unit as dayjs.ManipulateType)
      }

      const diffDays = result.diff(base, 'day')
      return {
        output: result.format('YYYY-MM-DD HH:mm:ss'),
        detail: {
          基准日期: base.format('YYYY-MM-DD HH:mm:ss'),
          运算: `${forward ? '加' : '减'} ${amount} ${unit === 'workday' ? '工作日' : unit}`,
          结果日期: result.format('YYYY-MM-DD HH:mm:ss'),
          星期: WEEKDAY_CN[result.day()] ?? '',
          自然日差: `${Math.abs(diffDays)} 天`,
          周差: `${round(Math.abs(diffDays) / 7, 2)} 周`,
          时间戳: String(result.unix()),
          ISO周: `第 ${result.isoWeek()} 周`,
        },
      }
    },
  },

  {
    id: 'date-diff',
    name: '日期间隔计算',
    category: 'datetime',
    description: '计算两个日期相差多少天、周、月与年',
    keywords: ['日期差', '间隔', '相差', '天数', 'diff'],
    kind: 'pair',
    api: { method: 'POST', path: `${CATEGORY}/date-diff` },
    fields: [
      { key: 'start', label: '开始日期', kind: 'date', default: '2026-01-01' },
      { key: 'end', label: '结束日期', kind: 'date', default: '' },
      { key: 'includeEnd', label: '包含结束当天', kind: 'switch', default: true, colSpan: 12 },
      { key: 'onlyWorkday', label: '只统计工作日', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'days', label: '相差天数', kind: 'text' },
      { key: 'detail', label: '多维度间隔', kind: 'kv' },
      { key: 'breakdown', label: '年月日拆分', kind: 'text' },
    ],
    samples: [{ label: '年初至今', values: { start: '2026-01-01' } }],
    run(values) {
      const start = parseFlexible(asString(values['start'], '2026-01-01')).startOf('day')
      const endText = asString(values['end']).trim()
      const end = (endText === '' ? dayjs() : parseFlexible(endText)).startOf('day')
      const includeEnd = asBool(values['includeEnd'], true)
      const onlyWorkday = asBool(values['onlyWorkday'])

      let days = end.diff(start, 'day') + (includeEnd ? 1 : 0)
      let workdays = 0
      if (onlyWorkday) {
        workdays = 0
        const cursor = start
        const total = end.diff(start, 'day')
        for (let i = 0; i <= total; i++) {
          const current = start.add(i, 'day')
          if (isWorkday(current, true)) workdays++
        }
        days = workdays + (includeEnd ? 0 : -1)
        void cursor
      }

      const absDays = Math.abs(days)
      const years = Math.floor(absDays / 365)
      const months = Math.floor(absDays / 30)
      const breakdownStart = start.isAfter(end) ? end : start
      const breakdownEnd = start.isAfter(end) ? start : end
      const y = breakdownEnd.diff(breakdownStart, 'year')
      const m = breakdownEnd.subtract(y, 'year').diff(breakdownStart, 'month')
      const d = breakdownEnd.subtract(y, 'year').subtract(m, 'month').diff(breakdownStart, 'day')

      return {
        days: `${days} 天${onlyWorkday ? '（工作日）' : ''}`,
        detail: {
          开始日期: `${start.format('YYYY-MM-DD')} ${WEEKDAY_CN[start.day()] ?? ''}`,
          结束日期: `${end.format('YYYY-MM-DD')} ${WEEKDAY_CN[end.day()] ?? ''}`,
          相差天数: String(days),
          相差周数: round(absDays / 7, 2).toFixed(2),
          相差月数: round(absDays / 30.44, 2).toFixed(2),
          相差年数: round(absDays / 365.25, 3).toFixed(3),
          相差小时: String(absDays * 24),
          相差分钟: String(absDays * 24 * 60),
          相差秒数: String(absDays * 86400),
          工作日数: onlyWorkday ? String(workdays) : '未启用',
        },
        breakdown: `${y} 年 ${m} 个月 ${d} 天`,
      }
    },
  },

  {
    id: 'workday-calculator',
    name: '工作日计算',
    category: 'datetime',
    description: '排除周末与法定节假日，统计区间工作日或推算第 N 个工作日',
    keywords: ['工作日', '加班', '排班', 'weekend', '节假日'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/workday-calculator` },
    fields: [
      {
        key: 'mode',
        label: '模式',
        kind: 'radio',
        default: 'count',
        options: [
          { label: '统计区间工作日', value: 'count' },
          { label: '推算第 N 个工作日', value: 'offset' },
        ],
      },
      { key: 'start', label: '开始日期', kind: 'date', default: '2026-01-01', showWhen: (values) => asString(values['mode']) === 'count' },
      { key: 'end', label: '结束日期', kind: 'date', default: '2026-01-31', showWhen: (values) => asString(values['mode']) === 'count' },
      { key: 'base', label: '基准日期', kind: 'date', default: '', showWhen: (values) => asString(values['mode']) === 'offset' },
      { key: 'days', label: '第 N 个工作日', kind: 'int', default: 10, min: 1, max: 1000, showWhen: (values) => asString(values['mode']) === 'offset' },
      { key: 'excludeHoliday', label: '排除法定节假日', kind: 'switch', default: true, colSpan: 12 },
      { key: 'excludeSaturday', label: '周六休息', kind: 'switch', default: true, colSpan: 12 },
      { key: 'excludeSunday', label: '周日休息', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'text' },
      { key: 'detail', label: '明细', kind: 'kv' },
    ],
    docs: '法定节假日与调休数据内置 2024—2027 年，其它年份建议由后端接口提供（见 API 文档 /datetime/holiday-lookup）。',
    samples: [
      { label: '2026 年 1 月', values: { mode: 'count', start: '2026-01-01', end: '2026-01-31' } },
      { label: '第 20 个工作日', values: { mode: 'offset', days: 20 } },
    ],
    run(values) {
      const mode = asString(values['mode'], 'count')
      const excludeHoliday = asBool(values['excludeHoliday'], true)
      const excludeSaturday = asBool(values['excludeSaturday'], true)
      const excludeSunday = asBool(values['excludeSunday'], true)

      const rest = (date: dayjs.Dayjs): boolean => {
        const day = date.day()
        if (day === 6 && excludeSaturday) return true
        if (day === 0 && excludeSunday) return true
        if (excludeHoliday) {
          const list = CN_HOLIDAYS[date.format('YYYY')] ?? []
          if (list.some((item) => item.date === date.format('YYYY-MM-DD'))) return true
        }
        return false
      }
      const working = (date: dayjs.Dayjs): boolean => !rest(date)

      if (mode === 'offset') {
        const base = baseOf(values['base'], 'local').startOf('day')
        const target = clamp(asInt(values['days'], 1), 1, 1000)
        let cursor = base
        let counted = 0
        while (counted < target) {
          cursor = cursor.add(1, 'day')
          if (working(cursor)) counted++
        }
        return {
          output: `${cursor.format('YYYY-MM-DD')}（${WEEKDAY_CN[cursor.day()] ?? ''}）`,
          detail: {
            基准日期: base.format('YYYY-MM-DD'),
            第N个工作日: String(target),
            结果日期: cursor.format('YYYY-MM-DD'),
            自然日跨度: `${cursor.diff(base, 'day')} 天`,
            排除节假日: excludeHoliday ? '是' : '否',
            休息日设置: `${excludeSaturday ? '周六 ' : ''}${excludeSunday ? '周日' : ''}`.trim() || '无',
          },
        }
      }

      const start = parseFlexible(asString(values['start'], '2026-01-01')).startOf('day')
      const end = parseFlexible(asString(values['end'], '2026-01-31')).startOf('day')
      if (start.isAfter(end)) throw new ToolError('开始日期不能晚于结束日期')
      const total = end.diff(start, 'day') + 1
      let workdays = 0
      let weekends = 0
      let holidays = 0
      for (let i = 0; i < total; i++) {
        const current = start.add(i, 'day')
        if (working(current)) workdays++
        else if (current.day() === 0 || current.day() === 6) weekends++
        else holidays++
      }
      return {
        output: `${workdays} 个工作日`,
        detail: {
          区间: `${start.format('YYYY-MM-DD')} ~ ${end.format('YYYY-MM-DD')}`,
          自然日: `${total} 天`,
          工作日: `${workdays} 天`,
          周末: `${weekends} 天`,
          法定节假日: `${holidays} 天`,
          工作占比: `${round((workdays / total) * 100, 1)}%`,
          平均每周: `${round((workdays / total) * 7, 2)} 天`,
        },
      }
    },
  },

  {
    id: 'countdown',
    name: '倒计时',
    category: 'datetime',
    description: '指定日期倒计时，实时显示剩余天时分秒与进度',
    keywords: ['倒计时', 'countdown', '剩余', 'deadline'],
    kind: 'custom',
    component: Countdown,
    api: { method: 'POST', path: `${CATEGORY}/countdown`, note: '请求体 { target, start }，返回服务端计算的剩余时长' },
    fields: [
      { key: 'target', label: '目标时间', kind: 'datetime', default: '' },
      { key: 'start', label: '起始时间', kind: 'datetime', default: '' },
    ],
    results: [{ key: 'remaining', label: '剩余时长', kind: 'text' }],
    run(values) {
      const target = baseOf(values['target'], 'local')
      return { remaining: describeDuration(target.valueOf() - Date.now()) }
    },
  },

  {
    id: 'timezone-convert',
    name: '时区转换',
    category: 'datetime',
    description: '把一个时刻转换到多个时区，显示各地时间与偏移',
    keywords: ['时区', 'timezone', 'utc', '转换', '世界时间'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/timezone-convert` },
    fields: [
      { key: 'datetime', label: '时间', kind: 'datetime', default: '' },
      { key: 'fromZone', label: '原始时区', kind: 'select', default: 'Asia/Shanghai', options: ZONE_OPTIONS },
      { key: 'toZones', label: '目标时区', kind: 'multiselect', default: ['UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo'], options: COMMON_ZONES },
    ],
    results: [
      {
        key: 'table',
        label: '各地时间',
        kind: 'table',
        copyable: false,
        columns: [
          { key: 'zone', label: '时区', width: 180, mono: true },
          { key: 'offset', label: '偏移', width: 110, mono: true },
          { key: 'time', label: '当地时间', width: 200, mono: true },
          { key: 'weekday', label: '星期', width: 90 },
          { key: 'diff', label: '与原始时区差', width: 130 },
        ],
      },
      { key: 'utc', label: 'UTC 时间', kind: 'text' },
    ],
    samples: [{ label: '北京 → 世界', values: {} }],
    run(values) {
      const fromZone = asString(values['fromZone'], 'Asia/Shanghai')
      const source = baseOf(values['datetime'], fromZone)
      if (!source.isValid()) throw new ToolError('时间无效')
      const targets = asStringArray(values['toZones'])
      const list = targets.length > 0 ? targets : ['UTC']
      const baseOffset = resolveZone(fromZone) ? source.tz(fromZone).utcOffset() : source.utcOffset()

      const table = list.map((zone) => {
        const zoned = resolveZone(zone) ? source.tz(zone) : source
        const offset = zoned.utcOffset()
        const delta = offset - baseOffset
        return {
          zone: resolveZone(zone) ? zone : '本地时区',
          offset: zoneOffsetLabel(zone, source),
          time: zoned.format('YYYY-MM-DD HH:mm:ss'),
          weekday: WEEKDAY_CN[zoned.day()] ?? '',
          diff: delta === 0 ? '相同' : `${delta > 0 ? '+' : ''}${delta / 60} 小时`,
        }
      })

      return { table, utc: source.utc().format('YYYY-MM-DD HH:mm:ss') }
    },
  },

  {
    id: 'unix-time-convert',
    name: 'Unix 时间转换',
    category: 'datetime',
    description: '秒、毫秒、微秒、纳秒之间的单位换算',
    keywords: ['unix', '秒', '毫秒', '微秒', '纳秒', '单位'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/unix-time-convert` },
    fields: [
      { key: 'input', label: '数值', kind: 'text', default: '1794899400', mono: true, required: true },
      {
        key: 'from',
        label: '原始单位',
        kind: 'radio',
        default: 's',
        options: [
          { label: '秒', value: 's' },
          { label: '毫秒', value: 'ms' },
          { label: '微秒', value: 'us' },
          { label: '纳秒', value: 'ns' },
        ],
      },
    ],
    results: [
      { key: 'result', label: '各单位数值', kind: 'kv' },
      { key: 'readable', label: '可读时间', kind: 'text' },
    ],
    samples: [{ label: '秒', values: { input: '1794899400', from: 's' } }],
    run(values) {
      const raw = requireString(values, 'input', '数值').trim()
      const value = Number(raw)
      if (!Number.isFinite(value)) throw new ToolError('请输入合法数字')
      const from = asString(values['from'], 's')
      const factor: Record<string, number> = { s: 1, ms: 1e3, us: 1e6, ns: 1e9 }
      const perSecond = factor[from] ?? 1
      const seconds = value / perSecond
      const time = dayjs(seconds * 1000)
      return {
        result: {
          秒: formatSci(seconds),
          毫秒: formatSci(seconds * 1e3),
          微秒: formatSci(seconds * 1e6),
          纳秒: formatSci(seconds * 1e9),
          分钟: round(seconds / 60, 4).toString(),
          小时: round(seconds / 3600, 6).toString(),
          天: round(seconds / 86400, 6).toString(),
        },
        readable: time.isValid() ? `${time.format('YYYY-MM-DD HH:mm:ss')}（${time.utc().format('YYYY-MM-DD HH:mm:ss')} UTC）` : '超出可表示范围',
      }
    },
  },

  {
    id: 'cron-generator',
    name: 'Cron 表达式生成',
    category: 'datetime',
    description: '可视化生成 Cron 表达式，并预览含义与未来触发时间',
    keywords: ['cron', '定时任务', '生成', 'schedule', 'quartz'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/cron-generator` },
    fields: [
      {
        key: 'mode',
        label: '周期类型',
        kind: 'radio',
        default: 'daily',
        options: [
          { label: '每分钟', value: 'minutely' },
          { label: '每小时', value: 'hourly' },
          { label: '每天', value: 'daily' },
          { label: '每周', value: 'weekly' },
          { label: '每月', value: 'monthly' },
          { label: '每年', value: 'yearly' },
          { label: '间隔', value: 'interval' },
        ],
      },
      { key: 'minute', label: '分钟（0-59）', kind: 'int', default: 0, min: 0, max: 59, colSpan: 8, showWhen: (values) => ['daily', 'weekly', 'monthly', 'yearly'].includes(asString(values['mode'])) },
      { key: 'hour', label: '小时（0-23）', kind: 'int', default: 9, min: 0, max: 23, colSpan: 8, showWhen: (values) => ['daily', 'weekly', 'monthly', 'yearly'].includes(asString(values['mode'])) },
      { key: 'intervalValue', label: '间隔值', kind: 'int', default: 5, min: 1, max: 59, colSpan: 8, showWhen: (values) => ['minutely', 'hourly', 'interval'].includes(asString(values['mode'])) },
      {
        key: 'intervalUnit',
        label: '间隔单位',
        kind: 'radio',
        default: 'minute',
        colSpan: 16,
        showWhen: (values) => asString(values['mode']) === 'interval',
        options: [
          { label: '分钟', value: 'minute' },
          { label: '小时', value: 'hour' },
          { label: '天', value: 'day' },
        ],
      },
      { key: 'weekdays', label: '星期', kind: 'multiselect', default: ['1', '2', '3', '4', '5'], colSpan: 24, showWhen: (values) => asString(values['mode']) === 'weekly', options: [
        { label: '周一', value: '1' },
        { label: '周二', value: '2' },
        { label: '周三', value: '3' },
        { label: '周四', value: '4' },
        { label: '周五', value: '5' },
        { label: '周六', value: '6' },
        { label: '周日', value: '0' },
      ] },
      { key: 'monthDay', label: '每月几号（1-31）', kind: 'int', default: 1, min: 1, max: 31, colSpan: 12, showWhen: (values) => ['monthly', 'yearly'].includes(asString(values['mode'])) },
      { key: 'month', label: '月份（1-12）', kind: 'int', default: 1, min: 1, max: 12, colSpan: 12, showWhen: (values) => asString(values['mode']) === 'yearly' },
      { key: 'withSeconds', label: '生成 6 位（含秒，Quartz）', kind: 'switch', default: false, colSpan: 12 },
      { key: 'runs', label: '预览触发次数', kind: 'int', default: 5, min: 1, max: 20, colSpan: 12 },
    ],
    results: [
      { key: 'expression', label: 'Cron 表达式', kind: 'text' },
      { key: 'description', label: '含义', kind: 'textarea' },
      { key: 'fields', label: '字段拆解', kind: 'kv' },
      { key: 'nextRuns', label: '未来触发时间', kind: 'list' },
    ],
    samples: [
      { label: '每天 9 点', values: { mode: 'daily', hour: 9, minute: 0 } },
      { label: '每 5 分钟', values: { mode: 'minutely', intervalValue: 5 } },
      { label: '工作日 8:30', values: { mode: 'weekly', hour: 8, minute: 30 } },
    ],
    async run(values) {
      const mode = asString(values['mode'], 'daily')
      const minute = clamp(asInt(values['minute'], 0), 0, 59)
      const hour = clamp(asInt(values['hour'], 9), 0, 23)
      const intervalValue = clamp(asInt(values['intervalValue'], 5), 1, 59)
      const monthDay = clamp(asInt(values['monthDay'], 1), 1, 31)
      const month = clamp(asInt(values['month'], 1), 1, 12)
      const weekdays = asStringArray(values['weekdays'])
      const withSeconds = asBool(values['withSeconds'])

      let body: string[]
      switch (mode) {
        case 'minutely':
          body = [`*/${intervalValue}`, '*', '*', '*', '*']
          break
        case 'hourly':
          body = [String(minute), `*/${intervalValue}`, '*', '*', '*']
          break
        case 'interval': {
          const unit = asString(values['intervalUnit'], 'minute')
          body =
            unit === 'minute'
              ? [`*/${intervalValue}`, '*', '*', '*', '*']
              : unit === 'hour'
                ? [String(minute), `*/${intervalValue}`, '*', '*', '*']
                : [String(minute), String(hour), `*/${intervalValue}`, '*', '*']
          break
        }
        case 'weekly':
          body = [String(minute), String(hour), '*', '*', weekdays.length > 0 ? weekdays.join(',') : '*']
          break
        case 'monthly':
          body = [String(minute), String(hour), String(monthDay), '*', '*']
          break
        case 'yearly':
          body = [String(minute), String(hour), String(monthDay), String(month), '*']
          break
        default:
          body = [String(minute), String(hour), '*', '*', '*']
      }
      const expression = withSeconds ? `0 ${body.join(' ')}` : body.join(' ')

      const cronstrue = (await import('cronstrue/dist/cronstrue-i18n')).default
      let description = ''
      try {
        description = cronstrue.toString(expression, { locale: 'zh_CN' })
      } catch {
        description = cronstrue.toString(expression)
      }

      const fields = parseCron(expression)
      const parts = fields.parts
      const offset = parts.length === 5 ? 0 : 1
      const [sec, min, hr, dom, mon, dow] = parts
      const fieldTable: Record<string, string> = offset === 1 ? { 秒: describeCronField(sec ?? '*', undefined, '秒') } : {}
      Object.assign(fieldTable, {
        分: describeCronField(min ?? '*', undefined, '分钟'),
        时: describeCronField(hr ?? '*', undefined, '小时'),
        日: describeCronField(dom ?? '*', undefined, '日'),
        月: describeCronField(mon ?? '*', MONTH_NAMES, '月'),
        周: describeCronField(dow ?? '*', DOW_NAMES, '周'),
      })

      return {
        expression,
        description,
        fields: fieldTable,
        nextRuns: cronNextRuns(fields, clamp(asInt(values['runs'], 5), 1, 20), new Date()),
      }
    },
  },

  {
    id: 'age-calculator',
    name: '年龄计算器',
    category: 'datetime',
    description: '根据生日计算周岁、虚岁、月数与下次生日倒计时',
    keywords: ['年龄', '生日', '周岁', '虚岁', 'age'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/age-calculator` },
    fields: [
      { key: 'birthday', label: '出生日期', kind: 'date', default: '1995-06-15', required: true },
      { key: 'reference', label: '计算基准日期', kind: 'date', default: '' },
    ],
    results: [
      { key: 'age', label: '周岁', kind: 'text' },
      { key: 'detail', label: '详细信息', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: { birthday: '1995-06-15' } }],
    run(values) {
      const birthday = parseFlexible(requireString(values, 'birthday', '出生日期')).startOf('day')
      const referenceText = asString(values['reference']).trim()
      const reference = (referenceText === '' ? dayjs() : parseFlexible(referenceText)).startOf('day')
      if (birthday.isAfter(reference)) throw new ToolError('出生日期不能晚于基准日期')

      let age = reference.diff(birthday, 'year')
      const hadBirthdayThisYear =
        reference.month() > birthday.month() || (reference.month() === birthday.month() && reference.date() >= birthday.date())
      if (!hadBirthdayThisYear) age--

      const months = reference.diff(birthday, 'month')
      const days = reference.diff(birthday, 'day')
      const weeks = Math.floor(days / 7)

      let nextBirthday = birthday.year(reference.year()).month(birthday.month()).date(birthday.date())
      if (nextBirthday.isBefore(reference)) nextBirthday = nextBirthday.add(1, 'year')
      const daysToBirthday = nextBirthday.diff(reference, 'day')

      const zodiacIndex = (birthday.year() - 4) % 12
      return {
        age: `${age} 周岁`,
        detail: {
          出生日期: `${birthday.format('YYYY-MM-DD')} ${WEEKDAY_CN[birthday.day()] ?? ''}`,
          基准日期: reference.format('YYYY-MM-DD'),
          周岁: `${age} 岁`,
          虚岁: `${age + (hadBirthdayThisYear ? 1 : 2)} 岁`,
          总月数: `${months} 个月`,
          总天数: `${days} 天`,
          总周数: `${weeks} 周`,
          已过小时: `${days * 24} 小时`,
          今年生日: hadBirthdayThisYear ? '已过' : '未过',
          下次生日: `${nextBirthday.format('YYYY-MM-DD')}（${WEEKDAY_CN[nextBirthday.day()] ?? ''}），还有 ${daysToBirthday} 天`,
          生肖: CHINESE_ZODIAC[((zodiacIndex % 12) + 12) % 12] ?? '',
        },
      }
    },
  },

  {
    id: 'zodiac-lookup',
    name: '星座生肖查询',
    category: 'datetime',
    description: '根据生日查询星座、生肖与日期信息',
    keywords: ['星座', '生肖', 'zodiac', '生日', '属相'],
    kind: 'lookup',
    api: { method: 'POST', path: `${CATEGORY}/zodiac-lookup` },
    fields: [{ key: 'birthday', label: '出生日期', kind: 'date', default: '1995-06-15', required: true }],
    results: [
      { key: 'zodiac', label: '星座', kind: 'text' },
      { key: 'detail', label: '详细信息', kind: 'kv' },
    ],
    samples: [
      { label: '双子座', values: { birthday: '1995-06-15' } },
      { label: '天蝎座', values: { birthday: '1990-11-08' } },
    ],
    run(values) {
      const birthday = parseFlexible(requireString(values, 'birthday', '出生日期')).startOf('day')
      const month = birthday.month() + 1
      const date = birthday.date()

      let matched = ZODIAC[0]!
      for (let i = 0; i < ZODIAC.length; i++) {
        const current = ZODIAC[i]!
        const next = ZODIAC[(i + 1) % ZODIAC.length]!
        const afterStart = month > current.month || (month === current.month && date >= current.day)
        const beforeEnd = month < next.month || (month === next.month && date < next.day)
        if (current.month <= next.month ? afterStart && beforeEnd : afterStart || beforeEnd) {
          matched = current
          break
        }
      }

      const zodiacIndex = ((birthday.year() - 4) % 12 + 12) % 12
      const lunar = CHINESE_ZODIAC[zodiacIndex] ?? ''
      const season = month <= 2 || month === 12 ? '冬季' : month <= 5 ? '春季' : month <= 8 ? '夏季' : '秋季'

      return {
        zodiac: `${matched.name} · 属${lunar}`,
        detail: {
          出生日期: birthday.format('YYYY-MM-DD'),
          星座: matched.name,
          日期范围: matched.range,
          元素: matched.element,
          生肖: `属${lunar}`,
          生肖序号: String(zodiacIndex + 1),
          季节: season,
          当年是否闰年: birthday.isLeapYear() ? '是' : '否',
          第几天: `当年第 ${birthday.dayOfYear()} 天`,
        },
      }
    },
  },

  {
    id: 'holiday-lookup',
    name: '节假日查询',
    category: 'datetime',
    description: '查询中国法定节假日与调休安排，判断某天是否放假',
    keywords: ['节假日', '放假', '调休', 'holiday', '假期'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/holiday-lookup`, note: 'year 为空时返回当年；后端可由 SQLite 提供权威放假安排' },
    fields: [
      { key: 'year', label: '年份', kind: 'int', default: dayjs().year(), min: 2024, max: 2030 },
      { key: 'keyword', label: '关键词过滤', kind: 'text', default: '', placeholder: '如 春节 / 国庆', colSpan: 12 },
      { key: 'onlyStatutory', label: '仅显示法定假日', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      {
        key: 'table',
        label: '节假日安排',
        kind: 'table',
        copyable: false,
        columns: [
          { key: 'date', label: '日期', width: 130, mono: true },
          { key: 'weekday', label: '星期', width: 90 },
          { key: 'name', label: '节日', width: 140 },
          { key: 'type', label: '类型', width: 110 },
          { key: 'distance', label: '距今', width: 110 },
        ],
      },
      { key: 'summary', label: '统计', kind: 'kv' },
    ],
    docs: '本地内置 2024—2027 年数据；生产环境建议由后端 /datetime/holiday-lookup 返回国务院公布的完整放假与调休安排。',
    samples: [
      { label: '全部', values: {} },
      { label: '春节', values: { keyword: '春节' } },
    ],
    run(values) {
      const year = String(clamp(asInt(values['year'], dayjs().year()), 2024, 2030))
      const keyword = asString(values['keyword']).trim()
      const onlyStatutory = asBool(values['onlyStatutory'])
      const list = CN_HOLIDAYS[year]
      if (!list) throw new ToolError(`本地未内置 ${year} 年节假日数据，请调用后端接口获取`)

      const today = dayjs().startOf('day')
      const rows = list
        .filter((item) => (onlyStatutory ? item.statutory : true))
        .filter((item) => (keyword === '' ? true : item.name.includes(keyword) || item.date.includes(keyword)))
        .map((item) => {
          const date = dayjs(item.date)
          const diff = date.diff(today, 'day')
          return {
            date: item.date,
            weekday: WEEKDAY_CN[date.day()] ?? '',
            name: item.name,
            type: item.statutory ? '法定假日' : '调休放假',
            distance: diff === 0 ? '今天' : diff > 0 ? `${diff} 天后` : `${-diff} 天前`,
          }
        })

      const statutoryDays = list.filter((item) => item.statutory).length
      return {
        table: rows,
        summary: {
          年份: year,
          放假天数: `${list.length} 天`,
          法定假日: `${statutoryDays} 天`,
          调休放假: `${list.length - statutoryDays} 天`,
          调休上班: `${(CN_WORKDAY_SWAP[year] ?? []).length} 天`,
          数据来源: '本地内置（2024—2027）',
        },
      }
    },
  },
]

function formatSci(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  const abs = Math.abs(value)
  if (abs !== 0 && (abs < 1e-4 || abs >= 1e15)) return value.toExponential(6)
  return String(Math.round(value * 1e6) / 1e6)
}
