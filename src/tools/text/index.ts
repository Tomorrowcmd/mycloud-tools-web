import type { ToolDefinition } from '@/core/types'
import { asBool, asInt, asString, clamp, requireString, round, ToolError } from '@/lib/common'

const CATEGORY = '/text'

function toLines(text: string, trim: boolean): string[] {
  const lines = text.split(/\r\n|\r|\n/)
  return trim ? lines.map((line) => line.trim()).filter((line) => line !== '') : lines
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const CASE_STYLES: { label: string; value: string }[] = [
  { label: '全大写', value: 'upper' },
  { label: '全小写', value: 'lower' },
  { label: '首字母大写', value: 'title' },
  { label: '句首大写', value: 'sentence' },
  { label: '驼峰 camelCase', value: 'camel' },
  { label: '帕斯卡 PascalCase', value: 'pascal' },
  { label: '下划线 snake_case', value: 'snake' },
  { label: '短横线 kebab-case', value: 'kebab' },
  { label: '常量 CONST_CASE', value: 'constant' },
  { label: '点分 dot.case', value: 'dot' },
]

function splitWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9]+/)
    .filter((word) => word !== '')
}

function applyCase(text: string, style: string): string {
  const words = splitWords(text)
  switch (style) {
    case 'upper':
      return text.toUpperCase()
    case 'lower':
      return text.toLowerCase()
    case 'title':
      return text.replace(/\p{L}+/gu, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    case 'sentence':
      return text.toLowerCase().replace(/(^\s*\p{L})|([.!?]\s+\p{L})/gu, (match) => match.toUpperCase())
    case 'camel':
      return words.map((word, index) => (index === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())).join('')
    case 'pascal':
      return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join('')
    case 'snake':
      return words.map((word) => word.toLowerCase()).join('_')
    case 'kebab':
      return words.map((word) => word.toLowerCase()).join('-')
    case 'constant':
      return words.map((word) => word.toUpperCase()).join('_')
    case 'dot':
      return words.map((word) => word.toLowerCase()).join('.')
    default:
      return text
  }
}

function countCategories(text: string): Record<string, number> {
  const counters: Record<string, number> = {
    han: 0,
    letters: 0,
    digits: 0,
    spaces: 0,
    newlines: 0,
    punct: 0,
    other: 0,
  }
  for (const char of text) {
    if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(char)) counters.han = (counters['han'] ?? 0) + 1
    else if (/\s/.test(char)) {
      if (char === '\n' || char === '\r') counters.newlines = (counters['newlines'] ?? 0) + 1
      else counters.spaces = (counters['spaces'] ?? 0) + 1
    } else if (/[0-9]/.test(char)) counters.digits = (counters['digits'] ?? 0) + 1
    else if (/[a-zA-Z]/.test(char)) counters.letters = (counters['letters'] ?? 0) + 1
    else if (/[。，、；：？！“”‘’（）《》【】—…·,.!?;:"'()\[\]{}<>/\\|@#$%^&*\-_=+~`]/.test(char)) counters.punct = (counters['punct'] ?? 0) + 1
    else counters.other = (counters['other'] ?? 0) + 1
  }
  return counters
}

export const textTools: ToolDefinition[] = [
  {
    id: 'letter-case-advanced',
    name: '英文大小写转换',
    category: 'text',
    description: '大写、小写、首字母大写与驼峰/下划线等命名风格互转',
    keywords: ['大小写', 'camel', 'snake', 'kebab', '命名'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/letter-case-advanced` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 5, default: 'user account id', required: true },
      { key: 'style', label: '转换风格', kind: 'select', default: 'upper', options: CASE_STYLES },
      { key: 'keepLines', label: '逐行独立处理', kind: 'switch', default: true },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'code' },
      { key: 'all', label: '全部风格', kind: 'kv' },
    ],
    samples: [
      { label: 'user account id', values: {} },
      { label: 'userName', values: { input: 'userName' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '原始文本')
      const style = asString(values['style'], 'upper')
      const output = asBool(values['keepLines'], true)
        ? input.split('\n').map((line) => applyCase(line, style)).join('\n')
        : applyCase(input, style)
      const all: Record<string, string> = {}
      for (const item of CASE_STYLES) all[item.label] = applyCase(input.split('\n')[0] ?? '', item.value)
      return { output, all }
    },
  },

  {
    id: 'text-dedupe',
    name: '文本去重',
    category: 'text',
    description: '删除重复行，可忽略大小写与首尾空格',
    keywords: ['去重', '重复', 'dedupe', 'distinct', 'unique'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-dedupe` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 8, default: 'apple\nbanana\napple\ncherry\nbanana', required: true },
      { key: 'ignoreCase', label: '忽略大小写', kind: 'switch', default: true, colSpan: 8 },
      { key: 'trimLines', label: '忽略首尾空格', kind: 'switch', default: true, colSpan: 8 },
      { key: 'keepEmpty', label: '保留空行', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: '去重结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'kv' },
      { key: 'duplicates', label: '被移除的重复项', kind: 'list' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const ignoreCase = asBool(values['ignoreCase'], true)
      const trimLines = asBool(values['trimLines'], true)
      const keepEmpty = asBool(values['keepEmpty'])

      const seen = new Set<string>()
      const kept: string[] = []
      const removed: string[] = []
      const lines = input.split(/\r\n|\r|\n/)
      for (const raw of lines) {
        const line = trimLines ? raw.trim() : raw
        if (line === '' && keepEmpty) {
          kept.push(raw)
          continue
        }
        const key = ignoreCase ? line.toLowerCase() : line
        if (seen.has(key)) {
          removed.push(line)
          continue
        }
        seen.add(key)
        kept.push(line)
      }
      return {
        output: kept.join('\n'),
        stats: { 原始行数: String(lines.length), 保留行数: String(kept.length), 移除行数: String(removed.length) },
        duplicates: [...new Set(removed)],
      }
    },
  },

  {
    id: 'text-sort',
    name: '文本排序',
    category: 'text',
    description: '按行排序，支持升降序、自然序、按长度与随机打乱',
    keywords: ['排序', 'sort', '升序', '降序', '随机'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-sort` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 8, default: 'banana\napple\ncherry\nndate10\nDate2', required: true },
      {
        key: 'order',
        label: '顺序',
        kind: 'radio',
        default: 'asc',
        colSpan: 8,
        options: [
          { label: '升序', value: 'asc' },
          { label: '降序', value: 'desc' },
        ],
      },
      {
        key: 'rule',
        label: '排序规则',
        kind: 'radio',
        default: 'natural',
        colSpan: 16,
        options: [
          { label: '自然序', value: 'natural' },
          { label: '字典序', value: 'lexicographic' },
          { label: '按长度', value: 'length' },
          { label: '按数字', value: 'numeric' },
          { label: '随机', value: 'random' },
        ],
      },
      { key: 'ignoreCase', label: '忽略大小写', kind: 'switch', default: true, colSpan: 8 },
      { key: 'removeEmpty', label: '移除空行', kind: 'switch', default: true, colSpan: 8 },
      { key: 'dedupe', label: '排序后去重', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: '排序结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      let lines = toLines(input, false)
      if (asBool(values['removeEmpty'], true)) lines = lines.filter((line) => line.trim() !== '')
      const ignoreCase = asBool(values['ignoreCase'], true)
      const rule = asString(values['rule'], 'natural')
      const normalize = (value: string): string => (ignoreCase ? value.toLowerCase() : value)

      const collator = new Intl.Collator('zh-Hans-CN', { numeric: rule === 'natural', sensitivity: ignoreCase ? 'base' : 'variant' })
      const compare = (a: string, b: string): number => {
        switch (rule) {
          case 'lexicographic':
            return normalize(a) < normalize(b) ? -1 : normalize(a) > normalize(b) ? 1 : 0
          case 'length':
            return a.length - b.length || collator.compare(normalize(a), normalize(b))
          case 'numeric': {
            const na = Number.parseFloat(a.replace(/[^0-9.\-]/g, ''))
            const nb = Number.parseFloat(b.replace(/[^0-9.\-]/g, ''))
            if (Number.isNaN(na) && Number.isNaN(nb)) return collator.compare(a, b)
            if (Number.isNaN(na)) return 1
            if (Number.isNaN(nb)) return -1
            return na - nb
          }
          default:
            return collator.compare(normalize(a), normalize(b))
        }
      }

      if (rule === 'random') {
        for (let i = lines.length - 1; i > 0; i--) {
          const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1)
          ;[lines[i], lines[j]] = [lines[j]!, lines[i]!]
        }
      } else {
        lines.sort(compare)
        if (asString(values['order'], 'asc') === 'desc') lines.reverse()
      }
      if (asBool(values['dedupe'])) lines = [...new Set(lines.map(normalize))].map((key) => lines.find((line) => normalize(line) === key) ?? key)

      return { output: lines.join('\n'), stats: `共 ${lines.length} 行 · 规则 ${rule} · ${asString(values['order'], 'asc') === 'desc' ? '降序' : '升序'}` }
    },
  },

  {
    id: 'text-reverse',
    name: '文本反转',
    category: 'text',
    description: '按字符、按单词或按行反转文本',
    keywords: ['反转', '倒序', 'reverse', '逆序'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-reverse` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 5, default: 'Hello 世界\n第二行', required: true },
      {
        key: 'unit',
        label: '反转单位',
        kind: 'radio',
        default: 'char',
        options: [
          { label: '字符', value: 'char' },
          { label: '单词', value: 'word' },
          { label: '行', value: 'line' },
          { label: '行序 + 行内字符', value: 'both' },
        ],
      },
      { key: 'keepEmoji', label: '按码点反转（保护 emoji）', kind: 'switch', default: true, showWhen: (values) => ['char', 'both'].includes(asString(values['unit'])) },
    ],
    results: [{ key: 'output', label: '反转结果', kind: 'code' }],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const unit = asString(values['unit'], 'char')
      const byCodePoint = asBool(values['keepEmoji'], true)
      const reverseChars = (text: string): string => (byCodePoint ? [...text].reverse().join('') : text.split('').reverse().join(''))

      switch (unit) {
        case 'word':
          return { output: input.split(/(\s+)/).reverse().join('') }
        case 'line':
          return { output: input.split(/\r\n|\r|\n/).reverse().join('\n') }
        case 'both':
          return { output: input.split(/\r\n|\r|\n/).reverse().map(reverseChars).join('\n') }
        default:
          return { output: reverseChars(input) }
      }
    },
  },

  {
    id: 'text-replace',
    name: '文本替换',
    category: 'text',
    description: '查找并批量替换，支持正则与分组引用',
    keywords: ['替换', 'replace', '查找', '正则', '批量'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-replace` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 7, default: '2026-11-15 发布 2026-12-01 复盘', required: true },
      { key: 'find', label: '查找内容', kind: 'text', default: '\\d{4}-\\d{2}-\\d{2}', required: true },
      { key: 'replace', label: '替换为', kind: 'text', default: '[$&]', colSpan: 16, tip: '$& 匹配内容，$1 $2 分组，$` 前文，$\' 后文' },
      { key: 'useRegex', label: '正则模式', kind: 'switch', default: true, colSpan: 8 },
      { key: 'ignoreCase', label: '忽略大小写', kind: 'switch', default: false, colSpan: 8 },
      { key: 'replaceAll', label: '替换全部', kind: 'switch', default: true, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: '替换结果', kind: 'code' },
      { key: 'count', label: '替换次数', kind: 'text' },
    ],
    samples: [{ label: '日期加括号', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const find = requireString(values, 'find', '查找内容')
      const replace = asString(values['replace'])
      const useRegex = asBool(values['useRegex'], true)

      if (!useRegex) {
        const flags = asBool(values['ignoreCase']) ? 'gi' : 'g'
        const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = new RegExp(escaped, asBool(values['replaceAll'], true) ? flags : flags.replace('g', ''))
        const matches = input.match(new RegExp(escaped, flags))?.length ?? 0
        return { output: input.replace(regex, replace), count: `共替换 ${asBool(values['replaceAll'], true) ? matches : Math.min(1, matches)} 处` }
      }

      const flags = `${asBool(values['ignoreCase']) ? 'i' : ''}${asBool(values['replaceAll'], true) ? 'g' : ''}`
      let regex: RegExp
      try {
        regex = new RegExp(find, flags)
      } catch (error) {
        throw new ToolError(`正则表达式无效：${(error as Error).message}`)
      }
      const total = [...input.matchAll(new RegExp(find, flags.includes('g') ? flags : `${flags}g`))].length
      const output = input.replace(regex, replace)
      return { output, count: `共替换 ${asBool(values['replaceAll'], true) ? total : Math.min(1, total)} 处` }
    },
  },

  {
    id: 'text-stats',
    name: '文本统计',
    category: 'text',
    description: '统计字符、单词、行、汉字、标点与字节数',
    keywords: ['统计', '字数', 'count', '字符', '词数'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-stats` },
    fields: [{ key: 'input', label: '文本', kind: 'textarea', rows: 10, default: '云工具集 CloudTools 2026\n第二行内容。', required: true }],
    results: [
      { key: 'stats', label: '统计结果', kind: 'kv' },
      { key: 'frequency', label: '高频词（前 20）', kind: 'table', copyable: false, columns: [
        { key: 'word', label: '词', mono: true },
        { key: 'count', label: '次数', width: 90 },
        { key: 'percent', label: '占比', width: 100 },
      ] },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const counters = countCategories(input)
      const chars = [...input].length
      const lines = input.split(/\r\n|\r|\n/).length
      const words = input.trim() === '' ? 0 : input.trim().split(/\s+/).length
      const paragraphs = input.split(/\n\s*\n/).filter((block) => block.trim() !== '').length
      const bytes = new Blob([input]).size
      const englishWords = input.match(/[a-zA-Z]+(?:['-][a-zA-Z]+)*/g) ?? []
      const numbers = input.match(/\d+(?:\.\d+)?/g) ?? []
      const urls = input.match(/https?:\/\/[^\s]+/g) ?? []
      const emails = input.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) ?? []
      const readingSeconds = Math.max(1, Math.round(chars / 8))

      const frequencyMap = new Map<string, number>()
      for (const word of englishWords) {
        const key = word.toLowerCase()
        frequencyMap.set(key, (frequencyMap.get(key) ?? 0) + 1)
      }
      const totalEnglish = englishWords.length || 1
      const frequency = [...frequencyMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([word, count]) => ({ word, count: String(count), percent: `${round((count / totalEnglish) * 100, 2)}%` }))

      return {
        stats: {
          总字符数: String(chars),
          不含空格字符: String(chars - (counters['spaces'] ?? 0) - (counters['newlines'] ?? 0)),
          英文单词数: String(words),
          英文字母数: String(counters['letters']),
          汉字数: String(counters['han']),
          数字个数: String(numbers.length),
          标点符号: String(counters['punct']),
          空白字符: String((counters['spaces'] ?? 0) + (counters['newlines'] ?? 0)),
          行数: String(lines),
          段落数: String(paragraphs),
          字节数: `${bytes} B（UTF-8）`,
          链接数: String(urls.length),
          邮箱数: String(emails.length),
          预计阅读: `${readingSeconds} 秒`,
        },
        frequency,
      }
    },
  },

  {
    id: 'text-trim-spaces',
    name: '空格清理',
    category: 'text',
    description: '删除多余空格、制表符与全角空格',
    keywords: ['空格', '清理', 'trim', '空白', '压缩'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-trim-spaces` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 7, default: '  hello   world  \n\t第二   行　全角空格  ', required: true },
      { key: 'trimLine', label: '删除每行首尾空格', kind: 'switch', default: true, colSpan: 8 },
      { key: 'collapse', label: '连续空格压缩为一个', kind: 'switch', default: true, colSpan: 8 },
      { key: 'removeAll', label: '删除所有空格', kind: 'switch', default: false, colSpan: 8 },
      { key: 'fullWidth', label: '全角空格转半角', kind: 'switch', default: true },
      { key: 'tabs', label: '制表符转空格数（0 删除）', kind: 'int', default: 4, min: 0, max: 8, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '清理结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      let output = input
      const before = (output.match(/\s/g) ?? []).length
      const tabWidth = clamp(asInt(values['tabs'], 4), 0, 8)
      if (asBool(values['fullWidth'], true)) output = output.replace(/\u3000/g, ' ')
      output = tabWidth === 0 ? output.replace(/\t/g, '') : output.replace(/\t/g, ' '.repeat(tabWidth))
      if (asBool(values['removeAll'])) output = output.replace(/[ \t\u3000]/g, '')
      else if (asBool(values['collapse'], true)) output = output.replace(/[^\S\r\n]{2,}/g, ' ')
      if (asBool(values['trimLine'], true)) output = output.split(/\r\n|\r|\n/).map((line) => line.trim()).join('\n')
      const after = (output.match(/\s/g) ?? []).length
      return { output, stats: `空白字符 ${before} → ${after}，减少 ${before - after} 个` }
    },
  },

  {
    id: 'text-remove-blank-lines',
    name: '空行删除',
    category: 'text',
    description: '删除空白行，或将连续空行压缩为一行',
    keywords: ['空行', '删除', 'blank', '换行'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-remove-blank-lines` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 8, default: '第一行\n\n\n第二行\n   \n第三行', required: true },
      {
        key: 'mode',
        label: '处理方式',
        kind: 'radio',
        default: 'remove',
        options: [
          { label: '全部删除', value: 'remove' },
          { label: '压缩为一个空行', value: 'collapse' },
          { label: '替换为占位符', value: 'placeholder' },
        ],
      },
      { key: 'placeholder', label: '占位符', kind: 'text', default: '---', showWhen: (values) => asString(values['mode']) === 'placeholder' },
      { key: 'whitespaceOnly', label: '仅含空白的行也算空行', kind: 'switch', default: true },
    ],
    results: [
      { key: 'output', label: '处理结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const whitespaceOnly = asBool(values['whitespaceOnly'], true)
      const mode = asString(values['mode'], 'remove')
      const lines = input.split(/\r\n|\r|\n/)
      const isEmpty = (line: string): boolean => (whitespaceOnly ? line.trim() === '' : line === '')
      const removed = lines.filter(isEmpty).length
      const output =
        mode === 'collapse'
          ? lines
              .reduce<string[]>((acc, line) => {
                if (isEmpty(line)) {
                  const last = acc[acc.length - 1]
                  if (last !== undefined && isEmpty(last)) return acc
                  acc.push('')
                  return acc
                }
                acc.push(line)
                return acc
              }, [])
              .join('\n')
          : lines
              .filter((line) => !isEmpty(line))
              .join(mode === 'placeholder' ? `\n${asString(values['placeholder'], '---')}\n` : '\n')
      return { output, stats: `原始 ${lines.length} 行，空行 ${removed} 行，输出 ${output.split('\n').length} 行` }
    },
  },

  {
    id: 'text-newline-convert',
    name: '换行符转换',
    category: 'text',
    description: 'LF / CRLF / CR 换行符互转并统计',
    keywords: ['换行', 'LF', 'CRLF', 'newline', 'dos'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-newline-convert` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 7, default: '第一行\n第二行\n第三行', required: true },
      {
        key: 'target',
        label: '目标换行符',
        kind: 'radio',
        default: 'LF',
        options: [
          { label: 'LF（\\n，Unix）', value: 'LF' },
          { label: 'CRLF（\\r\\n，Windows）', value: 'CRLF' },
          { label: 'CR（\\r，旧 Mac）', value: 'CR' },
        ],
      },
      { key: 'trimEnd', label: '删除行尾空格', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'code' },
      { key: 'escaped', label: '转义预览', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const target = asString(values['target'], 'LF')
      const crlf = (input.match(/\r\n/g) ?? []).length
      const cr = (input.match(/\r(?!\n)/g) ?? []).length
      const lf = (input.match(/(?<!\r)\n/g) ?? []).length
      let lines = input.split(/\r\n|\r|\n/)
      if (asBool(values['trimEnd'])) lines = lines.map((line) => line.replace(/[ \t]+$/, ''))
      const joiner = target === 'CRLF' ? '\r\n' : target === 'CR' ? '\r' : '\n'
      const output = lines.join(joiner)
      return {
        output,
        escaped: output.replace(/\r/g, '\\r').replace(/\n/g, '\\n'),
        stats: { 原始CRLF: String(crlf), 原始CR: String(cr), 原始LF: String(lf), 目标换行: target, 总行数: String(lines.length) },
      }
    },
  },

  {
    id: 'text-diff',
    name: '文本对比',
    category: 'text',
    description: 'Diff 差异对比，支持按行/词/字符三种粒度',
    keywords: ['对比', 'diff', '差异', '比较'],
    kind: 'pair',
    api: { method: 'POST', path: `${CATEGORY}/text-diff` },
    fields: [
      { key: 'left', label: '原始文本', kind: 'textarea', rows: 10, default: '第一行\n第二行\n第三行', required: true },
      { key: 'right', label: '对比文本', kind: 'textarea', rows: 10, default: '第一行\n第二行（已修改）\n第三行\n第四行', required: true },
      {
        key: 'granularity',
        label: '对比粒度',
        kind: 'radio',
        default: 'line',
        options: [
          { label: '按行', value: 'line' },
          { label: '按词', value: 'word' },
          { label: '按字符', value: 'char' },
        ],
      },
      { key: 'ignoreCase', label: '忽略大小写', kind: 'switch', default: false, colSpan: 12 },
      { key: 'ignoreWhitespace', label: '忽略空白差异', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'summary', label: '差异概要', kind: 'kv' },
      { key: 'html', label: '差异视图', kind: 'html' },
      { key: 'unified', label: '统一差异文本', kind: 'code' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const left = requireString(values, 'left', '原始文本')
      const right = requireString(values, 'right', '对比文本')
      const granularity = asString(values['granularity'], 'line')
      const ignoreCase = asBool(values['ignoreCase'])
      const ignoreWhitespace = asBool(values['ignoreWhitespace'])
      const diff = await import('diff')
      const options = { ignoreCase, ignoreWhitespace }
      const parts =
        granularity === 'word'
          ? diff.diffWords(left, right, options)
          : granularity === 'char'
            ? diff.diffChars(left, right, options)
            : diff.diffLines(left, right, options)

      let added = 0
      let removed = 0
      let unchanged = 0
      let html = ''
      const unified: string[] = []
      for (const part of parts) {
        const count = granularity === 'line' ? part.count ?? 0 : [...part.value].length
        if (part.added) {
          added += count
          html += `<ins class="rounded bg-emerald-500/20 px-0.5 text-emerald-700 dark:text-emerald-300">${escapeHtml(part.value)}</ins>`
          unified.push(`+ ${part.value.replace(/\n$/, '')}`)
        } else if (part.removed) {
          removed += count
          html += `<del class="rounded bg-rose-500/20 px-0.5 text-rose-700 line-through dark:text-rose-300">${escapeHtml(part.value)}</del>`
          unified.push(`- ${part.value.replace(/\n$/, '')}`)
        } else {
          unchanged += count
          html += `<span class="text-(--ct-text-secondary)">${escapeHtml(part.value)}</span>`
          unified.push(`  ${part.value.replace(/\n$/, '')}`)
        }
      }
      const total = added + removed + unchanged || 1
      return {
        summary: {
          新增: `${added} ${granularity === 'line' ? '行' : '字符/词'}`,
          删除: `${removed} ${granularity === 'line' ? '行' : '字符/词'}`,
          未变化: `${unchanged} ${granularity === 'line' ? '行' : '字符/词'}`,
          相似度: `${round((unchanged / total) * 100, 2)}%`,
          结论: added === 0 && removed === 0 ? '两段文本完全一致' : '存在差异',
        },
        html: `<div class="whitespace-pre-wrap leading-7">${html}</div>`,
        unified: unified.join('\n'),
      }
    },
  },

  {
    id: 'text-merge',
    name: '文本合并',
    category: 'text',
    description: '把多段文本按分隔符或规则合并为一段',
    keywords: ['合并', 'merge', '拼接', 'join'],
    kind: 'pair',
    api: { method: 'POST', path: `${CATEGORY}/text-merge` },
    fields: [
      { key: 'left', label: '文本 A（每行一段）', kind: 'textarea', rows: 8, default: '张三\n李四\n王五', required: true },
      { key: 'right', label: '文本 B（每行一段）', kind: 'textarea', rows: 8, default: '研发部\n市场部\n财务部', required: true },
      {
        key: 'mode',
        label: '合并方式',
        kind: 'radio',
        default: 'zip',
        options: [
          { label: '按行拼接（A + 分隔符 + B）', value: 'zip' },
          { label: '首尾相接（A 后接 B）', value: 'concat' },
          { label: '交叉合并（A1 B1 A2 B2）', value: 'interleave' },
        ],
      },
      { key: 'separator', label: '分隔符', kind: 'text', default: ' - ', colSpan: 12, showWhen: (values) => asString(values['mode']) === 'zip' },
      { key: 'dedupe', label: '合并后去重', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '合并结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [{ label: '姓名-部门', values: {} }],
    run(values) {
      const left = requireString(values, 'left', '文本 A')
      const right = requireString(values, 'right', '文本 B')
      const mode = asString(values['mode'], 'zip')
      const separator = asString(values['separator'], ' - ')
      const leftLines = toLines(left, false)
      const rightLines = toLines(right, false)
      let lines: string[] = []
      if (mode === 'concat') lines = [...leftLines, ...rightLines]
      else if (mode === 'interleave') {
        const length = Math.max(leftLines.length, rightLines.length)
        for (let i = 0; i < length; i++) {
          const a = leftLines[i]
          const b = rightLines[i]
          if (a !== undefined) lines.push(a)
          if (b !== undefined) lines.push(b)
        }
      } else {
        const length = Math.max(leftLines.length, rightLines.length)
        for (let i = 0; i < length; i++) lines.push(`${leftLines[i] ?? ''}${separator}${rightLines[i] ?? ''}`)
      }
      const total = lines.length
      if (asBool(values['dedupe'])) lines = [...new Set(lines)]
      return { output: lines.join('\n'), stats: `合并 ${total} 行，去重后 ${lines.length} 行` }
    },
  },

  {
    id: 'text-split',
    name: '文本拆分',
    category: 'text',
    description: '按分隔符、正则或固定长度把文本拆成多段',
    keywords: ['拆分', 'split', '分割', '切片'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/text-split` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 6, default: 'a,b,c;d|e f', required: true },
      {
        key: 'mode',
        label: '拆分方式',
        kind: 'radio',
        default: 'delimiter',
        options: [
          { label: '分隔符', value: 'delimiter' },
          { label: '正则', value: 'regex' },
          { label: '固定长度', value: 'length' },
          { label: '按行', value: 'line' },
        ],
      },
      { key: 'delimiter', label: '分隔符', kind: 'text', default: ',', colSpan: 12, showWhen: (values) => asString(values['mode']) === 'delimiter' },
      { key: 'pattern', label: '正则', kind: 'text', default: '[,;|\\s]+', colSpan: 12, showWhen: (values) => asString(values['mode']) === 'regex' },
      { key: 'length', label: '每段长度', kind: 'int', default: 10, min: 1, max: 1000, colSpan: 12, showWhen: (values) => asString(values['mode']) === 'length' },
      { key: 'removeEmpty', label: '丢弃空段', kind: 'switch', default: true, colSpan: 12 },
      {
        key: 'outputFormat',
        label: '输出形式',
        kind: 'radio',
        default: 'lines',
        options: [
          { label: '每行一段', value: 'lines' },
          { label: 'JSON 数组', value: 'json' },
          { label: '带序号列表', value: 'numbered' },
        ],
      },
    ],
    results: [
      { key: 'output', label: '拆分结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [{ label: '多分隔符', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const mode = asString(values['mode'], 'delimiter')
      let parts: string[]
      if (mode === 'regex') {
        const pattern = requireString(values, 'pattern', '正则')
        try {
          parts = input.split(new RegExp(pattern, 'g'))
        } catch (error) {
          throw new ToolError(`正则表达式无效：${(error as Error).message}`)
        }
      } else if (mode === 'length') {
        const size = clamp(asInt(values['length'], 10), 1, 1000)
        const chars = [...input]
        parts = []
        for (let i = 0; i < chars.length; i += size) parts.push(chars.slice(i, i + size).join(''))
      } else if (mode === 'line') {
        parts = input.split(/\r\n|\r|\n/)
      } else {
        const delimiter = asString(values['delimiter'], ',')
        if (delimiter === '') throw new ToolError('分隔符不能为空')
        parts = input.split(delimiter)
      }
      if (asBool(values['removeEmpty'], true)) parts = parts.filter((part) => part.trim() !== '')
      const style = asString(values['outputFormat'], 'lines')
      const output =
        style === 'json'
          ? JSON.stringify(parts, null, 2)
          : style === 'numbered'
            ? parts.map((part, index) => `${String(index + 1).padStart(3, ' ')}. ${part}`).join('\n')
            : parts.join('\n')
      return { output, stats: `共拆分为 ${parts.length} 段` }
    },
  },

  {
    id: 'chinese-simplified-traditional',
    name: '中文简繁转换',
    category: 'text',
    description: '简体与繁体中文互转，支持地区用词差异',
    keywords: ['简繁', '繁体', '简体', 'opencc', '转换'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/chinese-simplified-traditional` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 7, default: '云计算与人工智能正在改变软件开发的方式。', required: true },
      {
        key: 'direction',
        label: '转换方向',
        kind: 'radio',
        default: 's2t',
        options: [
          { label: '简体 → 繁体', value: 's2t' },
          { label: '繁体 → 简体', value: 't2s' },
          { label: '简体 → 台湾正体', value: 's2tw' },
          { label: '简体 → 香港繁体', value: 's2hk' },
        ],
      },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'textarea' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '文本')
      const direction = asString(values['direction'], 's2t')
      const OpenCC = await import('opencc-js')
      const mapping: Record<string, { from: string; to: string }> = {
        s2t: { from: 'cn', to: 'twp' },
        t2s: { from: 'tw', to: 'cn' },
        s2tw: { from: 'cn', to: 'tw' },
        s2hk: { from: 'cn', to: 'hk' },
      }
      const config = mapping[direction] ?? mapping['s2t']!
      const convert = OpenCC.Converter({ from: config.from, to: config.to })
      const output = convert(input)
      const changed = [...input].filter((char, index) => char !== output[index]).length
      return { output, stats: `共 ${[...input].length} 字，其中 ${changed} 字发生转换` }
    },
  },

  {
    id: 'pinyin-convert',
    name: '拼音转换',
    category: 'text',
    description: '中文转拼音，支持声调样式、首字母与多音字',
    keywords: ['拼音', 'pinyin', '首字母', '声调'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/pinyin-convert` },
    fields: [
      { key: 'input', label: '中文文本', kind: 'textarea', rows: 5, default: '云工具集，重庆银行行长', required: true },
      {
        key: 'toneType',
        label: '声调样式',
        kind: 'radio',
        default: 'symbol',
        options: [
          { label: '符号（yún）', value: 'symbol' },
          { label: '数字（yun2）', value: 'num' },
          { label: '无声调（yun）', value: 'none' },
        ],
      },
      {
        key: 'outputMode',
        label: '输出形式',
        kind: 'radio',
        default: 'full',
        options: [
          { label: '完整拼音', value: 'full' },
          { label: '首字母', value: 'first' },
          { label: '姓氏模式', value: 'surname' },
        ],
      },
      { key: 'separator', label: '分隔符', kind: 'text', default: ' ', colSpan: 12 },
      { key: 'keepNonZh', label: '保留非中文字符', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '拼音结果', kind: 'textarea' },
      { key: 'detail', label: '逐字对照', kind: 'table', copyable: false, columns: [
        { key: 'char', label: '字', width: 70 },
        { key: 'pinyin', label: '拼音', width: 120, mono: true },
        { key: 'first', label: '首字母', width: 90, mono: true },
      ] },
    ],
    samples: [{ label: '多音字', values: { input: '重庆银行行长' } }],
    async run(values) {
      const input = requireString(values, 'input', '中文文本')
      const { pinyin } = await import('pinyin-pro')
      const toneType = asString(values['toneType'], 'symbol') as 'symbol' | 'num' | 'none'
      const separator = asString(values['separator'], ' ')
      const mode = asString(values['outputMode'], 'full')
      const nonZh = asBool(values['keepNonZh'], true) ? 'spaced' : 'removed'
      const pinyinMode = mode === 'surname' ? 'surname' : 'normal'

      const result = pinyin(input, {
        toneType,
        type: 'array',
        nonZh,
        mode: pinyinMode,
        v: true,
      }) as string[]
      const output =
        mode === 'first'
          ? (pinyin(input, { pattern: 'first', toneType: 'none', type: 'array', nonZh, mode: pinyinMode }) as string[]).join(separator)
          : result.join(separator)

      const chars = [...input]
      const detail = chars.map((char, index) => ({
        char,
        pinyin: result[index] ?? '-',
        first: (result[index] ?? '-').charAt(0).toUpperCase(),
      }))
      return { output, detail }
    },
  },

  {
    id: 'chinese-char-stats',
    name: '中文字符统计',
    category: 'text',
    description: '统计汉字、标点、英文、数字与空白字符分布',
    keywords: ['中文', '统计', '汉字', '标点', '字符'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/chinese-char-stats` },
    fields: [{ key: 'input', label: '文本', kind: 'textarea', rows: 8, default: '云工具集 CloudTools 2026，共 130 个工具！', required: true }],
    results: [
      { key: 'stats', label: '分类统计', kind: 'kv' },
      { key: 'chart', label: '占比', kind: 'meter' },
      { key: 'top', label: '高频汉字（前 20）', kind: 'table', copyable: false, columns: [
        { key: 'char', label: '字', width: 70 },
        { key: 'count', label: '次数', width: 90 },
        { key: 'percent', label: '占比', width: 100 },
      ] },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '文本')
      const counters = countCategories(input)
      const han = counters['han'] ?? 0
      const cnPunct = [...input].filter((char) => /[。，、；：？！“”‘’（）《》【】—…·]/.test(char)).length
      const enPunct = counters['punct'] ?? 0
      const total = [...input].length || 1
      const map = new Map<string, number>()
      for (const char of input) {
        if (!/[\u4e00-\u9fff]/.test(char)) continue
        map.set(char, (map.get(char) ?? 0) + 1)
      }
      const top = [...map.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([char, count]) => ({ char, count: String(count), percent: `${round((count / han || 0) * 100, 2)}%` }))
      return {
        stats: {
          总字符: String([...input].length),
          汉字: String(han),
          中文标点: String(cnPunct),
          英文标点: String(enPunct),
          英文字母: String(counters['letters']),
          数字: String(counters['digits']),
          空白: String((counters['spaces'] ?? 0) + (counters['newlines'] ?? 0)),
          其他: String(counters['other']),
          不重复汉字: String(map.size),
        },
        chart: round((han / total) * 100, 1),
        top,
      }
    },
  },

  {
    id: 'html-to-text',
    name: 'HTML 转纯文本',
    category: 'text',
    description: '去除 HTML 标签，保留可读文本与结构',
    keywords: ['html', '纯文本', '去标签', 'strip'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/html-to-text` },
    fields: [
      { key: 'input', label: 'HTML', kind: 'textarea', rows: 8, default: '<div><h1>标题</h1><p>段落 <b>加粗</b> 与 <a href="https://example.com">链接</a></p><ul><li>项目一</li><li>项目二</li></ul></div>', required: true },
      { key: 'keepLinks', label: '保留链接地址', kind: 'switch', default: true, colSpan: 8 },
      { key: 'keepLineBreaks', label: '块级元素换行', kind: 'switch', default: true, colSpan: 8 },
      { key: 'decodeEntities', label: '解码 HTML 实体', kind: 'switch', default: true, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: '纯文本', kind: 'textarea' },
      { key: 'stats', label: '统计', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', 'HTML')
      let text = input
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
      if (asBool(values['keepLinks'], true)) {
        text = text.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => `${label}（${href}）`)
      }
      if (asBool(values['keepLineBreaks'], true)) {
        text = text
          .replace(/<\s*br\s*\/?>/gi, '\n')
          .replace(/<\/\s*(p|div|li|h[1-6]|tr|section|article)\s*>/gi, '\n')
          .replace(/<\s*li[^>]*>/gi, '• ')
          .replace(/<\/\s*t[dh]\s*>/gi, '\t')
      }
      text = text.replace(/<[^>]+>/g, '')
      if (asBool(values['decodeEntities'], true)) {
        text = text
          .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
          .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(Number(dec)))
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;|&apos;/g, "'")
      }
      text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
      return {
        output: text,
        stats: { 原始长度: String([...input].length), 文本长度: String([...text].length), 压缩率: `${round((1 - text.length / (input.length || 1)) * 100, 1)}%`, 行数: String(text.split('\n').length) },
      }
    },
  },

  {
    id: 'markdown-to-html',
    name: 'Markdown 转 HTML',
    category: 'text',
    description: '把 Markdown 源码转换为 HTML 代码',
    keywords: ['markdown', 'html', '转换', 'md'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/markdown-to-html` },
    fields: [
      { key: 'input', label: 'Markdown', kind: 'textarea', rows: 10, default: '# 标题\n\n- 列表项 1\n- 列表项 2\n\n**加粗** 与 `代码`', required: true },
      { key: 'breaks', label: '单换行转 br', kind: 'switch', default: false, colSpan: 8 },
      { key: 'wrap', label: '输出完整 HTML 文档', kind: 'switch', default: false, colSpan: 8 },
      { key: 'inline', label: '单行输出（去除换行）', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: 'HTML 代码', kind: 'code' },
      { key: 'preview', label: '渲染预览', kind: 'html' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'Markdown')
      const { marked } = await import('marked')
      marked.setOptions({ gfm: true, breaks: asBool(values['breaks']) })
      let output = await marked.parse(input)
      if (asBool(values['wrap'])) {
        output = `<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8" />\n<title>Markdown</title>\n</head>\n<body>\n${output}\n</body>\n</html>`
      }
      if (asBool(values['inline'])) output = output.replace(/\n/g, '')
      return { output, preview: await marked.parse(input) }
    },
  },

  {
    id: 'string-to-json',
    name: '字符串转 JSON',
    category: 'text',
    description: '文本与 JSON 字符串互转，支持逐行转数组与 CSV 转对象数组',
    keywords: ['json', '字符串', '转义', '数组', 'csv'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/string-to-json` },
    fields: [
      {
        key: 'mode',
        label: '转换方式',
        kind: 'radio',
        default: 'escape',
        options: [
          { label: '文本 → JSON 字符串（转义）', value: 'escape' },
          { label: 'JSON 字符串 → 文本（反转义）', value: 'unescape' },
          { label: '逐行 → JSON 数组', value: 'array' },
          { label: 'CSV → JSON 对象数组', value: 'csv' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 8, default: '第一行\n第二行', required: true },
      { key: 'csvHeader', label: '首行为表头', kind: 'switch', default: true, showWhen: (values) => asString(values['mode']) === 'csv' },
      { key: 'indent', label: '缩进空格', kind: 'int', default: 2, min: 0, max: 8, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [
      { label: '转义', values: { mode: 'escape', input: 'he said "hi"\n换行' } },
      { label: 'CSV', values: { mode: 'csv', input: 'name,age\n张三,18\n李四,20' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const mode = asString(values['mode'], 'escape')
      const indent = clamp(asInt(values['indent'], 2), 0, 8)

      if (mode === 'escape') {
        const output = JSON.stringify(input) ?? '""'
        return { output, stats: `${[...input].length} 字符 → ${[...output].length} 字符` }
      }
      if (mode === 'unescape') {
        const raw = input.trim()
        const normalized = raw.startsWith('"') ? raw : `"${raw}"`
        let output: string
        try {
          output = JSON.parse(normalized) as string
        } catch (error) {
          throw new ToolError(`反转义失败：${(error as Error).message}`)
        }
        return { output, stats: `${[...raw].length} 字符 → ${[...output].length} 字符` }
      }
      if (mode === 'array') {
        const lines = toLines(input, true)
        return { output: JSON.stringify(lines, null, indent), stats: `共 ${lines.length} 项` }
      }

      const lines = toLines(input, true)
      if (lines.length === 0) throw new ToolError('CSV 内容为空')
      const splitRow = (row: string): string[] => {
        const cells: string[] = []
        let current = ''
        let quoted = false
        for (let i = 0; i < row.length; i++) {
          const char = row[i] ?? ''
          if (quoted) {
            if (char === '"' && row[i + 1] === '"') {
              current += '"'
              i++
            } else if (char === '"') quoted = false
            else current += char
          } else if (char === '"') quoted = true
          else if (char === ',') {
            cells.push(current.trim())
            current = ''
          } else current += char
        }
        cells.push(current.trim())
        return cells
      }
      const withHeader = asBool(values['csvHeader'], true)
      const header = withHeader ? splitRow(lines[0] ?? '') : null
      const body = withHeader ? lines.slice(1) : lines
      const rows = body.map((line) => {
        const cells = splitRow(line)
        if (!header) return cells
        const record: Record<string, string> = {}
        header.forEach((key, index) => {
          record[key === '' ? `col${index + 1}` : key] = cells[index] ?? ''
        })
        return record
      })
      return { output: JSON.stringify(rows, null, indent), stats: `共 ${rows.length} 行${header ? ` × ${header.length} 列` : ''}` }
    },
  },
]
