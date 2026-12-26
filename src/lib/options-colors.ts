import type { CSSProperties } from 'react'
import type { AutoGroupRule, ChromeGroupColor } from './types'

export const CHROME_GROUP_SWATCH: Record<
  ChromeGroupColor,
  { dot: string; badgeBg: string; labelZh: string; labelEn: string }
> = {
  blue: { dot: '#3b82f6', badgeBg: 'rgba(59, 130, 246, 0.14)', labelZh: '蓝色', labelEn: 'Blue' },
  purple: { dot: '#8b5cf6', badgeBg: 'rgba(139, 92, 246, 0.14)', labelZh: '紫色', labelEn: 'Purple' },
  cyan: { dot: '#06b6d4', badgeBg: 'rgba(6, 182, 212, 0.14)', labelZh: '青色', labelEn: 'Cyan' },
  green: { dot: '#10b981', badgeBg: 'rgba(16, 185, 129, 0.14)', labelZh: '绿色', labelEn: 'Green' },
  yellow: { dot: '#eab308', badgeBg: 'rgba(234, 179, 8, 0.16)', labelZh: '黄色', labelEn: 'Yellow' },
  orange: { dot: '#f97316', badgeBg: 'rgba(249, 115, 22, 0.14)', labelZh: '橙色', labelEn: 'Orange' },
  red: { dot: '#ef4444', badgeBg: 'rgba(239, 68, 68, 0.14)', labelZh: '红色', labelEn: 'Red' },
  pink: { dot: '#ec4899', badgeBg: 'rgba(236, 72, 153, 0.14)', labelZh: '粉色', labelEn: 'Pink' },
  grey: { dot: '#71717a', badgeBg: 'rgba(113, 113, 122, 0.15)', labelZh: '灰色', labelEn: 'Grey' },
}

export function ruleStyle(rule: AutoGroupRule) {
  return { '--rule-color': CHROME_GROUP_SWATCH[rule.color].dot } as CSSProperties
}
