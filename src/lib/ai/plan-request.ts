import { queryTabsByScope } from '../grouping'
import type { AiGroupingSettings } from '../types'
import {
  MAX_PAGE_SAMPLES,
  hasPageContextPermission,
  isArticleCandidate,
  isReadableArticleTab,
  normalizePageContext,
  sitePattern,
  type PageSample,
} from './context'

// Chrome serializes this function into the tab's isolated world. Keep it self-contained.
// Build a bounded article skeleton from visible prose only, never serialize the live DOM.
export function sampleDocument(expectedUrl: string) {
  if (location.href !== expectedUrl || document.querySelector('input[type="password"]')) return
  const root =
    document.querySelector('article, [itemprop="articleBody"]') ?? document.querySelector('main, [role="main"]')
  const description = document
    .querySelector<HTMLMetaElement>(
      'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]',
    )
    ?.content.slice(0, 240)
  const headings: string[] = []
  const article = document.createElement(root?.tagName === 'MAIN' ? 'main' : 'article')
  let length = 0
  let count = 0
  const skip =
    'nav,aside,footer,form,textarea,select,dialog,[role="dialog"],[role="textbox"],[contenteditable],[hidden],[inert],[aria-hidden="true"],[data-private],table,pre,code'
  for (const el of (root ?? document).querySelectorAll<HTMLElement>(root ? 'h1,h2,p' : 'h1,h2')) {
    if (++count > 100 || length > 18000) break
    if (
      el.closest(skip) ||
      el.querySelector(skip + ',input,button') ||
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue
    const text = el.innerText.trim().slice(0, 1500)
    if (!text) continue
    if (el.tagName !== 'P' && headings.length < 3) headings.push(text.slice(0, 80))
    const node = document.createElement(el.tagName)
    node.textContent = text
    article.append(node)
    length += text.length
  }
  return { description, headings, html: root && length >= 100 ? article.outerHTML : '' }
}

async function readPage(tab: chrome.tabs.Tab): Promise<PageSample | undefined> {
  if (!isReadableArticleTab(tab)) return
  const { id: tabId, url } = tab
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    if (!(await chrome.permissions.contains({ origins: [sitePattern(url)] }))) return
    const result = await Promise.race([
      chrome.scripting.executeScript({ target: { tabId }, func: sampleDocument, args: [url] }),
      new Promise<undefined>((resolve) => {
        timeout = setTimeout(resolve, 1200)
      }),
    ])
    const data = result?.[0]?.result
    if (!data) return
    let excerpt: string | undefined
    if (data.html) {
      try {
        // Browser build uses top-level await, so load only in an extension UI, never its MV3 worker.
        const { extract } = await import('webxtract')
        const article = await extract(data.html)
        if (article.isArticle) excerpt = article.bodyText ?? undefined
      } catch {
        // Keep useful headings even if the article extractor cannot process this page.
      }
    }
    const context = normalizePageContext({ description: data.description, headings: data.headings, excerpt })
    return context ? { tabId, url, context } : undefined
  } catch {
    // A tab may have navigated, closed, or lost site access.
    return
  } finally {
    clearTimeout(timeout)
  }
}

export async function readPageSamples(tabs: chrome.tabs.Tab[]): Promise<PageSample[]> {
  const candidates = tabs.filter(isReadableArticleTab).slice(0, MAX_PAGE_SAMPLES)
  const samples: PageSample[] = []
  for (let i = 0; i < candidates.length; i += 5) {
    const results = await Promise.all(candidates.slice(i, i + 5).map(readPage))
    for (const result of results) if (result) samples.push(result)
  }
  return samples
}

export async function collectPageSamples(settings: AiGroupingSettings): Promise<PageSample[]> {
  if (!settings.enabled || !settings.readPageContext || !(await hasPageContextPermission())) return []
  const tabs = await queryTabsByScope(settings.scope)
  return readPageSamples(tabs.filter((tab) => isArticleCandidate(tab, settings)))
}

export async function requestAiPlan(settings: AiGroupingSettings) {
  const samples = await collectPageSamples(settings)
  return chrome.runtime.sendMessage({
    type: 'TABWEAVE_AI_GROUPING_PLAN',
    provider: settings.provider,
    model: settings.model,
    scope: settings.scope,
    includeGroupedTabs: settings.includeGroupedTabs,
    baseUrl: settings.provider === 'compatible' ? settings.baseUrl : undefined,
    samples,
  })
}

export function planCoverage(
  t: { aiPlanCoverage: string },
  stats: { checked: number; contexts: number; excerpts: number; minTabs: number },
) {
  return t.aiPlanCoverage
    .replace('{checked}', String(stats.checked))
    .replace('{contexts}', String(stats.contexts))
    .replace('{excerpts}', String(stats.excerpts))
    .replace('{minTabs}', String(stats.minTabs))
}
