import { getConditionValue, getDomain } from '../lib/grouping'
import type { RuleCondition, TabSnapshot, WindowSnapshot } from '../lib/types'

export type SleepField = 'domain' | 'url' | 'title' | 'regex'
export type Protection = { field: SleepField | 'keyword'; value: string }

export function protectionFromLine(line: string): Protection {
  const match = /^(domain|url|title|regex):\s*(.+)$/i.exec(line.trim())
  return match
    ? { field: match[1].toLowerCase() as SleepField, value: match[2] }
    : { field: 'keyword', value: line.trim() }
}

export function sameProtection(a: Protection, b: Protection) {
  return (
    a.field === b.field && (a.field === 'regex' ? a.value === b.value : a.value.toLowerCase() === b.value.toLowerCase())
  )
}

export function windowTabs(snapshot: WindowSnapshot | null, currentUrl = globalThis.location?.href): TabSnapshot[] {
  if (!snapshot) return []
  const current = currentUrl?.split(/[?#]/)[0]
  const seen = new Set<string>()
  return [...snapshot.ungroupedTabs, ...snapshot.groups.flatMap((group) => group.tabs)].filter((tab) => {
    if (!tab.url || tab.url.split(/[?#]/)[0] === current || seen.has(tab.url)) return false
    seen.add(tab.url)
    return true
  })
}

export function webAddress(raw: string) {
  if (!URL.canParse(raw)) return
  const url = new URL(raw)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return
  return url.origin + url.pathname
}

export function sleepValue(field: SleepField, input: string) {
  const text = input.trim()
  if (!text || /[\r\n]/.test(text)) return ''
  if (field !== 'domain') return text
  const url = webAddress(text.includes('://') ? text : 'https://' + text)
  return url ? getDomain(url) : ''
}

export function tabValue(condition: RuleCondition, tab: TabSnapshot) {
  let value = getConditionValue(condition, tab).trim()
  if (condition.target === 'url') {
    if (!URL.canParse(value)) return ''
    const url = new URL(value)
    if (
      url.username ||
      url.password ||
      !['http:', 'https:', 'chrome:', 'chrome-extension:', 'file:'].includes(url.protocol)
    )
      return ''
    if (condition.mode !== 'equals') value = value.split(/[?#]/)[0]
  }
  if (/[\r\n]/.test(value)) return ''
  return value
}

export function tabPattern(condition: RuleCondition, tab: TabSnapshot) {
  const value = tabValue(condition, tab)
  return condition.mode === 'regex' ? value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : value
}

export function appendPattern(pattern: string, value: string, regex: boolean) {
  if (!value) return pattern
  const duplicate = pattern
    .split('\n')
    .some((line) => (regex ? line.trim() === value : line.trim().toLowerCase() === value.toLowerCase()))
  if (duplicate) return pattern
  return pattern.trim() ? pattern.trimEnd() + '\n' + value : value
}
