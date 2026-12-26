import type { AiGroupingSettings } from '../types'

export function isLuna(model: string) {
  return model === 'gpt-6-luna' || model.startsWith('gpt-6-luna-')
}

const PROVIDER_BASE_URLS: Record<AiGroupingSettings['provider'], string> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  compatible: '',
  chromeBuiltIn: '',
}

export function getBaseUrl(settings: Pick<AiGroupingSettings, 'provider' | 'baseUrl'>) {
  if (settings.provider !== 'compatible') return PROVIDER_BASE_URLS[settings.provider]
  // Only loopback servers may receive a key or tab data over plain HTTP.
  const raw = settings.baseUrl.trim()
  if (!URL.canParse(raw) || /[?#]/.test(raw)) return ''
  const url = new URL(raw)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) return ''
  if (url.username || url.password) return ''
  return url.href
}

export function getChatCompletionsUrl(baseURL: string) {
  return `${baseURL.replace(/\/+$/, '')}/chat/completions`
}

// Google's model catalog can return resource names. Chat completions takes the bare ID.
export function getChatModel(provider: AiGroupingSettings['provider'], model: string) {
  return provider === 'gemini' ? model.trim().replace(/^models\//, '') : model.trim()
}

export function getProviderErrorPayload(value: unknown): unknown {
  if (Array.isArray(value)) return getProviderErrorPayload(value[0])
  if (value && typeof value === 'object' && 'error' in value) return value.error
  return value
}

// Return only known diagnoses. Error bodies from providers can include credentials.
export function httpIssue(status: number, error: unknown) {
  const payload = error && typeof error === 'object' ? error : {}
  const code = 'code' in payload ? payload.code : undefined
  const details = 'details' in payload && Array.isArray(payload.details) ? payload.details : []
  const message = 'message' in payload && typeof payload.message === 'string' ? payload.message : ''
  if (
    status === 401 ||
    code === 'invalid_api_key' ||
    details.some((detail) => detail?.reason === 'API_KEY_INVALID') ||
    /api key not valid|invalid api key|incorrect api key/i.test(message)
  )
    return 'auth'
  if (status === 402 || code === 'insufficient_quota') return 'billing'
  if (status === 403) return 'forbidden'
  if (status === 404 || code === 'model_not_found') return 'notFound'
  if (status === 429) return 'rateLimit'
  if (status === 408 || status === 504) return 'timeout'
  return status >= 500 ? 'service' : 'rejected'
}

export function getTextContent(value: unknown): string {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return ''
  return value
    .map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') return part.text
      return ''
    })
    .join('')
}

export function getChatHeaders(provider: AiGroupingSettings['provider'], apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    authorization: `Bearer ${apiKey}`,
  }
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://github.com'
    headers['X-OpenRouter-Title'] = 'TabWeave'
  }
  return headers
}
