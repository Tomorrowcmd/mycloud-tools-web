import dayjs from 'dayjs'
import type { ToolDefinition } from '@/core/types'
import { asBool, asInt, asString, requireString, ToolError } from '@/lib/common'
import { digestBytes, hmacBytes, requireSubtle, type DigestAlgorithm } from '@/lib/webcrypto'

const CATEGORY = '/codec'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder('utf-8', { fatal: false })

/** jwt.io 官方示例 Token，仅用于演示解析效果 */
const JWT_SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.trim().replace(/[\r\n\s]/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    throw new ToolError('Base64 内容非法，无法解码')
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

function wrapText(text: string, width: number): string {
  if (width <= 0) return text
  const lines: string[] = []
  for (let i = 0; i < text.length; i += width) lines.push(text.slice(i, i + width))
  return lines.join('\n')
}

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(text: string, numericNonAscii: boolean): string {
  let output = text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char)
  if (numericNonAscii) {
    output = output.replace(/[^\x20-\x7E]/g, (char) => `&#${char.codePointAt(0)};`)
  }
  return output
}

function unescapeHtml(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

async function subtleDigest(algorithm: DigestAlgorithm, text: string): Promise<Uint8Array> {
  return digestBytes(algorithm, textEncoder.encode(text))
}

function pemToDer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/[\r\n\s]/g, '')
  if (body === '') throw new ToolError('密钥内容为空，请粘贴完整的 PEM')
  return base64ToBytes(body).buffer as ArrayBuffer
}

function derToPem(der: ArrayBuffer, label: string): string {
  const body = wrapText(bytesToBase64(new Uint8Array(der)), 64)
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----`
}

function uuidV7(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const ms = Date.now()
  const view = new DataView(bytes.buffer)
  view.setUint32(0, Math.floor(ms / 2 ** 16))
  view.setUint16(4, ms % 2 ** 16)
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = bytesToHex(bytes)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function styleUuid(uuid: string, style: string): string {
  const plain = uuid.replace(/-/g, '')
  if (style === 'upper') return uuid.toUpperCase()
  if (style === 'plain') return plain
  if (style === 'braces') return `{${uuid}}`
  if (style === 'urn') return `urn:uuid:${uuid}`
  return uuid
}

export const codecEncodingTools: ToolDefinition[] = [
  {
    id: 'base64-encode',
    name: 'Base64 编码',
    category: 'codec',
    description: '文本转 Base64，支持 URL 安全字符集与分行输出',
    keywords: ['base64', '编码', 'encode', 'url safe'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/base64-encode` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 6, default: '云工具集 CloudTools', required: true },
      { key: 'urlSafe', label: 'URL 安全（-_ 替换 +/）', kind: 'switch', default: false, colSpan: 8 },
      { key: 'noPadding', label: '去掉 = 填充', kind: 'switch', default: false, colSpan: 8 },
      { key: 'lineWidth', label: '每行字符数（0 不换行）', kind: 'int', default: 0, min: 0, max: 128, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: 'Base64', kind: 'code' },
      { key: 'length', label: '长度', kind: 'text' },
    ],
    samples: [{ label: '中文', values: { input: '云工具集 CloudTools' } }],
    run(values) {
      const input = requireString(values, 'input', '原始文本')
      let output = bytesToBase64(textEncoder.encode(input))
      if (asBool(values['urlSafe'])) output = output.replace(/\+/g, '-').replace(/\//g, '_')
      if (asBool(values['noPadding'])) output = output.replace(/=+$/, '')
      output = wrapText(output, asInt(values['lineWidth'], 0))
      return { output, length: `${input.length} 字符 → ${output.replace(/\n/g, '').length} 字符` }
    },
  },

  {
    id: 'base64-decode',
    name: 'Base64 解码',
    category: 'codec',
    description: 'Base64 转文本，同时给出十六进制与字节数',
    keywords: ['base64', '解码', 'decode'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/base64-decode` },
    fields: [
      { key: 'input', label: 'Base64', kind: 'textarea', rows: 6, default: '5LqR5bel5YW36ZuGIENTbG91ZFRvb2xz', required: true },
      { key: 'asHex', label: '同时输出十六进制', kind: 'switch', default: true },
    ],
    results: [
      { key: 'output', label: '解码文本', kind: 'textarea' },
      { key: 'hex', label: '十六进制', kind: 'code' },
      { key: 'info', label: '信息', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', 'Base64')
      const bytes = base64ToBytes(input)
      const output = textDecoder.decode(bytes)
      const lossy = textEncoder.encode(output).length !== bytes.length
      return {
        output,
        hex: asBool(values['asHex'], true) ? bytesToHex(bytes) : '',
        info: `${bytes.length} 字节${lossy ? '（包含非法 UTF-8 序列，已用替换字符显示）' : ''}`,
      }
    },
  },

  {
    id: 'url-encode',
    name: 'URL 编码',
    category: 'codec',
    description: 'URL Encode，区分组件编码与整段 URL 编码',
    keywords: ['url', 'encode', '编码', 'percent'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/url-encode` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 5, default: 'https://example.com/search?q=云工具集&lang=zh CN', required: true },
      {
        key: 'mode',
        label: '编码方式',
        kind: 'radio',
        default: 'component',
        options: [
          { label: '组件（encodeURIComponent）', value: 'component' },
          { label: '整段 URL（encodeURI）', value: 'uri' },
          { label: '表单（空格转 +）', value: 'form' },
        ],
      },
    ],
    results: [
      { key: 'output', label: '编码结果', kind: 'code' },
      { key: 'length', label: '长度变化', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', '原始文本')
      const mode = asString(values['mode'], 'component')
      const output =
        mode === 'uri'
          ? encodeURI(input)
          : mode === 'form'
            ? encodeURIComponent(input).replace(/%20/g, '+')
            : encodeURIComponent(input)
      return { output, length: `${input.length} → ${output.length} 字符` }
    },
  },

  {
    id: 'url-decode',
    name: 'URL 解码',
    category: 'codec',
    description: 'URL Decode，支持 + 号还原为空格',
    keywords: ['url', 'decode', '解码', 'percent'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/url-decode` },
    fields: [
      { key: 'input', label: '编码文本', kind: 'textarea', rows: 5, default: 'https%3A%2F%2Fexample.com%2Fsearch%3Fq%3D%E4%BA%91%E5%B7%A5%E5%85%B7%E9%9B%86', required: true },
      {
        key: 'mode',
        label: '解码方式',
        kind: 'radio',
        default: 'component',
        options: [
          { label: '组件（decodeURIComponent）', value: 'component' },
          { label: '整段 URL（decodeURI）', value: 'uri' },
        ],
      },
      { key: 'plusToSpace', label: '+ 还原为空格', kind: 'switch', default: false },
    ],
    results: [{ key: 'output', label: '解码结果', kind: 'textarea' }],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      let input = requireString(values, 'input', '编码文本')
      if (asBool(values['plusToSpace'])) input = input.replace(/\+/g, ' ')
      try {
        return { output: asString(values['mode'], 'component') === 'uri' ? decodeURI(input) : decodeURIComponent(input) }
      } catch (error) {
        throw new ToolError(`解码失败：${(error as Error).message}`)
      }
    },
  },

  {
    id: 'html-encode',
    name: 'HTML 实体转换',
    category: 'codec',
    description: 'HTML 特殊字符与实体双向转换，可处理非 ASCII 字符',
    keywords: ['html', '实体', 'entity', '转义', 'escape'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/html-encode` },
    fields: [
      {
        key: 'mode',
        label: '转换方向',
        kind: 'radio',
        default: 'encode',
        options: [
          { label: '转义（文本 → 实体）', value: 'encode' },
          { label: '还原（实体 → 文本）', value: 'decode' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 6, default: '<div class="tip">云工具集 & Tools</div>', required: true },
      { key: 'numericNonAscii', label: '非 ASCII 转数字实体', kind: 'switch', default: false, showWhen: (values) => asString(values['mode']) === 'encode' },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'code' },
      { key: 'preview', label: '渲染预览', kind: 'html' },
    ],
    samples: [
      { label: '转义', values: { mode: 'encode', input: '<div class="tip">云工具集 & Tools</div>' } },
      { label: '还原', values: { mode: 'decode', input: '&lt;b&gt;bold&lt;/b&gt;' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const encode = asString(values['mode'], 'encode') === 'encode'
      const output = encode ? escapeHtml(input, asBool(values['numericNonAscii'])) : unescapeHtml(input)
      return { output, preview: encode ? escapeHtml(input, false) : escapeHtml(output, false) }
    },
  },

  {
    id: 'unicode-convert',
    name: 'Unicode 转换',
    category: 'codec',
    description: '文本与 \\uXXXX 编码互转，支持多种转义风格',
    keywords: ['unicode', '编码', '解码', '\\u', '转义'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/unicode-convert` },
    fields: [
      {
        key: 'mode',
        label: '转换方向',
        kind: 'radio',
        default: 'encode',
        options: [
          { label: '文本 → 编码', value: 'encode' },
          { label: '编码 → 文本', value: 'decode' },
        ],
      },
      {
        key: 'style',
        label: '转义风格',
        kind: 'radio',
        default: 'backslash',
        options: [
          { label: '\\u4e2d', value: 'backslash' },
          { label: '&#x4e2d;', value: 'htmlhex' },
          { label: '&#20013;', value: 'htmldec' },
          { label: '%u4e2d', value: 'percent' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 5, default: '云工具集', required: true },
      { key: 'asciiOnly', label: '仅转义非 ASCII 字符', kind: 'switch', default: true, showWhen: (values) => asString(values['mode']) === 'encode' },
    ],
    results: [{ key: 'output', label: '转换结果', kind: 'code' }],
    samples: [
      { label: '编码', values: { mode: 'encode', input: '云工具集' } },
      { label: '解码', values: { mode: 'decode', input: '\\u4e91\\u5de5\\u5177\\u96c6' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const style = asString(values['style'], 'backslash')
      const encode = asString(values['mode'], 'encode') === 'encode'

      if (encode) {
        const asciiOnly = asBool(values['asciiOnly'], true)
        let output = ''
        for (const char of input) {
          const code = char.codePointAt(0) ?? 0
          const skip = asciiOnly && code < 128 && char !== '\\'
          output += skip
            ? char
            : style === 'htmlhex'
              ? `&#x${code.toString(16)};`
              : style === 'htmldec'
                ? `&#${code};`
                : style === 'percent'
                  ? `%u${code.toString(16).padStart(4, '0').toUpperCase()}`
                  : `\\u${code.toString(16).padStart(4, '0')}`
        }
        return { output }
      }

      const output = input
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
        .replace(/%u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
      return { output }
    },
  },

  {
    id: 'jwt-decode',
    name: 'JWT 解析',
    category: 'codec',
    description: '解析 JWT 的 Header 与 Payload，标注过期状态（不校验签名）',
    keywords: ['jwt', 'token', '解析', 'decode', 'claim'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/jwt-decode` },
    fields: [
      { key: 'token', label: 'JWT Token', kind: 'textarea', rows: 5, default: JWT_SAMPLE, placeholder: '粘贴 eyJhbGci... 格式的 Token', required: true, mono: true },
    ],
    results: [
      { key: 'status', label: '状态', kind: 'badge' },
      { key: 'header', label: 'Header', kind: 'code' },
      { key: 'payload', label: 'Payload', kind: 'code' },
      { key: 'claims', label: '关键 Claim', kind: 'kv' },
      { key: 'signature', label: 'Signature', kind: 'code' },
    ],
    docs: '本工具仅在浏览器本地解析 Base64URL，不会验证签名，也不会上传 Token。',
    samples: [{ label: '示例 Token', values: { token: JWT_SAMPLE } }],
    run(values) {
      const token = requireString(values, 'token', 'JWT Token').trim()
      const parts = token.split('.')
      if (parts.length !== 3) throw new ToolError(`JWT 应为 3 段，当前为 ${parts.length} 段`)
      const [headerPart, payloadPart, signaturePart] = parts
      let header: unknown
      let payload: unknown
      try {
        header = JSON.parse(textDecoder.decode(base64ToBytes(headerPart ?? '')))
        payload = JSON.parse(textDecoder.decode(base64ToBytes(payloadPart ?? '')))
      } catch {
        throw new ToolError('Header 或 Payload 不是合法 JSON')
      }
      const record = (payload ?? {}) as Record<string, unknown>
      const claims: Record<string, string> = {}
      const timeFields: [string, string][] = [
        ['iat', '签发时间'],
        ['nbf', '生效时间'],
        ['exp', '过期时间'],
      ]
      for (const [key, label] of timeFields) {
        const raw = record[key]
        if (typeof raw === 'number') {
          claims[label] = `${dayjs(raw * 1000).format('YYYY-MM-DD HH:mm:ss')}（${raw}）`
        }
      }
      if (typeof record['iss'] === 'string') claims['签发者 iss'] = record['iss']
      if (typeof record['sub'] === 'string') claims['主题 sub'] = record['sub']
      if (typeof record['aud'] === 'string') claims['受众 aud'] = record['aud']
      if (typeof record['jti'] === 'string') claims['JWT ID'] = record['jti']
      const now = Date.now()
      const exp = typeof record['exp'] === 'number' ? record['exp'] * 1000 : null
      const status =
        exp === null
          ? ['已解析']
          : exp < now
            ? ['已过期', `过期 ${dayjs(now).diff(dayjs(exp), 'minute')} 分钟`]
            : ['有效', `剩余 ${dayjs(exp).diff(dayjs(now), 'minute')} 分钟`]
      return {
        status,
        header: JSON.stringify(header, null, 2),
        payload: JSON.stringify(payload, null, 2),
        claims,
        signature: signaturePart ?? '',
      }
    },
  },

  {
    id: 'md5-hash',
    name: 'MD5 计算',
    category: 'codec',
    description: '计算 MD5 摘要，支持 16 位截取与加盐',
    keywords: ['md5', '哈希', '摘要', 'hash', '16位'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/md5-hash` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 4, default: 'CloudTools', required: true },
      { key: 'salt', label: '盐值（可选）', kind: 'text', default: '', colSpan: 8 },
      {
        key: 'saltMode',
        label: '加盐位置',
        kind: 'radio',
        default: 'suffix',
        colSpan: 8,
        options: [
          { label: '前置', value: 'prefix' },
          { label: '后置', value: 'suffix' },
        ],
      },
      { key: 'upper', label: '大写输出', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'md5', label: 'MD5（32 位）', kind: 'text' },
      { key: 'md516', label: 'MD5（16 位）', kind: 'text' },
    ],
    docs: 'MD5 已不适合用于安全场景，仅建议做数据指纹与兼容旧系统。',
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '原始文本')
      const salt = asString(values['salt'])
      const salted = salt === '' ? input : asString(values['saltMode'], 'suffix') === 'prefix' ? `${salt}${input}` : `${input}${salt}`
      const CryptoJS = (await import('crypto-js')).default
      const digest = CryptoJS.MD5(salted).toString(CryptoJS.enc.Hex)
      const output = asBool(values['upper']) ? digest.toUpperCase() : digest
      return { md5: output, md516: output.slice(8, 24) }
    },
  },

  {
    id: 'sha-hash',
    name: 'SHA 哈希',
    category: 'codec',
    description: 'SHA-1 / SHA-256 / SHA-384 / SHA-512 摘要计算',
    keywords: ['sha', 'sha256', 'sha512', '哈希', '摘要'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/sha-hash` },
    fields: [
      { key: 'input', label: '原始文本', kind: 'textarea', rows: 4, default: 'CloudTools', required: true },
      { key: 'upper', label: '大写输出', kind: 'switch', default: false, colSpan: 12 },
      { key: 'asBase64', label: '同时输出 Base64', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'sha1', label: 'SHA-1', kind: 'text' },
      { key: 'sha256', label: 'SHA-256', kind: 'text' },
      { key: 'sha384', label: 'SHA-384', kind: 'text' },
      { key: 'sha512', label: 'SHA-512', kind: 'text' },
      { key: 'base64', label: 'Base64（SHA-256）', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '原始文本')
      const upper = asBool(values['upper'])
      const algorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const
      const digests = await Promise.all(algorithms.map((algorithm) => subtleDigest(algorithm, input)))
      const hex = (index: number): string => {
        const value = bytesToHex(digests[index] ?? new Uint8Array())
        return upper ? value.toUpperCase() : value
      }
      return {
        sha1: hex(0),
        sha256: hex(1),
        sha384: hex(2),
        sha512: hex(3),
        base64: asBool(values['asBase64'], true) ? bytesToBase64(digests[1] ?? new Uint8Array()) : '',
      }
    },
  },

  {
    id: 'hmac-sign',
    name: 'HMAC 签名',
    category: 'codec',
    description: '使用密钥计算 HMAC 签名，支持 SHA-1/256/384/512',
    keywords: ['hmac', '签名', 'mac', 'sha256', 'secret'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/hmac-sign` },
    fields: [
      { key: 'input', label: '待签名内容', kind: 'textarea', rows: 4, default: 'orderId=1001&amount=99', required: true },
      { key: 'secret', label: '密钥', kind: 'text', default: 'my-secret-key', required: true },
      {
        key: 'algorithm',
        label: '算法',
        kind: 'radio',
        default: 'SHA-256',
        options: [
          { label: 'SHA-1', value: 'SHA-1' },
          { label: 'SHA-256', value: 'SHA-256' },
          { label: 'SHA-384', value: 'SHA-384' },
          { label: 'SHA-512', value: 'SHA-512' },
        ],
      },
      { key: 'upper', label: '大写输出', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'hex', label: '签名（Hex）', kind: 'text' },
      { key: 'base64', label: '签名（Base64）', kind: 'text' },
      { key: 'header', label: 'Authorization 示例', kind: 'code' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '待签名内容')
      const secret = requireString(values, 'secret', '密钥')
      const algorithm = asString(values['algorithm'], 'SHA-256')
      const signature = await hmacBytes(
        algorithm as DigestAlgorithm,
        textEncoder.encode(secret),
        textEncoder.encode(input),
      )
      const hex = bytesToHex(signature, asBool(values['upper']))
      return {
        hex,
        base64: bytesToBase64(signature),
        header: `Authorization: HMAC ${algorithm}=${hex}`,
      }
    },
  },

  {
    id: 'aes-crypt',
    name: 'AES 加解密',
    category: 'codec',
    description: 'AES-128/192/256 对称加解密，支持 CBC / ECB 与 Hex / Base64 输出',
    keywords: ['aes', '加密', '解密', '对称', 'cbc', 'ecb'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/aes-crypt` },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'encrypt',
        options: [
          { label: '加密', value: 'encrypt' },
          { label: '解密', value: 'decrypt' },
        ],
      },
      { key: 'input', label: '内容', kind: 'textarea', rows: 5, default: '云工具集 AES 演示', required: true, tip: '加密时填明文，解密时填密文' },
      { key: 'key', label: '密钥', kind: 'text', default: '0123456789abcdef', required: true, tip: '16/24/32 个字符，对应 AES-128/192/256' },
      { key: 'iv', label: '初始向量 IV', kind: 'text', default: 'abcdef9876543210', colSpan: 12, showWhen: (values) => asString(values['cipherMode']) === 'CBC' },
      {
        key: 'cipherMode',
        label: '分组模式',
        kind: 'radio',
        default: 'CBC',
        colSpan: 12,
        options: [
          { label: 'CBC', value: 'CBC' },
          { label: 'ECB', value: 'ECB' },
        ],
      },
      {
        key: 'outputFormat',
        label: '密文格式',
        kind: 'radio',
        default: 'base64',
        options: [
          { label: 'Base64', value: 'base64' },
          { label: 'Hex', value: 'hex' },
        ],
      },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'info', label: '算法信息', kind: 'kv' },
    ],
    docs: 'ECB 模式不含 IV，相同明文块会产生相同密文块，生产环境建议使用 CBC/GCM。',
    samples: [{ label: '加密示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', '内容')
      const keyText = requireString(values, 'key', '密钥')
      if (![16, 24, 32].includes(keyText.length)) throw new ToolError(`密钥长度应为 16/24/32 个字符，当前 ${keyText.length}`)
      const cipherMode = asString(values['cipherMode'], 'CBC')
      const outputFormat = asString(values['outputFormat'], 'base64')
      const encrypt = asString(values['mode'], 'encrypt') === 'encrypt'
      const CryptoJS = (await import('crypto-js')).default

      const key = CryptoJS.enc.Utf8.parse(keyText)
      const iv = cipherMode === 'CBC' ? CryptoJS.enc.Utf8.parse(asString(values['iv'], 'abcdef9876543210')) : undefined
      const options = {
        iv,
        mode: cipherMode === 'CBC' ? CryptoJS.mode.CBC : CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7,
      }

      let output: string
      if (encrypt) {
        const encrypted = CryptoJS.AES.encrypt(CryptoJS.enc.Utf8.parse(input), key, options)
        output = outputFormat === 'hex' ? encrypted.ciphertext.toString(CryptoJS.enc.Hex) : encrypted.ciphertext.toString(CryptoJS.enc.Base64)
      } else {
        const ciphertext = outputFormat === 'hex' ? CryptoJS.enc.Hex.parse(input.trim()) : CryptoJS.enc.Base64.parse(input.trim().replace(/\s/g, ''))
        const params = CryptoJS.lib.CipherParams.create({ ciphertext })
        const decrypted = CryptoJS.AES.decrypt(params, key, options).toString(CryptoJS.enc.Utf8)
        if (!decrypted) throw new ToolError('解密失败，请检查密钥、IV、分组模式与密文格式')
        output = decrypted
      }

      return {
        output,
        info: {
          算法: `AES-${keyText.length * 8}`,
          分组模式: cipherMode,
          填充: 'PKCS7',
          密文格式: outputFormat === 'hex' ? 'Hex' : 'Base64',
          IV: iv ? CryptoJS.enc.Utf8.stringify(iv) : '（ECB 无 IV）',
        },
      }
    },
  },

  {
    id: 'rsa-tool',
    name: 'RSA 工具',
    category: 'codec',
    description: 'RSA 密钥对生成与加解密演示（基于 Web Crypto，RSA-OAEP + SHA-256）',
    keywords: ['rsa', '非对称', '公钥', '私钥', '加密', '解密'],
    kind: 'pair',
    api: { method: 'POST', path: `${CATEGORY}/rsa-tool` },
    fields: [
      {
        key: 'action',
        label: '操作',
        kind: 'radio',
        default: 'keygen',
        options: [
          { label: '生成密钥对', value: 'keygen' },
          { label: '公钥加密', value: 'encrypt' },
          { label: '私钥解密', value: 'decrypt' },
        ],
      },
      { key: 'modulusLength', label: '密钥长度', kind: 'int', default: 2048, min: 2048, max: 4096, step: 1024, colSpan: 12, showWhen: (values) => asString(values['action']) === 'keygen' },
      { key: 'content', label: '明文 / 密文', kind: 'textarea', rows: 4, default: '', colSpan: 12, showWhen: (values) => asString(values['action']) !== 'keygen' },
      { key: 'publicKey', label: '公钥（PEM）', kind: 'textarea', rows: 4, default: '', showWhen: (values) => asString(values['action']) === 'encrypt' },
      { key: 'privateKey', label: '私钥（PEM）', kind: 'textarea', rows: 4, default: '', showWhen: (values) => asString(values['action']) === 'decrypt' },
    ],
    results: [
      { key: 'generatedPublic', label: '公钥', kind: 'code' },
      { key: 'generatedPrivate', label: '私钥', kind: 'code' },
      { key: 'output', label: '运算结果', kind: 'code' },
      { key: 'info', label: '说明', kind: 'kv' },
    ],
    docs: '密钥在浏览器内生成与使用，不会上传。RSA-OAEP 单次可加密的明文长度上限为 密钥字节数 - 2×32 - 2。',
    samples: [{ label: '生成 2048 位密钥', values: { action: 'keygen' } }],
    async run(values) {
      requireSubtle('RSA 加解密')
      const action = asString(values['action'], 'keygen')
      if (action === 'keygen') {
        const modulusLength = clampModulus(asInt(values['modulusLength'], 2048))
        const pair = (await crypto.subtle.generateKey(
          { name: 'RSA-OAEP', modulusLength, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
          true,
          ['encrypt', 'decrypt'],
        )) as CryptoKeyPair
        const [spki, pkcs8] = await Promise.all([
          crypto.subtle.exportKey('spki', pair.publicKey),
          crypto.subtle.exportKey('pkcs8', pair.privateKey),
        ])
        return {
          generatedPublic: derToPem(spki, 'PUBLIC KEY'),
          generatedPrivate: derToPem(pkcs8, 'PRIVATE KEY'),
          output: '',
          info: { 算法: 'RSA-OAEP', 摘要: 'SHA-256', 长度: `${modulusLength} bit`, 明文上限: `${modulusLength / 8 - 66} 字节` },
        }
      }

      const content = requireString(values, 'content', '内容')
      if (action === 'encrypt') {
        const pem = requireString(values, 'publicKey', '公钥')
        const key = await crypto.subtle.importKey('spki', pemToDer(pem), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt'])
        const bytes = textEncoder.encode(content)
        if (bytes.length > 190) throw new ToolError(`明文 ${bytes.length} 字节超出 RSA-2048 OAEP 上限（190 字节），请改用 AES 或分段加密`)
        const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, bytes))
        return { generatedPublic: '', generatedPrivate: '', output: bytesToBase64(encrypted), info: { 算法: 'RSA-OAEP', 密文格式: 'Base64', 密文长度: `${encrypted.length} 字节` } }
      }

      const pem = requireString(values, 'privateKey', '私钥')
      const key = await crypto.subtle.importKey('pkcs8', pemToDer(pem), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt'])
      const decrypted = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, key, base64ToBytes(content)))
      return { generatedPublic: '', generatedPrivate: '', output: textDecoder.decode(decrypted), info: { 算法: 'RSA-OAEP', 输出: 'UTF-8 明文' } }
    },
  },

  {
    id: 'uuid-advanced',
    name: 'UUID 高级工具',
    category: 'codec',
    description: '生成 v4 / v7 / Nil UUID，或解析已有 UUID 的版本、变体与内嵌时间',
    keywords: ['uuid', 'guid', 'v4', 'v7', '解析'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/uuid-advanced` },
    fields: [
      {
        key: 'mode',
        label: '模式',
        kind: 'radio',
        default: 'generate',
        options: [
          { label: '生成', value: 'generate' },
          { label: '解析', value: 'parse' },
        ],
      },
      {
        key: 'version',
        label: '版本',
        kind: 'radio',
        default: 'v4',
        options: [
          { label: 'v4 随机', value: 'v4' },
          { label: 'v7 时间有序', value: 'v7' },
          { label: 'Nil 全零', value: 'nil' },
        ],
        showWhen: (values) => asString(values['mode']) === 'generate',
      },
      { key: 'count', label: '生成数量', kind: 'int', default: 1, min: 1, max: 500, showWhen: (values) => asString(values['mode']) === 'generate' },
      {
        key: 'style',
        label: '输出格式',
        kind: 'radio',
        default: 'standard',
        options: [
          { label: '标准', value: 'standard' },
          { label: '大写', value: 'upper' },
          { label: '无横线', value: 'plain' },
          { label: '花括号', value: 'braces' },
          { label: 'URN', value: 'urn' },
        ],
        showWhen: (values) => asString(values['mode']) === 'generate',
      },
      { key: 'uuid', label: '待解析 UUID', kind: 'text', default: '', mono: true, showWhen: (values) => asString(values['mode']) === 'parse' },
    ],
    results: [
      { key: 'list', label: 'UUID', kind: 'list' },
      { key: 'detail', label: '解析结果', kind: 'kv' },
    ],
    samples: [
      { label: 'v4 ×5', values: { mode: 'generate', version: 'v4', count: 5 } },
      { label: '解析', values: { mode: 'parse', uuid: '0190f1a2-4c3b-7d5e-8f90-123456789abc' } },
    ],
    run(values) {
      if (asString(values['mode']) === 'parse') {
        const raw = requireString(values, 'uuid', 'UUID').trim().replace(/^(urn:uuid:)/i, '').replace(/[{}]/g, '')
        if (!/^[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12}$/.test(raw)) {
          throw new ToolError('UUID 格式不合法')
        }
        const uuid = raw.length === 32 ? `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}` : raw
        const lower = uuid.toLowerCase()
        const versionChar = lower.charAt(14)
        const variantChar = lower.charAt(19)
        const detail: Record<string, string> = {
          标准格式: uuid,
          无横线: lower.replace(/-/g, ''),
          版本: `v${versionChar}`,
          变体: variantChar >= '8' && variantChar <= 'b' ? 'RFC 4122（10xx）' : `非标准（${variantChar}）`,
        }
        if (versionChar === '7' || versionChar === '1') {
          const hexTime = versionChar === '7' ? lower.replace(/-/g, '').slice(0, 12) : ''
          if (hexTime) {
            const ms = Number.parseInt(hexTime, 16)
            detail['内嵌时间'] = `${dayjs(ms).format('YYYY-MM-DD HH:mm:ss.SSS')}（Unix 毫秒 ${ms}）`
          } else {
            detail['内嵌时间'] = 'v1 使用 100ns 间隔与格里高利历纪元，此处不换算'
          }
        }
        if (lower === '00000000-0000-0000-0000-000000000000') detail['备注'] = 'Nil UUID，常用于占位'
        return { list: [], detail }
      }

      const version = asString(values['version'], 'v4')
      const style = asString(values['style'], 'standard')
      const count = Math.min(Math.max(asInt(values['count'], 1), 1), 500)
      const list: string[] = []
      for (let i = 0; i < count; i++) {
        const uuid =
          version === 'nil'
            ? '00000000-0000-0000-0000-000000000000'
            : version === 'v7'
              ? uuidV7()
              : crypto.randomUUID()
        list.push(styleUuid(uuid, style))
      }
      return { list, detail: { 版本: version.toUpperCase(), 数量: String(count), 格式: style } }
    },
  },
]

function clampModulus(value: number): number {
  if (value <= 2048) return 2048
  if (value <= 3072) return 3072
  return 4096
}
