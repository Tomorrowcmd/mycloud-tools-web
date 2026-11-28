import { clamp, securePick, secureRandomInt, shuffle, ToolError } from '@/lib/common'

export const CHAR_LOWER = 'abcdefghijklmnopqrstuvwxyz'
export const CHAR_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const CHAR_DIGIT = '0123456789'
export const CHAR_SYMBOL = '!@#$%^&*()-_=+[]{};:,.<>/?~'
/** 容易混淆的字符：0/O、1/l/I、竖线、引号等 */
export const CONFUSING = "0O1lI|`'\".,;:[]{}<>()"

export interface PasswordOptions {
  length: number
  useUpper: boolean
  useLower: boolean
  useDigit: boolean
  useSymbol: boolean
  excludeConfusing: boolean
  customChars?: string
}

export function buildPool(options: PasswordOptions): string[] {
  const strip = (chars: string): string =>
    options.excludeConfusing ? chars.split('').filter((c) => !CONFUSING.includes(c)).join('') : chars

  const groups: string[] = []
  if (options.customChars) groups.push(options.customChars)
  else {
    if (options.useUpper) groups.push(strip(CHAR_UPPER))
    if (options.useLower) groups.push(strip(CHAR_LOWER))
    if (options.useDigit) groups.push(strip(CHAR_DIGIT))
    if (options.useSymbol) groups.push(strip(CHAR_SYMBOL))
  }

  const pool = groups.join('').split('')
  if (pool.length === 0) throw new ToolError('请至少选择一种字符类型')
  return [...new Set(pool)]
}

export function generatePassword(options: PasswordOptions): string {
  const length = clamp(Math.trunc(options.length), 8, 128)
  const pool = buildPool(options)

  const required: string[] = []
  if (!options.customChars) {
    const strip = (chars: string): string =>
      options.excludeConfusing
        ? chars.split('').filter((c) => !CONFUSING.includes(c)).join('')
        : chars
    if (options.useUpper) required.push(strip(CHAR_UPPER))
    if (options.useLower) required.push(strip(CHAR_LOWER))
    if (options.useDigit) required.push(strip(CHAR_DIGIT))
    if (options.useSymbol) required.push(strip(CHAR_SYMBOL))
  }

  const chars: string[] = required.map((group) => securePick(group.split('')))
  while (chars.length < length) chars.push(securePick(pool))
  return shuffle(chars).slice(0, length).join('')
}

export interface StrengthInfo {
  score: number
  label: string
  entropy: number
  poolSize: number
  checks: Record<string, string>
}

export function passwordStrength(password: string): StrengthInfo {
  let poolSize = 0
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /\d/.test(password)
  const hasSymbol = /[^a-zA-Z0-9]/.test(password)
  if (hasLower) poolSize += 26
  if (hasUpper) poolSize += 26
  if (hasDigit) poolSize += 10
  if (hasSymbol) poolSize += 32

  const entropy = password.length > 0 && poolSize > 0 ? password.length * Math.log2(poolSize) : 0
  const score = Math.max(0, Math.min(100, Math.round(entropy)))
  const label =
    entropy >= 90 ? '极强' : entropy >= 70 ? '强' : entropy >= 50 ? '中等' : entropy >= 30 ? '较弱' : '弱'

  return {
    score,
    label,
    entropy: Math.round(entropy * 10) / 10,
    poolSize,
    checks: {
      长度: `${password.length} 位${password.length >= 12 ? '（达标）' : '（建议 ≥12）'}`,
      大写字母: hasUpper ? '包含' : '缺失',
      小写字母: hasLower ? '包含' : '缺失',
      数字: hasDigit ? '包含' : '缺失',
      特殊符号: hasSymbol ? '包含' : '缺失',
      重复字符: hasRepeat(password) ? '存在连续重复' : '无明显重复',
    },
  }
}

function hasRepeat(text: string): boolean {
  return /(.)\1{2,}/.test(text)
}

export const SURNAMES =
  '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤'
export const COMPOUND_SURNAMES = ['欧阳', '太史', '端木', '上官', '司马', '东方', '独孤', '南宫', '万俟', '闻人', '夏侯', '诸葛', '尉迟', '公羊', '赫连', '澹台', '皇甫', '宗政', '濮阳', '公冶']
export const MALE_CHARS =
  '伟刚勇毅俊峰强军平保东文辉力明国胜健世广志义兴良海山仁波宁贵福生龙元全国胜学祥才发武新利清飞彬富顺信子杰涛昌成康星光天达安岩中茂进林有坚和彪博诚先敬震振壮会思群豪心邦承乐绍功松善厚庆磊民友裕河哲江超浩亮政谦亨奇固之轮翰朗伯宏言若鸣朋斌梁栋维启克伦翔旭鹏泽晨辰士以建家致树炎德行时泰盛雄琛钧冠策腾楠榕风航弘'
export const FEMALE_CHARS =
  '秀娟英华慧巧美娜静淑惠珠翠雅芝玉萍红娥玲芬芳燕彩春菊兰凤洁梅琳素云莲真环雪荣爱妹霞香月莺媛艳瑞凡佳嘉琼勤珍贞莉桂娣叶璧璐娅琦晶妍茜秋珊莎锦黛青倩婷姣婉娴瑾颖露瑶怡婵雁蓓纨仪荷丹蓉眉君琴蕊薇菁梦岚苑婕馨瑗琰韵融园艺咏卿聪澜纯毓悦昭冰爽琬茗羽希宁欣飘育滢馥筠柔竹霭凝晓欢霄枫芸菲寒伊亚宜可姬舒影荔枝丽'

export function randomChineseName(gender: 'any' | 'male' | 'female', compound: boolean): string {
  const surname = compound
    ? securePick(COMPOUND_SURNAMES)
    : securePick(SURNAMES.split(''))
  const pool =
    gender === 'male'
      ? MALE_CHARS
      : gender === 'female'
        ? FEMALE_CHARS
        : MALE_CHARS + FEMALE_CHARS
  const givenLength = securePick([1, 2])
  let given = ''
  for (let i = 0; i < givenLength; i++) given += securePick(pool.split(''))
  return surname + given
}

export const COMMON_HANZI =
  '的一是了我不人在他有这上们来到时大地为子中你说生国年着就那和要她出也得里后自以会家可下而过天去能对小多然于心学么之都好看起发当没成只如事把还用第样道想作种开美总从无情己面最女但现前些所同日手又行意动方期它头经长儿回位分爱老因很给名法间斯知世什两次使身者被高已亲其进此话常与活正感'

export const PHONE_SEGMENTS: Record<string, string[]> = {
  移动: ['134', '135', '136', '137', '138', '139', '147', '150', '151', '152', '157', '158', '159', '172', '178', '182', '183', '184', '187', '188', '195', '197', '198'],
  联通: ['130', '131', '132', '145', '155', '156', '166', '171', '175', '176', '185', '186', '196'],
  电信: ['133', '149', '153', '173', '174', '177', '180', '181', '189', '191', '193', '199'],
}

export function randomPhone(carrier: 'any' | '移动' | '联通' | '电信'): string {
  const segments =
    carrier === 'any'
      ? [...PHONE_SEGMENTS['移动']!, ...PHONE_SEGMENTS['联通']!, ...PHONE_SEGMENTS['电信']!]
      : (PHONE_SEGMENTS[carrier] ?? [])
  const segment = securePick(segments)
  let tail = ''
  for (let i = 0; i < 8; i++) tail += String(securePick(CHAR_DIGIT.split('')))
  return segment + tail
}

export function maskPhone(phone: string): string {
  return phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
}

export interface Hsl {
  h: number
  s: number
  l: number
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100
  const ln = l / 100
  const k = (n: number): number => (n + h / 30) % 12
  const a = sn * Math.min(ln, 1 - ln)
  const f = (n: number): number => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to = (value: number): string => value.toString(16).padStart(2, '0')
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase()
}

export function randomColor(): { hex: string; rgb: string; hsl: string; hslValue: Hsl } {
  const h = Math.floor(secureRandomInt(360))
  const s = Math.floor(secureRandomInt(61)) + 40
  const l = Math.floor(secureRandomInt(41)) + 30
  const [r, g, b] = hslToRgb(h, s, l)
  return {
    hex: rgbToHex(r, g, b),
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${h}, ${s}%, ${l}%)`,
    hslValue: { h, s, l },
  }
}


export function randomIpv4(kind: 'public' | 'private' | 'any'): string {
  const octet = (): number => secureRandomInt(256)
  if (kind === 'private') {
    const template = securePick([
      (): string => `10.${octet()}.${octet()}.${octet()}`,
      (): string => `172.${16 + secureRandomInt(16)}.${octet()}.${octet()}`,
      (): string => `192.168.${octet()}.${octet()}`,
    ])
    return template()
  }
  let first = octet()
  while (first === 0 || first === 10 || first === 127 || first === 192 || first === 172 || first >= 224) {
    first = octet()
  }
  let second = octet()
  if (first === 169 && second === 254) second = octet()
  return `${first}.${second}.${octet()}.${octet()}`
}

export function randomIpv4InCidr(cidr: string): string {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(cidr.trim())
  if (!match) throw new ToolError('CIDR 格式不正确，例如 192.168.1.0/24')
  const prefix = Number(match[5])
  if (prefix < 0 || prefix > 32) throw new ToolError('CIDR 前缀长度必须在 0~32 之间')
  const base =
    ((Number(match[1]) << 24) | (Number(match[2]) << 16) | (Number(match[3]) << 8) | Number(match[4])) >>>
    0
  const hostBits = 32 - prefix
  const mask = hostBits === 32 ? 0 : (0xffffffff << hostBits) >>> 0
  const network = (base & mask) >>> 0
  const hostCount = 2 ** hostBits
  const offset = hostCount <= 2 ? 0 : 1 + secureRandomInt(hostCount - 2)
  const address = (network + offset) >>> 0
  return [(address >>> 24) & 255, (address >>> 16) & 255, (address >>> 8) & 255, address & 255].join('.')
}
