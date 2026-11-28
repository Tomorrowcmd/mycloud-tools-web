import {
  Coin,
  Connection,
  Cpu,
  Files,
  Grid,
  Histogram,
  Key,
  Link,
  MagicStick,
  Notebook,
  Odometer,
  Setting,
  Share,
  Sort,
  Tickets,
  Timer,
} from '@element-plus/icons-vue'
import type { Component } from 'vue'

/**
 * 分类图标名 → Element Plus 图标组件的映射表。
 * CategoryMeta.icon 里写的字符串必须在这里能查到，否则侧边栏与首页图标会空白。
 */
export const iconMap: Record<string, Component> = {
  Histogram,
  MagicStick,
  Cpu,
  Files,
  Timer,
  Key,
  Share,
  Coin,
  Odometer,
  Notebook,
  Tickets,
  Sort,
  Link,
  Grid,
  Setting,
  Connection,
}
