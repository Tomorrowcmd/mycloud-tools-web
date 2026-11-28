import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import advancedFormat from 'dayjs/plugin/advancedFormat'
import isoWeek from 'dayjs/plugin/isoWeek'
import dayOfYear from 'dayjs/plugin/dayOfYear'
import isLeapYear from 'dayjs/plugin/isLeapYear'
import weekday from 'dayjs/plugin/weekday'
import weekOfYear from 'dayjs/plugin/weekOfYear'
import { ToolError } from '@/lib/common'

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(customParseFormat)
dayjs.extend(advancedFormat)
dayjs.extend(isoWeek)
dayjs.extend(dayOfYear)
dayjs.extend(isLeapYear)
dayjs.extend(weekday)
dayjs.extend(weekOfYear)

export { dayjs }

export const WEEKDAY_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

/** 常用日期格式预设 */
export const FORMAT_PRESETS: { label: string; value: string; example: string }[] = [
  { label: 'YYYY-MM-DD HH:mm:ss', value: 'YYYY-MM-DD HH:mm:ss', example: '2026-11-15 09:30:00' },
  { label: 'YYYY/MM/DD HH:mm:ss', value: 'YYYY/MM/DD HH:mm:ss', example: '2026/11/15 09:30:00' },
  { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD', example: '2026-11-15' },
  { label: 'YYYY年MM月DD日', value: 'YYYY年MM月DD日', example: '2026年11月15日' },
  { label: 'HH:mm:ss', value: 'HH:mm:ss', example: '09:30:00' },
  { label: 'ISO 8601', value: 'YYYY-MM-DDTHH:mm:ssZ', example: '2026-11-15T09:30:00+08:00' },
  { label: 'RFC 2822', value: 'ddd, DD MMM YYYY HH:mm:ss ZZ', example: 'Sun, 15 Nov 2026 09:30:00 +0800' },
  { label: 'Unix 秒', value: 'X', example: '1794899400' },
  { label: 'Unix 毫秒', value: 'x', example: '1794899400000' },
  { label: '紧凑 yyyyMMddHHmmss', value: 'YYYYMMDDHHmmss', example: '20261115093000' },
  { label: '第几天 / 周数', value: 'YYYY-DDD wo', example: '2026-319 46th' },
]

/** 常用时区 */
export const COMMON_ZONES: { label: string; value: string }[] = [
  { label: '（UTC+08:00）北京 / 上海', value: 'Asia/Shanghai' },
  { label: '（UTC+08:00）台北', value: 'Asia/Taipei' },
  { label: '（UTC+08:00）香港', value: 'Asia/Hong_Kong' },
  { label: '（UTC+09:00）东京', value: 'Asia/Tokyo' },
  { label: '（UTC+09:00）首尔', value: 'Asia/Seoul' },
  { label: '（UTC+07:00）曼谷 / 河内', value: 'Asia/Bangkok' },
  { label: '（UTC+08:00）新加坡', value: 'Asia/Singapore' },
  { label: '（UTC+05:30）新德里', value: 'Asia/Kolkata' },
  { label: '（UTC+04:00）迪拜', value: 'Asia/Dubai' },
  { label: '（UTC+00:00）UTC', value: 'UTC' },
  { label: '（UTC+00:00）伦敦', value: 'Europe/London' },
  { label: '（UTC+01:00）巴黎 / 柏林', value: 'Europe/Paris' },
  { label: '（UTC+02:00）雅典 / 赫尔辛基', value: 'Europe/Athens' },
  { label: '（UTC+03:00）莫斯科', value: 'Europe/Moscow' },
  { label: '（UTC+03:00）伊斯坦布尔', value: 'Europe/Istanbul' },
  { label: '（UTC-05:00）纽约', value: 'America/New_York' },
  { label: '（UTC-06:00）芝加哥', value: 'America/Chicago' },
  { label: '（UTC-07:00）丹佛', value: 'America/Denver' },
  { label: '（UTC-08:00）洛杉矶', value: 'America/Los_Angeles' },
  { label: '（UTC-03:00）圣保罗', value: 'America/Sao_Paulo' },
  { label: '（UTC+10:00）悉尼', value: 'Australia/Sydney' },
  { label: '（UTC+12:00）奥克兰', value: 'Pacific/Auckland' },
  { label: '（UTC-10:00）檀香山', value: 'Pacific/Honolulu' },
  { label: '（UTC-08:00）安克雷奇', value: 'America/Anchorage' },
  { label: '（UTC+01:00）开罗（非洲）', value: 'Africa/Cairo' },
  { label: '（UTC+03:00）内罗毕', value: 'Africa/Nairobi' },
  { label: '（UTC-05:00）多伦多', value: 'America/Toronto' },
  { label: '（UTC-06:00）墨西哥城', value: 'America/Mexico_City' },
]

/** 法定节假日（含调休放假日期），仅内置 2024—2027，其余年份由后端接口提供 */
export const CN_HOLIDAYS: Record<string, { date: string; name: string; statutory: boolean }[]> = {
  '2024': [
    { date: '2024-01-01', name: '元旦', statutory: true },
    { date: '2024-02-10', name: '春节', statutory: true },
    { date: '2024-02-11', name: '春节', statutory: false },
    { date: '2024-02-12', name: '春节', statutory: false },
    { date: '2024-02-13', name: '春节', statutory: false },
    { date: '2024-02-14', name: '春节', statutory: false },
    { date: '2024-02-15', name: '春节', statutory: false },
    { date: '2024-02-16', name: '春节', statutory: false },
    { date: '2024-02-17', name: '春节', statutory: false },
    { date: '2024-04-04', name: '清明节', statutory: true },
    { date: '2024-04-05', name: '清明节', statutory: false },
    { date: '2024-04-06', name: '清明节', statutory: false },
    { date: '2024-05-01', name: '劳动节', statutory: true },
    { date: '2024-05-02', name: '劳动节', statutory: false },
    { date: '2024-05-03', name: '劳动节', statutory: false },
    { date: '2024-05-04', name: '劳动节', statutory: false },
    { date: '2024-05-05', name: '劳动节', statutory: false },
    { date: '2024-06-10', name: '端午节', statutory: true },
    { date: '2024-09-15', name: '中秋节', statutory: false },
    { date: '2024-09-16', name: '中秋节', statutory: false },
    { date: '2024-09-17', name: '中秋节', statutory: true },
    { date: '2024-10-01', name: '国庆节', statutory: true },
    { date: '2024-10-02', name: '国庆节', statutory: false },
    { date: '2024-10-03', name: '国庆节', statutory: false },
    { date: '2024-10-04', name: '国庆节', statutory: false },
    { date: '2024-10-05', name: '国庆节', statutory: false },
    { date: '2024-10-06', name: '国庆节', statutory: false },
    { date: '2024-10-07', name: '国庆节', statutory: false },
  ],
  '2025': [
    { date: '2025-01-01', name: '元旦', statutory: true },
    { date: '2025-01-28', name: '春节（除夕）', statutory: false },
    { date: '2025-01-29', name: '春节', statutory: true },
    { date: '2025-01-30', name: '春节', statutory: false },
    { date: '2025-01-31', name: '春节', statutory: false },
    { date: '2025-02-01', name: '春节', statutory: false },
    { date: '2025-02-02', name: '春节', statutory: false },
    { date: '2025-02-03', name: '春节', statutory: false },
    { date: '2025-02-04', name: '春节', statutory: false },
    { date: '2025-04-04', name: '清明节', statutory: true },
    { date: '2025-04-05', name: '清明节', statutory: false },
    { date: '2025-04-06', name: '清明节', statutory: false },
    { date: '2025-05-01', name: '劳动节', statutory: true },
    { date: '2025-05-02', name: '劳动节', statutory: false },
    { date: '2025-05-03', name: '劳动节', statutory: false },
    { date: '2025-05-04', name: '劳动节', statutory: false },
    { date: '2025-05-05', name: '劳动节', statutory: false },
    { date: '2025-05-31', name: '端午节', statutory: true },
    { date: '2025-06-01', name: '端午节', statutory: false },
    { date: '2025-06-02', name: '端午节', statutory: false },
    { date: '2025-10-01', name: '国庆节', statutory: true },
    { date: '2025-10-02', name: '国庆节', statutory: false },
    { date: '2025-10-03', name: '国庆节', statutory: false },
    { date: '2025-10-04', name: '国庆节', statutory: false },
    { date: '2025-10-05', name: '国庆节', statutory: false },
    { date: '2025-10-06', name: '中秋节', statutory: true },
    { date: '2025-10-07', name: '国庆节', statutory: false },
    { date: '2025-10-08', name: '国庆节', statutory: false },
  ],
  '2026': [
    { date: '2026-01-01', name: '元旦', statutory: true },
    { date: '2026-01-02', name: '元旦', statutory: false },
    { date: '2026-01-03', name: '元旦', statutory: false },
    { date: '2026-02-16', name: '春节（除夕）', statutory: false },
    { date: '2026-02-17', name: '春节', statutory: true },
    { date: '2026-02-18', name: '春节', statutory: false },
    { date: '2026-02-19', name: '春节', statutory: false },
    { date: '2026-02-20', name: '春节', statutory: false },
    { date: '2026-04-05', name: '清明节', statutory: true },
    { date: '2026-04-06', name: '清明节', statutory: false },
    { date: '2026-05-01', name: '劳动节', statutory: true },
    { date: '2026-06-19', name: '端午节', statutory: true },
    { date: '2026-09-25', name: '中秋节', statutory: true },
    { date: '2026-10-01', name: '国庆节', statutory: true },
  ],
  '2027': [
    { date: '2027-01-01', name: '元旦', statutory: true },
    { date: '2027-02-05', name: '春节（除夕）', statutory: false },
    { date: '2027-02-06', name: '春节', statutory: true },
    { date: '2027-04-05', name: '清明节', statutory: true },
    { date: '2027-05-01', name: '劳动节', statutory: true },
    { date: '2027-06-09', name: '端午节', statutory: true },
    { date: '2027-09-15', name: '中秋节', statutory: true },
    { date: '2027-10-01', name: '国庆节', statutory: true },
  ],
}

/** 调休上班日（周末需上班） */
export const CN_WORKDAY_SWAP: Record<string, string[]> = {
  '2024': ['2024-02-04', '2024-02-18', '2024-04-07', '2024-04-28', '2024-05-11', '2024-09-14', '2024-09-29', '2024-10-12'],
  '2025': ['2025-01-26', '2025-02-08', '2025-04-27', '2025-09-28', '2025-10-11'],
  '2026': [],
  '2027': [],
}

/** 星座区间：从该月该日起 */
export const ZODIAC: { name: string; month: number; day: number; element: string; range: string }[] = [
  { name: '摩羯座', month: 12, day: 22, element: '土象', range: '12-22 ~ 01-19' },
  { name: '水瓶座', month: 1, day: 20, element: '风象', range: '01-20 ~ 02-18' },
  { name: '双鱼座', month: 2, day: 19, element: '水象', range: '02-19 ~ 03-20' },
  { name: '白羊座', month: 3, day: 21, element: '火象', range: '03-21 ~ 04-19' },
  { name: '金牛座', month: 4, day: 20, element: '土象', range: '04-20 ~ 05-20' },
  { name: '双子座', month: 5, day: 21, element: '风象', range: '05-21 ~ 06-21' },
  { name: '巨蟹座', month: 6, day: 22, element: '水象', range: '06-22 ~ 07-22' },
  { name: '狮子座', month: 7, day: 23, element: '火象', range: '07-23 ~ 08-22' },
  { name: '处女座', month: 8, day: 23, element: '土象', range: '08-23 ~ 09-22' },
  { name: '天秤座', month: 9, day: 23, element: '风象', range: '09-23 ~ 10-23' },
  { name: '天蝎座', month: 10, day: 24, element: '水象', range: '10-24 ~ 11-22' },
  { name: '射手座', month: 11, day: 23, element: '火象', range: '11-23 ~ 12-21' },
]

export const CHINESE_ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']

/** 解析用户输入的日期，支持时间戳（秒/毫秒）、ISO、常见格式 */
export function parseFlexible(input: string | number, fallbackFormat?: string): dayjs.Dayjs {
  if (typeof input === 'number') return dayjs(input)
  const text = String(input).trim()
  if (text === '') throw new ToolError('日期不能为空')
  if (/^-?\d+$/.test(text)) {
    const value = Number(text)
    return dayjs(text.length > 11 || Math.abs(value) > 1e11 ? value : value * 1000)
  }
  const formats = fallbackFormat
    ? [fallbackFormat]
    : [
        'YYYY-MM-DD HH:mm:ss',
        'YYYY-MM-DDTHH:mm:ss',
        'YYYY-MM-DDTHH:mm:ss.SSSZ',
        'YYYY-MM-DDTHH:mm:ssZ',
        'YYYY/MM/DD HH:mm:ss',
        'YYYY/MM/DD',
        'YYYY-MM-DD',
        'YYYY.MM.DD',
        'YYYY年MM月DD日',
        'DD/MM/YYYY',
        'MM-DD-YYYY',
        'YYYYMMDD',
      ]
  for (const format of formats) {
    const parsed = dayjs(text, format, true)
    if (parsed.isValid()) return parsed
  }
  const loose = dayjs(text)
  if (loose.isValid()) return loose
  throw new ToolError(`无法识别的日期格式：${text}`)
}

export function zoneOffsetLabel(zone: string, at: dayjs.Dayjs): string {
  const offsetMinutes = at.tz(zone).utcOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  const hours = String(Math.floor(abs / 60)).padStart(2, '0')
  const minutes = String(abs % 60).padStart(2, '0')
  return `UTC${sign}${hours}:${minutes}`
}

/** 是否为中国法定节假日（内置年份）；未知年份返回 false */
export function isCnHoliday(date: dayjs.Dayjs): boolean {
  const key = date.format('YYYY-MM-DD')
  return (CN_HOLIDAYS[date.format('YYYY')] ?? []).some((item) => item.date === key)
}

/** 是否为调休上班日 */
export function isCnSwapWorkday(date: dayjs.Dayjs): boolean {
  const key = date.format('YYYY-MM-DD')
  return (CN_WORKDAY_SWAP[date.format('YYYY')] ?? []).includes(key)
}

/** 是否为工作日：排除周末与法定节假日，计入调休上班日 */
export function isWorkday(date: dayjs.Dayjs, excludeHoliday: boolean): boolean {
  if (isCnSwapWorkday(date)) return true
  const weekend = date.day() === 0 || date.day() === 6
  if (weekend) return false
  return excludeHoliday ? !isCnHoliday(date) : true
}

export function pad(value: number, size = 2): string {
  return String(Math.abs(Math.trunc(value))).padStart(size, '0')
}

export function describeDuration(ms: number): string {
  const abs = Math.abs(ms)
  const days = Math.floor(abs / 86_400_000)
  const hours = Math.floor((abs % 86_400_000) / 3_600_000)
  const minutes = Math.floor((abs % 3_600_000) / 60_000)
  const seconds = Math.floor((abs % 60_000) / 1000)
  const parts: string[] = []
  if (days > 0) parts.push(`${days} 天`)
  if (hours > 0 || parts.length > 0) parts.push(`${pad(hours)} 小时`)
  if (minutes > 0 || parts.length > 0) parts.push(`${pad(minutes)} 分`)
  parts.push(`${pad(seconds)} 秒`)
  return parts.join(' ')
}
