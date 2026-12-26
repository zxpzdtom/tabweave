import type { AiGroupingSettings } from '../types'
import { sitePattern } from './context'
import { DEFAULT_GEMINI_AI_GROUPING_MODEL, LEGACY_GEMINI_AI_GROUPING_MODEL } from '../constants'
import {
  getBaseUrl,
  getChatCompletionsUrl,
  getChatHeaders,
  getChatModel,
  getProviderErrorPayload,
  getTextContent,
  isLuna,
  httpIssue,
} from './provider'

// A single selected key and a fixed prompt. No tab collection, saved prompt, or key rotation.
export type ConnectionConfig = Pick<AiGroupingSettings, 'provider' | 'baseUrl' | 'model' | 'apiKey'>
type Issue =
  | 'invalidUrl'
  | 'missingModel'
  | 'missingKey'
  | 'permission'
  | ReturnType<typeof httpIssue>
  | 'network'
  | 'invalidReply'
  | 'localUnavailable'
  | 'localDownload'
  | 'localDownloading'
  | 'localFailed'
  | 'cancelled'

type Failure = { ok: false; issue: Issue; status?: number }
export type ConnectionResult = { ok: true; elapsedMs: number } | Failure
export type ModelListResult = { ok: true; models: string[] } | Failure

const TEST_PROMPT = 'Reply with only the word OK.'
const TIMEOUT_MS = 30_000

function failed(issue: Issue, status?: number): Failure {
  return { ok: false, issue, status }
}

// Only query Google's own catalog on demand. A model appearing here does not
// guarantee chat access, so the user still explicitly tests their selection.
export async function listGeminiModels(apiKey: string, signal: AbortSignal): Promise<ModelListResult> {
  const key = apiKey.trim()
  if (signal.aborted) return failed('cancelled')
  if (!key || /[,\r\n]/.test(key)) return failed('missingKey')
  const deadline = AbortSignal.timeout(12_000)
  const request = AbortSignal.any([signal, deadline])
  try {
    const base = getBaseUrl({ provider: 'gemini', baseUrl: '' })
    const response = await fetch(`${base}/models`, {
      headers: getChatHeaders('gemini', key),
      signal: request,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    })
    const payload = await response.json().catch(() => undefined)
    request.throwIfAborted()
    if (!response.ok) return failed(httpIssue(response.status, getProviderErrorPayload(payload)), response.status)
    if (!Array.isArray(payload?.data)) return failed('invalidReply')
    const ids = new Set<string>()
    for (const item of payload.data) {
      if (typeof item?.id !== 'string') continue
      const id = getChatModel('gemini', item.id)
      if (!/^gemini-[a-z0-9][a-z0-9._-]{0,119}$/i.test(id)) continue
      if (/(?:^|-)(?:tts|image|audio|live|embedding|robotics|computer-use|deep-research)(?:-|$)/i.test(id)) continue
      if (id !== LEGACY_GEMINI_AI_GROUPING_MODEL) ids.add(id)
    }
    const preferred = DEFAULT_GEMINI_AI_GROUPING_MODEL
    const models = [...ids].sort((a, b) => Number(b === preferred) - Number(a === preferred))
    return { ok: true, models }
  } catch {
    if (signal.aborted) return failed('cancelled')
    return failed(deadline.aborted ? 'timeout' : 'network')
  }
}

async function checkLocalModel(signal: AbortSignal): Promise<Issue | undefined> {
  if (typeof LanguageModel === 'undefined') return 'localUnavailable'
  const availability = await LanguageModel.availability({ signal })
  if (availability === 'downloadable') return 'localDownload'
  if (availability === 'downloading') return 'localDownloading'
  if (availability !== 'available') return 'localUnavailable'

  signal.throwIfAborted()
  const session = await LanguageModel.create({ signal })
  try {
    const reply = await session.prompt(TEST_PROMPT, { signal })
    if (!reply.trim()) return 'invalidReply'
  } finally {
    session.destroy()
  }
}

export async function testAiConnection(config: ConnectionConfig, signal: AbortSignal): Promise<ConnectionResult> {
  const { provider } = config
  const local = provider === 'chromeBuiltIn'
  const baseUrl = getBaseUrl(config)
  const model = getChatModel(provider, config.model)
  const apiKey = config.apiKey.trim()
  if (signal.aborted) return failed('cancelled')

  if (!local) {
    if (!baseUrl) return failed('invalidUrl')
    if (!model) return failed('missingModel')
    if (!apiKey || /[,\r\n]/.test(apiKey)) return failed('missingKey')

    // Keep the permission request in the click handler's user gesture, before any other await.
    if (provider === 'compatible' && typeof chrome !== 'undefined' && chrome.runtime?.id) {
      try {
        const granted = await chrome.permissions.request({ origins: [sitePattern(baseUrl)] })
        if (!granted) return failed('permission')
      } catch {
        return failed('permission')
      }
    }
  }

  // Exclude time spent approving site access from model latency.
  const deadline = AbortSignal.timeout(TIMEOUT_MS)
  const request = AbortSignal.any([signal, deadline])
  const start = performance.now()
  try {
    request.throwIfAborted()
    if (local) {
      const issue = await checkLocalModel(request)
      if (issue) return failed(issue)
    } else {
      const response = await fetch(getChatCompletionsUrl(baseUrl), {
        method: 'POST',
        headers: getChatHeaders(provider, apiKey),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: request,
        body: JSON.stringify({
          model,
          ...(provider === 'openai' && isLuna(model) ? { reasoning_effort: 'none' } : {}),
          messages: [{ role: 'user', content: TEST_PROMPT }],
          ...(provider === 'openai' ? { max_completion_tokens: 256 } : { max_tokens: 256 }),
        }),
      })
      const payload = await response.json().catch(() => undefined)
      request.throwIfAborted()
      if (!response.ok) return failed(httpIssue(response.status, getProviderErrorPayload(payload)), response.status)
      if (
        payload?.error ||
        !Array.isArray(payload?.choices) ||
        !getTextContent(payload.choices[0]?.message?.content).trim()
      ) {
        return failed('invalidReply')
      }
    }
    request.throwIfAborted()
    return { ok: true, elapsedMs: Math.round(performance.now() - start) }
  } catch {
    if (signal.aborted) return failed('cancelled')
    if (deadline.aborted) return failed('timeout')
    return failed(local ? 'localFailed' : 'network')
  }
}
