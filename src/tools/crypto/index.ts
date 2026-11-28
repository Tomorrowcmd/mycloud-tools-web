import type { ToolDefinition } from '@/core/types'
import { asBool, asInt, asString, clamp, requireString, round, ToolError } from '@/lib/common'
import { digestBytes, hmacBytes, pbkdf2Bytes, requireSubtle, type DigestAlgorithm } from '@/lib/webcrypto'

const CATEGORY = '/crypto'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder('utf-8', { fatal: false })

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToBytes(input: string): Uint8Array<ArrayBuffer> {
  const clean = input.replace(/[\r\n\s]/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4)
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    throw new ToolError('Base64 内容非法')
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function bytesToHex(bytes: Uint8Array, upper = false): string {
  let hex = ''
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0')
  return upper ? hex.toUpperCase() : hex
}

function hexToBytes(input: string): Uint8Array<ArrayBuffer> {
  const clean = input.replace(/[^0-9a-fA-F]/g, '')
  if (clean.length % 2 !== 0) throw new ToolError('十六进制长度必须为偶数')
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return bytes
}

function base32Encode(text: string): string {
  const bytes = textEncoder.encode(text)
  let bits = 0
  let value = 0
  let output = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  while (output.length % 8 !== 0) output += '='
  return output
}

function base32Decode(input: string): string {
  const clean = input.replace(/=+$/, '').replace(/\s/g, '').toUpperCase()
  if (clean === '') return ''
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index === -1) throw new ToolError(`非法 Base32 字符：${char}`)
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return textDecoder.decode(new Uint8Array(out))
}

function base58Encode(text: string): string {
  const bytes = textEncoder.encode(text)
  if (bytes.length === 0) return ''
  let number = 0n
  for (const byte of bytes) number = number * 256n + BigInt(byte)
  let output = ''
  while (number > 0n) {
    const remainder = Number(number % 58n)
    output = (BASE58_ALPHABET[remainder] ?? '') + output
    number /= 58n
  }
  for (const byte of bytes) {
    if (byte !== 0) break
    output = '1' + output
  }
  return output
}

function base58Decode(input: string): string {
  const clean = input.trim()
  if (clean === '') return ''
  let number = 0n
  for (const char of clean) {
    const index = BASE58_ALPHABET.indexOf(char)
    if (index === -1) throw new ToolError(`非法 Base58 字符：${char}`)
    number = number * 58n + BigInt(index)
  }
  const bytes: number[] = []
  while (number > 0n) {
    bytes.unshift(Number(number % 256n))
    number /= 256n
  }
  for (const char of clean) {
    if (char !== '1') break
    bytes.unshift(0)
  }
  return textDecoder.decode(new Uint8Array(bytes))
}

const HTML_NAMED_ENTITIES: [string, string][] = [
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#39;'],
  [' ', '&nbsp;'],
  ['©', '&copy;'],
  ['®', '&reg;'],
  ['™', '&trade;'],
  ['€', '&euro;'],
  ['£', '&pound;'],
  ['¥', '&yen;'],
  ['¢', '&cent;'],
  ['°', '&deg;'],
  ['±', '&plusmn;'],
  ['×', '&times;'],
  ['÷', '&divide;'],
  ['…', '&hellip;'],
  ['—', '&mdash;'],
  ['–', '&ndash;'],
  ['“', '&ldquo;'],
  ['”', '&rdquo;'],
  ['‘', '&lsquo;'],
  ['’', '&rsquo;'],
  ['·', '&middot;'],
  ['←', '&larr;'],
  ['→', '&rarr;'],
  ['↑', '&uarr;'],
  ['↓', '&darr;'],
  ['♥', '&hearts;'],
  ['α', '&alpha;'],
  ['β', '&beta;'],
  ['π', '&pi;'],
  ['Ω', '&Omega;'],
  ['∑', '&sum;'],
  ['√', '&radic;'],
  ['∞', '&infin;'],
  ['≠', '&ne;'],
  ['≤', '&le;'],
  ['≥', '&ge;'],
]

function encodeNamedEntities(text: string): string {
  let output = text
  for (const [char, entity] of HTML_NAMED_ENTITIES) {
    output = output.split(char).join(entity)
  }
  return output
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => {
      const found = HTML_NAMED_ENTITIES.find(([, entity]) => entity === `&${name};`)
      return found ? found[0] : match
    })
}

function pemFromDer(der: ArrayBuffer, label: string): string {
  const base64 = bytesToBase64(new Uint8Array(der))
  const lines: string[] = []
  for (let i = 0; i < base64.length; i += 64) lines.push(base64.slice(i, i + 64))
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

async function loadCryptoJs() {
  return (await import('crypto-js')).default
}

export const cryptoTools: ToolDefinition[] = [
  {
    id: 'base32-codec',
    name: 'Base32 编解码',
    category: 'crypto',
    description: 'RFC 4648 Base32 编码与解码，常用于 DNSSEC 与 TOTP',
    keywords: ['base32', '编码', '解码', 'rfc4648', 'totp'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/base32-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        colSpan: 8,
        options: [
          { label: '编码', value: 'encode' },
          { label: '解码', value: 'decode' },
        ],
      },
      { key: 'noPadding', label: '去掉 = 填充', kind: 'switch', default: false, colSpan: 8 },
      { key: 'lowerCase', label: '小写输出', kind: 'switch', default: false, colSpan: 8 },
      { key: 'input', label: '输入', kind: 'textarea', rows: 6, default: 'CloudTools 云工具集', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [
      { label: '编码', values: { mode: 'encode', input: 'CloudTools' } },
      { label: '解码', values: { mode: 'decode', input: 'JBSWY3DPEBLW64TMMQQQ====' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      let output = encode ? base32Encode(input) : base32Decode(input)
      if (encode) {
        if (asBool(values['noPadding'])) output = output.replace(/=+$/, '')
        if (asBool(values['lowerCase'])) output = output.toLowerCase()
      }
      const bytes = encode ? textEncoder.encode(input) : textEncoder.encode(output)
      return {
        output,
        info: {
          字符集: BASE32_ALPHABET,
          原始字节: String(bytes.length),
          输出长度: String([...output].length),
          方向: encode ? '文本 → Base32' : 'Base32 → 文本',
        },
      }
    },
  },

  {
    id: 'base58-codec',
    name: 'Base58 编解码',
    category: 'crypto',
    description: '比特币字母表 Base58 编解码，去除易混淆字符',
    keywords: ['base58', 'bitcoin', '编码', '解码', 'ipfs'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/base58-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        options: [
          { label: '编码', value: 'encode' },
          { label: '解码', value: 'decode' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 5, default: 'Hello CloudTools', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [
      { label: '编码', values: { mode: 'encode', input: 'Hello CloudTools' } },
      { label: '解码', values: { mode: 'decode', input: 'JxEkRTrfcQYxhVvBzTuA' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const output = encode ? base58Encode(input) : base58Decode(input)
      return {
        output,
        info: {
          字符集: BASE58_ALPHABET,
          排除字符: '0 O I l（易混淆）',
          方向: encode ? '文本 → Base58' : 'Base58 → 文本',
          输出长度: String([...output].length),
        },
      }
    },
  },

  {
    id: 'base64-codec',
    name: 'Base64 编解码',
    category: 'crypto',
    description: 'Base64 双向编解码，支持 URL 安全与十六进制输出',
    keywords: ['base64', '编码', '解码', '双向'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/base64-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        colSpan: 8,
        options: [
          { label: '编码', value: 'encode' },
          { label: '解码', value: 'decode' },
        ],
      },
      { key: 'urlSafe', label: 'URL 安全字符集', kind: 'switch', default: false, colSpan: 8 },
      { key: 'showHex', label: '同时输出十六进制', kind: 'switch', default: false, colSpan: 8 },
      { key: 'input', label: '输入', kind: 'textarea', rows: 6, default: '云工具集 CloudTools', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'hex', label: '十六进制', kind: 'code' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [{ label: '编码', values: { mode: 'encode' } }],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const urlSafe = asBool(values['urlSafe'])
      let output: string
      let bytes: Uint8Array
      if (encode) {
        bytes = textEncoder.encode(input)
        output = bytesToBase64(bytes)
        if (urlSafe) output = output.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      } else {
        bytes = base64ToBytes(input)
        output = textDecoder.decode(bytes)
      }
      return {
        output,
        hex: asBool(values['showHex']) ? bytesToHex(bytes) : '',
        info: {
          方向: encode ? '文本 → Base64' : 'Base64 → 文本',
          字节数: String(bytes.length),
          输出长度: String([...output].length),
          字符集: urlSafe ? 'URL 安全（- _，无填充）' : '标准（+ /，= 填充）',
        },
      }
    },
  },

  {
    id: 'hex-codec',
    name: 'Hex 编解码',
    category: 'crypto',
    description: '文本与十六进制字符串互转',
    keywords: ['hex', '十六进制', '编码', '解码'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/hex-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        colSpan: 8,
        options: [
          { label: '文本 → Hex', value: 'encode' },
          { label: 'Hex → 文本', value: 'decode' },
        ],
      },
      { key: 'upper', label: '大写输出', kind: 'switch', default: false, colSpan: 8 },
      { key: 'separator', label: '字节分隔符', kind: 'text', default: '', colSpan: 8, placeholder: '如空格或 :' },
      { key: 'input', label: '输入', kind: 'textarea', rows: 5, default: 'CloudTools', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [{ label: '编码', values: { mode: 'encode' } }],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const separator = asString(values['separator'])
      if (encode) {
        const bytes = textEncoder.encode(input)
        const parts = [...bytes].map((byte) => byte.toString(16).padStart(2, '0'))
        const output = asBool(values['upper']) ? parts.join(separator).toUpperCase() : parts.join(separator)
        return { output, info: { 字节数: String(bytes.length), 方向: '文本 → Hex', UTF8字节: parts.join(' ') } }
      }
      const bytes = hexToBytes(input)
      return {
        output: textDecoder.decode(bytes),
        info: { 字节数: String(bytes.length), 方向: 'Hex → 文本', Base64: bytesToBase64(bytes) },
      }
    },
  },

  {
    id: 'url-codec',
    name: 'URL 编解码',
    category: 'crypto',
    description: 'URL Encoding 双向转换，支持组件、整段 URL 与表单三种模式',
    keywords: ['url', 'encode', 'decode', 'percent', '编码'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/url-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        colSpan: 8,
        options: [
          { label: '编码', value: 'encode' },
          { label: '解码', value: 'decode' },
        ],
      },
      {
        key: 'variant',
        label: '模式',
        kind: 'radio',
        default: 'component',
        colSpan: 16,
        options: [
          { label: '查询参数', value: 'component' },
          { label: '整段 URL', value: 'uri' },
          { label: '表单（空格→+）', value: 'form' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 5, default: 'https://example.com/s?q=云工具集&page=2', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [
      { label: '编码', values: { mode: 'encode' } },
      { label: '解码', values: { mode: 'decode', input: 'https%3A%2F%2Fexample.com%2Fs%3Fq%3D%E4%BA%91%E5%B7%A5%E5%85%B7%E9%9B%86' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const variant = asString(values['variant'], 'component')
      let output: string
      if (encode) {
        output =
          variant === 'uri'
            ? encodeURI(input)
            : variant === 'form'
              ? encodeURIComponent(input).replace(/%20/g, '+')
              : encodeURIComponent(input)
      } else {
        const prepared = variant === 'form' ? input.replace(/\+/g, ' ') : input
        try {
          output = variant === 'uri' ? decodeURI(prepared) : decodeURIComponent(prepared)
        } catch (error) {
          throw new ToolError(`解码失败：${(error as Error).message}`)
        }
      }
      const percentCount = (output.match(/%[0-9A-Fa-f]{2}/g) ?? []).length
      return { output, info: { 方向: encode ? '文本 → URL 编码' : 'URL 编码 → 文本', 模式: variant, 长度变化: `${input.length} → ${output.length}`, 转义字节数: String(percentCount) } }
    },
  },

  {
    id: 'html-entity-convert',
    name: 'HTML 实体转换',
    category: 'crypto',
    description: 'HTML 实体与字符双向转换，覆盖常用命名实体与数字实体',
    keywords: ['html', 'entity', '实体', '转义', '编码'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/html-entity-convert` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        colSpan: 8,
        options: [
          { label: '字符 → 实体', value: 'encode' },
          { label: '实体 → 字符', value: 'decode' },
        ],
      },
      {
        key: 'style',
        label: '实体风格',
        kind: 'radio',
        default: 'named',
        colSpan: 16,
        options: [
          { label: '命名实体（&amp;）', value: 'named' },
          { label: '十六进制（&#x26;）', value: 'hex' },
          { label: '十进制（&#38;）', value: 'decimal' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 6, default: '<p>“云工具集” &copy; 2026</p>', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'preview', label: '渲染预览', kind: 'html' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [
      { label: '字符转实体', values: { mode: 'encode' } },
      { label: '实体转字符', values: { mode: 'decode', input: '&lt;b&gt;&amp;copy;&lt;/b&gt;' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const style = asString(values['style'], 'named')
      let output: string
      if (encode) {
        if (style === 'named') {
          output = encodeNamedEntities(input)
        } else {
          output = [...input]
            .map((char) => {
              const code = char.codePointAt(0) ?? 0
              if (code < 128 && char !== '&' && char !== '<' && char !== '>' && char !== '"' && char !== "'") return char
              return style === 'hex' ? `&#x${code.toString(16)};` : `&#${code};`
            })
            .join('')
        }
      } else {
        output = decodeEntities(input)
      }
      return {
        output,
        preview: escapeHtml(encode ? input : output),
        info: { 方向: encode ? '字符 → 实体' : '实体 → 字符', 风格: style, 命名实体数: String(HTML_NAMED_ENTITIES.length), 长度变化: `${input.length} → ${output.length}` },
      }
    },
  },

  {
    id: 'unicode-codec',
    name: 'Unicode 编解码',
    category: 'crypto',
    description: 'Unicode 转义序列双向转换，支持 \\u、\\x 与 HTML 实体',
    keywords: ['unicode', '编码', '解码', 'escape', '\\u'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/unicode-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encode',
        colSpan: 8,
        options: [
          { label: '文本 → 编码', value: 'encode' },
          { label: '编码 → 文本', value: 'decode' },
        ],
      },
      {
        key: 'style',
        label: '编码风格',
        kind: 'radio',
        default: 'backslashU',
        colSpan: 16,
        options: [
          { label: '\\u4e2d', value: 'backslashU' },
          { label: '\\x41（仅 ASCII）', value: 'backslashX' },
          { label: '&#x4e2d;', value: 'htmlHex' },
          { label: 'U+4E2D', value: 'codePoint' },
        ],
      },
      { key: 'nonAsciiOnly', label: '仅转义非 ASCII', kind: 'switch', default: true },
      { key: 'input', label: '输入', kind: 'textarea', rows: 5, default: '云工具集 CloudTools', required: true },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '信息', kind: 'kv' },
    ],
    samples: [{ label: '编码', values: { mode: 'encode' } }],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const style = asString(values['style'], 'backslashU')
      const nonAsciiOnly = asBool(values['nonAsciiOnly'], true)

      if (encode) {
        let output = ''
        for (const char of input) {
          const code = char.codePointAt(0) ?? 0
          const plain = nonAsciiOnly && code < 128
          if (plain) {
            output += char
            continue
          }
          if (style === 'backslashX' && code < 256) output += `\\x${code.toString(16).padStart(2, '0')}`
          else if (style === 'backslashX') output += `\\u${code.toString(16).padStart(4, '0')}`
          else if (style === 'htmlHex') output += `&#x${code.toString(16)};`
          else if (style === 'codePoint') output += `${output === '' ? '' : ' '}U+${code.toString(16).toUpperCase().padStart(4, '0')}`
          else output += `\\u${code.toString(16).padStart(4, '0')}`
        }
        return { output, info: { 方向: '文本 → Unicode 编码', 风格: style, 字符数: String([...input].length), 码点范围: describeCodePoints(input) } }
      }

      const output = input
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/U\+([0-9a-fA-F]{4,6})/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
      return { output, info: { 方向: 'Unicode 编码 → 文本', 风格: '自动识别', 字符数: String([...output].length), 码点范围: describeCodePoints(output) } }
    },
  },

  {
    id: 'utf8-convert',
    name: 'UTF-8 编码转换',
    category: 'crypto',
    description: '查看文本的 UTF-8 字节序列、码点与 BOM 处理',
    keywords: ['utf8', 'utf-8', '编码', '字节', 'bom', '码点'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/utf8-convert` },
    fields: [
      { key: 'input', label: '文本', kind: 'textarea', rows: 5, default: '云A😀', required: true },
      {
        key: 'outputFormat',
        label: '输出形式',
        kind: 'radio',
        default: 'table',
        options: [
          { label: '逐字符表', value: 'table' },
          { label: '十六进制', value: 'hex' },
          { label: 'Base64', value: 'base64' },
        ],
      },
      { key: 'withBom', label: '添加 UTF-8 BOM', kind: 'switch', default: false, colSpan: 12 },
      { key: 'stripBom', label: '去除输入中的 BOM', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'table', label: '字符明细', kind: 'table', copyable: false, columns: [
        { key: 'char', label: '字符', width: 80 },
        { key: 'codePoint', label: '码点', width: 110, mono: true },
        { key: 'bytes', label: 'UTF-8 字节', width: 150, mono: true },
        { key: 'length', label: '字节数', width: 90 },
        { key: 'name', label: '说明' },
      ] },
      { key: 'info', label: '统计', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      let input = requireString(values, 'input', '文本')
      const hadBom = input.charCodeAt(0) === 0xfeff
      if (asBool(values['stripBom'], true)) input = input.replace(/^\uFEFF/, '')
      const chars = [...input]
      const rows = chars.map((char) => {
        const bytes = textEncoder.encode(char)
        const code = char.codePointAt(0) ?? 0
        return {
          char: char === ' ' ? '␣' : char,
          codePoint: `U+${code.toString(16).toUpperCase().padStart(4, '0')}`,
          bytes: bytesToHex(bytes, true).replace(/(.{2})/g, '$1 ').trim(),
          length: String(bytes.length),
          name: describeChar(char),
        }
      })
      const allBytes = textEncoder.encode(input)
      const withBom = asBool(values['withBom'])
      const outputStyle = asString(values['outputFormat'], 'table')
      const payload = withBom ? new Uint8Array([0xef, 0xbb, 0xbf, ...allBytes]) : allBytes
      const output =
        outputStyle === 'hex'
          ? bytesToHex(payload, true)
          : outputStyle === 'base64'
            ? bytesToBase64(payload)
            : rows.map((row) => `${row.char} → ${row.codePoint} → ${row.bytes}`).join('\n')
      return {
        output,
        table: rows,
        info: {
          字符数: String(chars.length),
          UTF8字节数: String(allBytes.length),
          含BOM字节数: String(allBytes.length + 3),
          UTF16单元数: String(input.length),
          原输入含BOM: hadBom ? '是' : '否',
          平均每字符: `${round(allBytes.length / (chars.length || 1), 2)} 字节`,
        },
      }
    },
  },

  {
    id: 'aes-codec',
    name: 'AES 加解密',
    category: 'crypto',
    description: 'AES 对称加解密，口令派生密钥，支持 CBC/CFB/OFB/CTR/ECB',
    keywords: ['aes', '加密', '解密', '对称', 'cbc', '口令'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/aes-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encrypt',
        colSpan: 8,
        options: [
          { label: '加密', value: 'encrypt' },
          { label: '解密', value: 'decrypt' },
        ],
      },
      {
        key: 'cipherMode',
        label: '分组模式',
        kind: 'radio',
        default: 'CBC',
        colSpan: 16,
        options: [
          { label: 'CBC', value: 'CBC' },
          { label: 'CFB', value: 'CFB' },
          { label: 'OFB', value: 'OFB' },
          { label: 'CTR', value: 'CTR' },
          { label: 'ECB', value: 'ECB' },
        ],
      },
      { key: 'input', label: '内容', kind: 'textarea', rows: 5, default: '云工具集 AES 演示数据', required: true },
      { key: 'passphrase', label: '口令', kind: 'text', default: 'cloud-tools-passphrase', required: true, tip: '通过 EvpKDF（MD5）派生 256 位密钥与 128 位 IV' },
      {
        key: 'outputFormat',
        label: '密文格式',
        kind: 'radio',
        default: 'base64',
        colSpan: 12,
        options: [
          { label: 'Base64（OpenSSL）', value: 'base64' },
          { label: 'Hex', value: 'hex' },
        ],
      },
      { key: 'iterations', label: '密钥派生迭代次数', kind: 'int', default: 1, min: 1, max: 10000, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '算法信息', kind: 'kv' },
    ],
    docs: '口令模式与 OpenSSL `aes-256-cbc -k` 兼容；ECB 模式不安全，仅用于兼容旧系统。',
    samples: [{ label: '加密', values: { mode: 'encrypt' } }],
    async run(values) {
      const input = requireString(values, 'input', '内容')
      const passphrase = requireString(values, 'passphrase', '口令')
      const cipherMode = asString(values['cipherMode'], 'CBC')
      const outputFormat = asString(values['outputFormat'], 'base64')
      const iterations = clamp(asInt(values['iterations'], 1), 1, 10000)
      const encrypt = asString(values['mode'], 'encrypt') === 'encrypt'
      const CryptoJS = await loadCryptoJs()

      const modeMap = {
        CBC: CryptoJS.mode.CBC,
        CFB: CryptoJS.mode.CFB,
        OFB: CryptoJS.mode.OFB,
        CTR: CryptoJS.mode.CTR,
        ECB: CryptoJS.mode.ECB,
      }
      const options = { mode: modeMap[cipherMode as keyof typeof modeMap], padding: CryptoJS.pad.Pkcs7, iterations }

      if (encrypt) {
        const encrypted = CryptoJS.AES.encrypt(input, passphrase, options)
        const base64 = encrypted.toString()
        const hex = encrypted.ciphertext.toString(CryptoJS.enc.Hex)
        return {
          output: outputFormat === 'hex' ? hex : base64,
          info: {
            算法: 'AES-256',
            分组模式: cipherMode,
            填充: 'PKCS7',
            密钥派生: `EvpKDF（MD5，${iterations} 次迭代）`,
            盐值: encrypted.salt ? encrypted.salt.toString(CryptoJS.enc.Hex) : '（ECB 无盐）',
            密文长度: `${encrypted.ciphertext.sigBytes} 字节`,
          },
        }
      }

      const params =
        outputFormat === 'hex'
          ? CryptoJS.AES.decrypt(
              CryptoJS.lib.CipherParams.create({ ciphertext: CryptoJS.enc.Hex.parse(input.trim()) }),
              passphrase,
              options,
            )
          : CryptoJS.AES.decrypt(input.trim(), passphrase, options)
      const plaintext = params.toString(CryptoJS.enc.Utf8)
      if (!plaintext) throw new ToolError('解密失败，请检查口令、分组模式与密文格式')
      return { output: plaintext, info: { 算法: 'AES-256', 分组模式: cipherMode, 填充: 'PKCS7', 明文长度: `${textEncoder.encode(plaintext).length} 字节` } }
    },
  },

  {
    id: 'des-codec',
    name: 'DES 加解密',
    category: 'crypto',
    description: 'DES / 3DES 加解密，仅用于兼容旧系统',
    keywords: ['des', '3des', 'tripledes', '加密', '解密', '兼容'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/des-codec` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encrypt',
        colSpan: 8,
        options: [
          { label: '加密', value: 'encrypt' },
          { label: '解密', value: 'decrypt' },
        ],
      },
      {
        key: 'algorithm',
        label: '算法',
        kind: 'radio',
        default: 'TripleDES',
        colSpan: 16,
        options: [
          { label: 'DES（56 位）', value: 'DES' },
          { label: '3DES（168 位）', value: 'TripleDES' },
        ],
      },
      { key: 'input', label: '内容', kind: 'textarea', rows: 5, default: 'legacy system data', required: true },
      { key: 'passphrase', label: '口令', kind: 'text', default: 'legacy-key', required: true },
      {
        key: 'cipherMode',
        label: '分组模式',
        kind: 'radio',
        default: 'CBC',
        options: [
          { label: 'CBC', value: 'CBC' },
          { label: 'ECB', value: 'ECB' },
        ],
      },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '算法信息', kind: 'kv' },
    ],
    docs: 'DES 密钥长度仅 56 位，已可被暴力破解，新系统请使用 AES。',
    samples: [{ label: '3DES 加密', values: { algorithm: 'TripleDES', mode: 'encrypt' } }],
    async run(values) {
      const input = requireString(values, 'input', '内容')
      const passphrase = requireString(values, 'passphrase', '口令')
      const algorithm = asString(values['algorithm'], 'TripleDES')
      const cipherMode = asString(values['cipherMode'], 'CBC')
      const encrypt = asString(values['mode'], 'encrypt') === 'encrypt'
      const CryptoJS = await loadCryptoJs()
      const cipher = algorithm === 'DES' ? CryptoJS.DES : CryptoJS.TripleDES
      const options = {
        mode: cipherMode === 'CBC' ? CryptoJS.mode.CBC : CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7,
      }

      if (encrypt) {
        const encrypted = cipher.encrypt(input, passphrase, options)
        return {
          output: encrypted.toString(),
          info: {
            算法: algorithm === 'DES' ? 'DES（56 位密钥）' : 'TripleDES（168 位密钥）',
            分组模式: cipherMode,
            填充: 'PKCS7',
            密文长度: `${encrypted.ciphertext.sigBytes} 字节`,
            安全提示: algorithm === 'DES' ? 'DES 已不安全，仅用于兼容' : '3DES 亦建议在迁移期后停用',
          },
        }
      }

      const decrypted = cipher.decrypt(input.trim(), passphrase, options).toString(CryptoJS.enc.Utf8)
      if (!decrypted) throw new ToolError('解密失败，请检查口令、算法与分组模式')
      return { output: decrypted, info: { 算法: algorithm, 分组模式: cipherMode, 明文长度: `${textEncoder.encode(decrypted).length} 字节` } }
    },
  },

  {
    id: 'rsa-keygen',
    name: 'RSA 密钥生成',
    category: 'crypto',
    description: '生成 RSA 公钥/私钥（PEM 与 JWK），支持加密与签名两种用途',
    keywords: ['rsa', '密钥', '公钥', '私钥', 'pem', 'jwk', 'keygen'],
    kind: 'generator',
    api: { method: 'POST', path: `${CATEGORY}/rsa-keygen`, note: '生产环境建议由后端生成并安全存储私钥' },
    fields: [
      { key: 'modulusLength', label: '密钥长度', kind: 'int', default: 2048, min: 2048, max: 4096, step: 1024, colSpan: 12 },
      {
        key: 'usage',
        label: '用途',
        kind: 'radio',
        default: 'encrypt',
        colSpan: 12,
        options: [
          { label: '加密（RSA-OAEP）', value: 'encrypt' },
          { label: '签名（PKCS#1 v1.5）', value: 'sign' },
        ],
      },
      {
        key: 'hash',
        label: '摘要算法',
        kind: 'radio',
        default: 'SHA-256',
        options: [
          { label: 'SHA-256', value: 'SHA-256' },
          { label: 'SHA-384', value: 'SHA-384' },
          { label: 'SHA-512', value: 'SHA-512' },
        ],
      },
    ],
    results: [
      { key: 'publicKey', label: '公钥（PEM）', kind: 'code' },
      { key: 'privateKey', label: '私钥（PEM）', kind: 'code' },
      { key: 'jwk', label: '公钥 JWK', kind: 'code' },
      { key: 'info', label: '密钥信息', kind: 'kv' },
    ],
    docs: '密钥完全在浏览器 Web Crypto 中生成，不会上传；关闭页面即丢失，请自行保存。',
    samples: [{ label: '2048 位加密密钥', values: { modulusLength: 2048, usage: 'encrypt' } }],
    async run(values) {
      requireSubtle('RSA 密钥生成')
      const modulusLength = clamp(asInt(values['modulusLength'], 2048), 2048, 4096)
      const usage = asString(values['usage'], 'encrypt')
      const hash = asString(values['hash'], 'SHA-256')
      const algorithm =
        usage === 'sign'
          ? { name: 'RSASSA-PKCS1-v1_5', modulusLength, publicExponent: new Uint8Array([1, 0, 1]), hash }
          : { name: 'RSA-OAEP', modulusLength, publicExponent: new Uint8Array([1, 0, 1]), hash }
      const usages: KeyUsage[] = usage === 'sign' ? ['sign', 'verify'] : ['encrypt', 'decrypt']
      const pair = (await crypto.subtle.generateKey(algorithm, true, usages)) as CryptoKeyPair
      const [spki, pkcs8, jwk] = await Promise.all([
        crypto.subtle.exportKey('spki', pair.publicKey),
        crypto.subtle.exportKey('pkcs8', pair.privateKey),
        crypto.subtle.exportKey('jwk', pair.publicKey),
      ])
      return {
        publicKey: pemFromDer(spki, 'PUBLIC KEY'),
        privateKey: pemFromDer(pkcs8, 'PRIVATE KEY'),
        jwk: JSON.stringify(jwk, null, 2),
        info: {
          算法: usage === 'sign' ? 'RSASSA-PKCS1-v1_5' : 'RSA-OAEP',
          密钥长度: `${modulusLength} bit`,
          公钥指数: '65537',
          摘要算法: hash,
          用途: usages.join(' / '),
          公钥格式: 'X.509 SubjectPublicKeyInfo（PEM）',
          私钥格式: 'PKCS#8（PEM）',
          生成时间: new Date().toLocaleString('zh-CN'),
        },
      }
    },
  },

  {
    id: 'sha256-hash',
    name: 'SHA256 哈希',
    category: 'crypto',
    description: 'SHA-256 摘要，支持加盐与 PBKDF2 多轮迭代',
    keywords: ['sha256', 'sha-256', '哈希', '摘要', 'pbkdf2'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/sha256-hash` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 5, default: 'CloudTools', required: true },
      { key: 'salt', label: '盐值', kind: 'text', default: '', colSpan: 8 },
      { key: 'iterations', label: '迭代次数（>1 走 PBKDF2）', kind: 'int', default: 1, min: 1, max: 200000, colSpan: 8 },
      { key: 'upper', label: '大写输出', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'hex', label: 'SHA-256（Hex）', kind: 'text' },
      { key: 'base64', label: 'SHA-256（Base64）', kind: 'text' },
      { key: 'info', label: '计算信息', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '原始文本')
      const salt = asString(values['salt'])
      const iterations = clamp(asInt(values['iterations'], 1), 1, 200000)
      const upper = asBool(values['upper'])
      const started = performance.now()

      const digest =
        iterations > 1 || salt !== ''
          ? await pbkdf2Bytes(input, salt, iterations, 'SHA-256')
          : await digestBytes('SHA-256', textEncoder.encode(input))
      const cost = round(performance.now() - started, 2)
      const hex = bytesToHex(digest, upper)
      return {
        hex,
        base64: bytesToBase64(digest),
        info: {
          算法: iterations > 1 || salt !== '' ? 'PBKDF2-HMAC-SHA256' : 'SHA-256',
          迭代次数: String(iterations),
          盐值: salt === '' ? '（无）' : salt,
          摘要长度: '256 bit（32 字节）',
          输入字节: String(textEncoder.encode(input).length),
          本地耗时: `${cost} ms`,
        },
      }
    },
  },

  {
    id: 'sha512-hash',
    name: 'SHA512 哈希',
    category: 'crypto',
    description: 'SHA-512 摘要，支持加盐与 PBKDF2 多轮迭代',
    keywords: ['sha512', 'sha-512', '哈希', '摘要'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/sha512-hash` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 5, default: 'CloudTools', required: true },
      { key: 'salt', label: '盐值', kind: 'text', default: '', colSpan: 8 },
      { key: 'iterations', label: '迭代次数（>1 走 PBKDF2）', kind: 'int', default: 1, min: 1, max: 100000, colSpan: 8 },
      { key: 'truncate', label: '截取长度（0 表示不截取）', kind: 'int', default: 0, min: 0, max: 128, colSpan: 8 },
    ],
    results: [
      { key: 'hex', label: 'SHA-512（Hex）', kind: 'text' },
      { key: 'base64', label: 'SHA-512（Base64）', kind: 'text' },
      { key: 'info', label: '计算信息', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '原始文本')
      const salt = asString(values['salt'])
      const iterations = clamp(asInt(values['iterations'], 1), 1, 100000)
      const truncate = clamp(asInt(values['truncate'], 0), 0, 128)
      const started = performance.now()

      const digest =
        iterations > 1 || salt !== ''
          ? await pbkdf2Bytes(input, salt, iterations, 'SHA-512')
          : await digestBytes('SHA-512', textEncoder.encode(input))
      const cost = round(performance.now() - started, 2)
      const fullHex = bytesToHex(digest)
      return {
        hex: truncate === 0 ? fullHex : fullHex.slice(0, truncate),
        base64: bytesToBase64(digest),
        info: {
          算法: iterations > 1 || salt !== '' ? 'PBKDF2-HMAC-SHA512' : 'SHA-512',
          迭代次数: String(iterations),
          盐值: salt === '' ? '（无）' : salt,
          摘要长度: '512 bit（64 字节）',
          输出长度: truncate === 0 ? '128 hex 字符' : `${truncate} hex 字符`,
          本地耗时: `${cost} ms`,
        },
      }
    },
  },

  {
    id: 'hmac-signature',
    name: 'HMAC 签名',
    category: 'crypto',
    description: 'HMAC 消息认证码，支持多种摘要与密钥格式',
    keywords: ['hmac', '签名', 'mac', '认证', 'secret'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/hmac-signature` },
    fields: [
      { key: 'input', label: '待签名内容', kind: 'textarea', rows: 5, default: 'userId=1001&ts=1794899400&nonce=abc123', required: true },
      { key: 'secret', label: '密钥', kind: 'text', default: 'cloud-tools-secret', required: true },
      {
        key: 'secretFormat',
        label: '密钥格式',
        kind: 'radio',
        default: 'utf8',
        colSpan: 12,
        options: [
          { label: 'UTF-8 文本', value: 'utf8' },
          { label: 'Hex', value: 'hex' },
          { label: 'Base64', value: 'base64' },
        ],
      },
      {
        key: 'algorithm',
        label: '摘要算法',
        kind: 'radio',
        default: 'SHA-256',
        colSpan: 12,
        options: [
          { label: 'SHA-1', value: 'SHA-1' },
          { label: 'SHA-256', value: 'SHA-256' },
          { label: 'SHA-384', value: 'SHA-384' },
          { label: 'SHA-512', value: 'SHA-512' },
        ],
      },
    ],
    results: [
      { key: 'hex', label: '签名（Hex）', kind: 'text' },
      { key: 'base64', label: '签名（Base64）', kind: 'text' },
      { key: 'usage', label: '常见用法', kind: 'kv' },
    ],
    samples: [{ label: 'API 签名', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '待签名内容')
      const secret = requireString(values, 'secret', '密钥')
      const secretFormat = asString(values['secretFormat'], 'utf8')
      const algorithm = asString(values['algorithm'], 'SHA-256')
      const keyBytes =
        secretFormat === 'hex' ? hexToBytes(secret) : secretFormat === 'base64' ? base64ToBytes(secret) : textEncoder.encode(secret)

      const signature = await hmacBytes(algorithm as DigestAlgorithm, keyBytes, textEncoder.encode(input))
      const hex = bytesToHex(signature)
      return {
        hex,
        base64: bytesToBase64(signature),
        usage: {
          算法: `HMAC-${algorithm}`,
          密钥字节: String(keyBytes.length),
          签名字节: String(signature.length),
          Authorization头: `Authorization: HMAC-SHA256 Signature=${hex}`,
          查询参数: `&signature=${hex}`,
          校验方式: '服务端使用相同密钥重算并做定长比较',
        },
      }
    },
  },

  {
    id: 'bcrypt-hash',
    name: 'bcrypt 哈希',
    category: 'crypto',
    description: 'bcrypt 口令哈希演示与校验（本地计算，勿用于生产口令存储演示以外的用途）',
    keywords: ['bcrypt', '口令', '密码', '哈希', '校验', 'cost'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/bcrypt-hash` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'hash',
        colSpan: 8,
        options: [
          { label: '生成哈希', value: 'hash' },
          { label: '校验哈希', value: 'verify' },
        ],
      },
      { key: 'rounds', label: 'Cost（4-15）', kind: 'slider', default: 10, min: 4, max: 15, colSpan: 8, showWhen: (values) => asString(values['mode']) === 'hash' },
      { key: 'count', label: '生成数量', kind: 'int', default: 1, min: 1, max: 5, colSpan: 8, showWhen: (values) => asString(values['mode']) === 'hash' },
      { key: 'password', label: '口令', kind: 'text', default: 'P@ssw0rd-2026', required: true },
      { key: 'hash', label: '待校验哈希', kind: 'text', default: '', showWhen: (values) => asString(values['mode']) === 'verify', placeholder: '$2a$10$...' },
    ],
    results: [
      { key: 'list', label: 'bcrypt 哈希', kind: 'list' },
      { key: 'matched', label: '校验结果', kind: 'badge' },
      { key: 'info', label: '说明', kind: 'kv' },
    ],
    docs: 'bcrypt 单向不可逆，Cost 每加 1 耗时翻倍；生产环境建议 Cost ≥ 12，并在服务端计算。',
    samples: [{ label: '生成哈希', values: { mode: 'hash', rounds: 10 } }],
    async run(values) {
      const bcrypt = await import('bcryptjs')
      const password = requireString(values, 'password', '口令')
      const started = performance.now()

      if (asString(values['mode']) === 'verify') {
        const hash = requireString(values, 'hash', '待校验哈希').trim()
        let matched = false
        try {
          matched = bcrypt.compareSync(password, hash)
        } catch (error) {
          throw new ToolError(`哈希格式非法：${(error as Error).message}`)
        }
        const cost = bcrypt.getRounds(hash)
        return {
          list: [],
          matched: matched ? ['匹配成功'] : ['匹配失败'],
          info: {
            校验口令: password,
            哈希: hash,
            Cost: String(cost),
            算法版本: hash.slice(0, 4),
            本地耗时: `${round(performance.now() - started, 2)} ms`,
          },
        }
      }

      const rounds = clamp(asInt(values['rounds'], 10), 4, 15)
      const count = clamp(asInt(values['count'], 1), 1, 5)
      const list: string[] = []
      for (let i = 0; i < count; i++) list.push(bcrypt.hashSync(password, rounds))
      const cost = round(performance.now() - started, 2)
      return {
        list,
        matched: [],
        info: {
          算法: 'bcrypt（$2b$）',
          Cost: String(rounds),
          单次耗时: `${round(cost / count, 2)} ms`,
          总耗时: `${cost} ms`,
          哈希长度: `${list[0]?.length ?? 0} 字符`,
          特性: '内置随机盐，同一口令每次结果不同',
        },
      }
    },
  },
]

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function describeChar(char: string): string {
  const code = char.codePointAt(0) ?? 0
  if (code < 32) return '控制字符'
  if (code === 32) return '半角空格'
  if (code < 128) return 'ASCII'
  if (code <= 0xff) return 'Latin-1 扩展'
  if (/[\u4e00-\u9fff]/.test(char)) return '中日韩汉字'
  if (/[\u3000-\u303f]/.test(char)) return '中文标点'
  if (/[\uff00-\uffef]/.test(char)) return '全角字符'
  if (code >= 0x1f300) return 'Emoji / 符号'
  return '非 ASCII 字符'
}

function describeCodePoints(text: string): string {
  const codes = [...text].map((char) => char.codePointAt(0) ?? 0)
  if (codes.length === 0) return '-'
  const min = Math.min(...codes)
  const max = Math.max(...codes)
  return `U+${min.toString(16).toUpperCase()} ~ U+${max.toString(16).toUpperCase()}`
}
