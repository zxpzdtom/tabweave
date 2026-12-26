import type { AiGroupingPageContext, AiGroupingSettings } from '../types'

export interface PageSample {
  tabId: number
  url: string
  context: AiGroupingPageContext
}

export const ARTICLE_LIMIT = 320
export const MAX_PAGE_SAMPLES = 40

// Never use a partial hostname match or grant a wildcard to read a page.
export function articleOrigin(raw = ''): string | undefined {
  if (!URL.canParse(raw)) return
  const url = new URL(raw)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return
  if (url.hostname === 'chromewebstore.google.com' || url.hostname === 'chrome.google.com') return
  if (
    url.hostname.includes('*') ||
    !url.hostname.includes('.') ||
    /^[\d.]+$/.test(url.hostname) ||
    /\.(?:localhost|local|internal|lan)$/.test(url.hostname)
  )
    return
  if (
    /\b(?:accounts?|admin|auth|billing|checkout|dashboard|inbox|login|mail|oauth|password|payment|settings|signin|wallet)\b/i.test(
      url.hostname + url.pathname,
    )
  )
    return
  return url.origin
}

export function isArticleCandidate(tab: chrome.tabs.Tab, settings: AiGroupingSettings) {
  if (!settings.sendPageContext || tab.incognito || tab.discarded || tab.frozen || tab.status === 'loading')
    return false
  if (!settings.includeGroupedTabs && (tab.groupId ?? -1) >= 0) return false
  const origin = articleOrigin(tab.url)
  return !!origin && settings.articleOrigins.includes(origin)
}

export function compactText(text: unknown, limit: number) {
  if (typeof text !== 'string') return undefined
  return (
    text
      .replace(/\s+/g, ' ')
      .replace(/https?:\/\/[^\s]+/gi, '[link]')
      .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, '[email]')
      .replace(/\b(?:Bearer\s+|sk-|AIza)[\w.-]{10,}|[\w-]{36,}|\b\d{8,}\b/gi, '[…]')
      .trim()
      .slice(0, limit) || undefined
  )
}

export function promptUrl(raw = '') {
  if (!URL.canParse(raw)) return undefined
  const url = new URL(raw)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
  return url.origin + (compactText(url.pathname, 160) ?? '')
}

// Re-check the selected site and navigation in the worker before using a UI sample.
export function contextForTab(
  tab: chrome.tabs.Tab,
  settings: AiGroupingSettings,
  sample?: PageSample,
): AiGroupingPageContext | undefined {
  if (!sample || sample.tabId !== tab.id || tab.url !== sample.url || !isArticleCandidate(tab, settings)) return
  const data = sample.context
  if (!data) return
  const context = {
    description: compactText(data.description, 200),
    headings: Array.isArray(data.headings) ? data.headings.slice(0, 3).flatMap((h) => compactText(h, 80) || []) : [],
    excerpt: compactText(data.excerpt, ARTICLE_LIMIT),
  }
  return context.description || context.headings.length || context.excerpt ? context : undefined
}

// Chrome's host patterns omit ports. The allowlist still matches the full origin.
export function sitePattern(origin: string) {
  const url = new URL(origin)
  return url.protocol + '//' + url.hostname + '/*'
}
