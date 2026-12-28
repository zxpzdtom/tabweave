import type { AiGroupingPageContext, AiGroupingSettings } from '../types'

export interface PageSample {
  tabId: number
  url: string
  context: AiGroupingPageContext
}

export const ARTICLE_LIMIT = 320
export const MAX_PAGE_SAMPLES = 40
export const PAGE_CONTEXT_ORIGINS = ['http://*/*', 'https://*/*']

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

export function isReadableArticleTab(tab: chrome.tabs.Tab): tab is chrome.tabs.Tab & { id: number; url: string } {
  return typeof tab.id === 'number' && !tab.incognito && !tab.discarded && !tab.frozen &&
    tab.status !== 'loading' && Boolean(articleOrigin(tab.url))
}

export function isArticleCandidate(tab: chrome.tabs.Tab, settings: AiGroupingSettings) {
  if (!settings.readPageContext) return false
  if (!settings.includeGroupedTabs && (tab.groupId ?? -1) >= 0) return false
  return isReadableArticleTab(tab)
}

export async function hasPageContextPermission() {
  if (typeof chrome === 'undefined' || !chrome.permissions?.contains) return false
  return chrome.permissions.contains({ origins: PAGE_CONTEXT_ORIGINS }).catch(() => false)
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

export function normalizePageContext(data: AiGroupingPageContext): AiGroupingPageContext | undefined {
  const context = {
    description: compactText(data.description, 200),
    headings: Array.isArray(data.headings) ? data.headings.slice(0, 3).flatMap((h) => compactText(h, 80) || []) : [],
    excerpt: compactText(data.excerpt, ARTICLE_LIMIT),
  }
  return context.description || context.headings.length || context.excerpt ? context : undefined
}

// Verify current tab and navigation in the worker before using a UI sample.
export function contextForTab(
  tab: chrome.tabs.Tab,
  settings: AiGroupingSettings,
  sample?: PageSample,
): AiGroupingPageContext | undefined {
  if (!sample?.context || sample.tabId !== tab.id || tab.url !== sample.url || !isArticleCandidate(tab, settings)) return
  return normalizePageContext(sample.context)
}

// Chrome's host patterns omit ports.
export function sitePattern(origin: string) {
  const url = new URL(origin)
  return url.protocol + '//' + url.hostname + '/*'
}
