import { getDomain, testPattern } from '../lib/grouping'
import type { RuleCondition, TabSnapshot } from '../lib/types'

export type PreviewSample = Pick<TabSnapshot, 'url' | 'title'> & { id?: number }
export const emptySample: PreviewSample = { url: '', title: '' }

// Show the scheme and path even for Chrome and local pages. Keep private parameters
// out of the list, without changing what an explicitly selected tab tests.
export function previewAddress(raw: string) {
  if (!URL.canParse(raw)) return ''
  const url = new URL(raw)
  if (!url.host && !['file:', 'about:'].includes(url.protocol)) return url.protocol
  url.username = url.password = url.search = url.hash = ''
  return url.href
}

function previewDomain(url: string) {
  // Accept a pasted hostname (also with a port or path) without adding a
  // synthetic scheme to the value used by URL conditions.
  const bare = /^(?:\/\/)?(?:\[[\da-f:]+\]|[^:/?#\s]+)(?::\d+)?(?:[/?#]|$)/i.test(url)
  return getDomain(bare ? 'https://' + url.replace(/^\/\//, '') : url)
}

export function getRulePreview(conditions: RuleCondition[], sample: PreviewSample) {
  const targets = new Set(conditions.map(({ target }) => target))
  const url = sample.id === undefined ? sample.url.trim() : sample.url
  const title = sample.id === undefined ? sample.title.trim() : sample.title
  const domain = targets.has('domain') && url ? previewDomain(url) : ''
  const values = { url, title, domain }
  const byAddress = targets.has('url') || targets.has('domain')
  const byTitle = targets.has('title')
  const hasInput = Boolean((byAddress && url) || (byTitle && title))
  const fields = { targets, byAddress, byTitle, hasInput, domain }
  for (const [index, condition] of conditions.entries()) {
    const { target, pattern, mode } = condition
    const value = values[target]
    if (!value) continue
    // Each line is a separate alternative in the grouping engine. Combining
    // them into one regex would change numbered captures and error handling.
    const line = pattern
      .split('\n')
      .find((item) => testPattern(value, item, mode))
      ?.trim()
    if (!line) continue
    const hit = mode === 'regex' ? new RegExp(line, 'i').exec(value)?.[0] : line
    const fragment = hit && hit.toLowerCase() !== value.toLowerCase() ? hit : ''
    return { ...fields, match: { index, target, fragment } }
  }
  return { ...fields, match: undefined }
}
