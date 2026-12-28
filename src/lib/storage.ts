import { DEFAULT_AI_GROUPING_MODELS, DEFAULT_AI_GROUPING_SETTINGS, DEFAULT_PREFERENCES, DEFAULT_RULES, GROUP_COLORS, LEGACY_GEMINI_AI_GROUPING_MODEL, STORAGE_KEYS, getDefaultAiGroupingPrompt, isDefaultAiGroupingPrompt } from './constants'
import type { AiGroupingSettings, AutoGroupRule, HibernateResult, LanguageMode, Preferences, SessionSnapshot, SnoozeItem } from './types'

const hasChromeStorage = () => typeof chrome !== 'undefined' && Boolean(chrome.storage)

const localFallback = new Map<string, unknown>()

async function getArea(sync = true) {
  return sync ? chrome.storage.sync : chrome.storage.local
}

async function setRulesArea(sync: boolean, rules: AutoGroupRule[]) {
  await (await getArea(sync)).set({ [STORAGE_KEYS.rules]: rules })
}

type LegacyPreferences = Partial<Preferences> & {
  domainGroupMinTabs?: number
  newTabSearchEngine?: string
  newTabCustomSearchUrl?: string
}

type LegacyAiGroupingSettings = Partial<AiGroupingSettings> & {
  minTabs?: number
  outputLanguage?: LanguageMode
  sendPageContext?: boolean
  articleOrigins?: string[]
}

function normalizePreferences(preferences?: LegacyPreferences): Preferences {
  const groupMinTabs = preferences?.groupMinTabs ?? preferences?.domainGroupMinTabs ?? DEFAULT_PREFERENCES.groupMinTabs
  const hibernateAfterMinutes = Math.max(1, Math.floor(Number(preferences?.hibernateAfterMinutes ?? DEFAULT_PREFERENCES.hibernateAfterMinutes)))
  const currentPreferences: Partial<Preferences> = { ...(preferences ?? {}) }
  delete (currentPreferences as LegacyPreferences).domainGroupMinTabs
  delete (currentPreferences as LegacyPreferences).newTabSearchEngine
  delete (currentPreferences as LegacyPreferences).newTabCustomSearchUrl
  return {
    ...DEFAULT_PREFERENCES,
    ...currentPreferences,
    groupMinTabs,
    hibernateAfterMinutes,
  }
}

export async function getPreferences(): Promise<Preferences> {
  if (!hasChromeStorage()) return normalizePreferences(localFallback.get(STORAGE_KEYS.preferences) as LegacyPreferences | undefined)
  const result = await chrome.storage.sync.get(STORAGE_KEYS.preferences)
  return normalizePreferences(result[STORAGE_KEYS.preferences] as LegacyPreferences | undefined)
}

export async function savePreferences(preferences: Preferences): Promise<void> {
  const normalized = normalizePreferences(preferences)
  if (!hasChromeStorage()) {
    localFallback.set(STORAGE_KEYS.preferences, normalized)
    return
  }
  await chrome.storage.sync.set({ [STORAGE_KEYS.preferences]: normalized })
}

function normalizeAiGroupingSettings(settings?: LegacyAiGroupingSettings, lang: 'zh' | 'en' = 'en'): AiGroupingSettings {
  const provider = settings?.provider ?? DEFAULT_AI_GROUPING_SETTINGS.provider
  const apiKeys = { ...(settings?.apiKeys ?? {}) }
  if (settings?.apiKey && !apiKeys[provider]) apiKeys[provider] = settings.apiKey
  const models = { ...(settings?.models ?? {}) }
  if (settings?.model && !models[provider]) models[provider] = settings.model
  // Older builds persisted the default even for inactive providers. Google's
  // replacement applies only to this exact Gemini ID, never to a custom host.
  if (models.gemini?.trim() === LEGACY_GEMINI_AI_GROUPING_MODEL) models.gemini = DEFAULT_AI_GROUPING_MODELS.gemini
  const model = models[provider] ?? settings?.model ?? DEFAULT_AI_GROUPING_MODELS[provider]
  const minimum = settings?.groupMinTabs
  const currentSettings: Partial<AiGroupingSettings> = { ...(settings ?? {}) }
  delete (currentSettings as LegacyAiGroupingSettings).minTabs
  delete (currentSettings as LegacyAiGroupingSettings).outputLanguage
  // Earlier opt-in covered only individual sites. All-site access requires a new opt-in.
  delete (currentSettings as LegacyAiGroupingSettings).sendPageContext
  delete (currentSettings as LegacyAiGroupingSettings).articleOrigins
  return {
    ...DEFAULT_AI_GROUPING_SETTINGS,
    ...currentSettings,
    provider,
    model,
    models: { ...models, [provider]: model },
    apiKeys,
    apiKey: apiKeys[provider] ?? settings?.apiKey ?? DEFAULT_AI_GROUPING_SETTINGS.apiKey,
    readPageContext: settings?.readPageContext === true,
    groupMinTabs: typeof minimum === 'number' && Number.isInteger(minimum)
      ? Math.max(2, Math.min(30, minimum))
      : DEFAULT_AI_GROUPING_SETTINGS.groupMinTabs,
    customPrompt: settings?.customPrompt?.trim() && !isDefaultAiGroupingPrompt(settings.customPrompt)
      ? settings.customPrompt
      : getDefaultAiGroupingPrompt(lang),
  }
}

function resolveStorageLanguage(mode?: LanguageMode): 'zh' | 'en' {
  if (mode === 'zh' || mode === 'en') return mode
  if (typeof navigator !== 'undefined') return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
  return 'en'
}

export async function getAiGroupingSettings(): Promise<AiGroupingSettings> {
  const preferences = await getPreferences()
  const lang = resolveStorageLanguage(preferences.languageMode)
  if (!hasChromeStorage()) return normalizeAiGroupingSettings(localFallback.get(STORAGE_KEYS.aiGroupingSettings) as LegacyAiGroupingSettings | undefined, lang)
  const result = await chrome.storage.local.get(STORAGE_KEYS.aiGroupingSettings)
  return normalizeAiGroupingSettings(result[STORAGE_KEYS.aiGroupingSettings] as LegacyAiGroupingSettings | undefined, lang)
}

export async function saveAiGroupingSettings(settings: AiGroupingSettings, languageMode?: LanguageMode): Promise<void> {
  const lang = resolveStorageLanguage(languageMode)
  const normalized = normalizeAiGroupingSettings(settings, lang)
  if (!hasChromeStorage()) {
    localFallback.set(STORAGE_KEYS.aiGroupingSettings, normalized)
    return
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.aiGroupingSettings]: normalized })
}

export function parseAiGroupingApiKeys(apiKeyText: string): string[] {
  return [...new Set(apiKeyText.split(/[,\n]/).map((key) => key.trim()).filter(Boolean))]
}

export async function consumeAiGroupingApiKey(settings: AiGroupingSettings): Promise<string> {
  const apiKeys = parseAiGroupingApiKeys(settings.apiKey)
  if (apiKeys.length === 0) return ''
  if (apiKeys.length === 1) return apiKeys[0]

  const cursorKey = `${STORAGE_KEYS.aiGroupingApiKeyCursor}.${settings.provider}`
  const current = hasChromeStorage()
    ? (await chrome.storage.local.get(cursorKey))[cursorKey]
    : localFallback.get(cursorKey)
  const cursor = Number.isFinite(Number(current)) ? Math.max(0, Math.floor(Number(current))) : 0
  const apiKey = apiKeys[cursor % apiKeys.length]
  const nextCursor = (cursor + 1) % apiKeys.length

  if (!hasChromeStorage()) {
    localFallback.set(cursorKey, nextCursor)
  } else {
    await chrome.storage.local.set({ [cursorKey]: nextCursor })
  }

  return apiKey
}

function normalizeRule(rule: AutoGroupRule): AutoGroupRule {
  // Migrate only the old, single-pattern built-ins. Never rewrite an edited condition list.
  const color = GROUP_COLORS.includes(rule.color) ? rule.color : 'grey'
  if (rule.conditions?.length) return { ...rule, color }
  const builtin = DEFAULT_RULES.find((item) => item.id === rule.id)
  const migrated = builtin && ['chrome-management-default', 'video-default'].includes(rule.id)
    ? { ...rule, target: builtin.target, mode: builtin.mode, pattern: builtin.pattern, conditions: builtin.conditions }
    : rule
  return {
    ...migrated,
    color,
    conditions: migrated.conditions?.length ? migrated.conditions : [
      { id: `${rule.id}-condition-1`, target: migrated.target, mode: migrated.mode, pattern: migrated.pattern },
    ],
  }
}

function mergeDefaultRules(rules: AutoGroupRule[]): AutoGroupRule[] {
  const existingIds = new Set(rules.map((rule) => rule.id))
  const migrated = rules.map(normalizeRule)
  const additions = DEFAULT_RULES.filter((rule) => !existingIds.has(rule.id)).map(normalizeRule)
  return additions.length > 0 ? [...additions, ...migrated] : migrated
}

export function normalizeSavedRules(rules: AutoGroupRule[]): AutoGroupRule[] {
  return rules.map(normalizeRule)
}

export async function getRules(): Promise<AutoGroupRule[]> {
  if (!hasChromeStorage()) {
    if (localFallback.has(STORAGE_KEYS.rules)) {
      const savedRules = localFallback.get(STORAGE_KEYS.rules)
      return Array.isArray(savedRules) ? normalizeSavedRules(savedRules as AutoGroupRule[]) : []
    }
    return mergeDefaultRules(DEFAULT_RULES)
  }
  const preferences = await getPreferences()
  const primaryArea = await getArea(preferences.syncRules)
  const secondaryArea = await getArea(!preferences.syncRules)
  const [primary, secondary] = await Promise.all([primaryArea.get(STORAGE_KEYS.rules), secondaryArea.get(STORAGE_KEYS.rules)])
  const primaryRules = primary[STORAGE_KEYS.rules]
  const secondaryRules = secondary[STORAGE_KEYS.rules]
  if (Array.isArray(primaryRules)) {
    return normalizeSavedRules(primaryRules as AutoGroupRule[])
  }
  if (Array.isArray(secondaryRules)) {
    return normalizeSavedRules(secondaryRules as AutoGroupRule[])
  }
  return mergeDefaultRules(DEFAULT_RULES)
}

export async function saveRules(rules: AutoGroupRule[]): Promise<void> {
  const normalizedRules = normalizeSavedRules(rules)
  if (!hasChromeStorage()) {
    localFallback.set(STORAGE_KEYS.rules, normalizedRules)
    return
  }
  const preferences = await getPreferences()
  try {
    await setRulesArea(preferences.syncRules, normalizedRules)
  } catch (error) {
    if (!preferences.syncRules) throw error
    await setRulesArea(false, normalizedRules)
    await savePreferences({ ...preferences, syncRules: false })
  }
}

// An explicit migration must fail visibly if the destination rejects the write.
// Keep the source selected until the destination contains the complete draft.
export async function migrateRuleStorage(rules: AutoGroupRule[], preferences: Preferences): Promise<void> {
  if (!hasChromeStorage()) {
    await saveRules(rules)
  } else if (preferences.syncRules) {
    return chrome.storage.sync.set({
      [STORAGE_KEYS.rules]: normalizeSavedRules(rules),
      [STORAGE_KEYS.preferences]: normalizePreferences(preferences),
    })
  } else {
    await setRulesArea(false, normalizeSavedRules(rules))
  }
  await savePreferences(preferences)
}

export async function resetRules(): Promise<AutoGroupRule[]> {
  const restored = mergeDefaultRules(DEFAULT_RULES)
  await saveRules(restored)
  return restored
}

export async function getLastHibernateResult(): Promise<HibernateResult | undefined> {
  if (!hasChromeStorage()) return localFallback.get(STORAGE_KEYS.hibernateLastResult) as HibernateResult | undefined
  const result = await chrome.storage.local.get(STORAGE_KEYS.hibernateLastResult)
  return result[STORAGE_KEYS.hibernateLastResult] as HibernateResult | undefined
}

export async function saveLastHibernateResult(result: HibernateResult): Promise<void> {
  if (!hasChromeStorage()) {
    localFallback.set(STORAGE_KEYS.hibernateLastResult, result)
    return
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.hibernateLastResult]: result })
}

export async function getSnoozedTabs(): Promise<SnoozeItem[]> {
  if (!hasChromeStorage()) return (localFallback.get(STORAGE_KEYS.snoozedTabs) as SnoozeItem[] | undefined) ?? []
  const result = await chrome.storage.local.get(STORAGE_KEYS.snoozedTabs)
  return (result[STORAGE_KEYS.snoozedTabs] as SnoozeItem[] | undefined) ?? []
}

export async function saveSnoozedTabs(items: SnoozeItem[]): Promise<void> {
  if (!hasChromeStorage()) {
    localFallback.set(STORAGE_KEYS.snoozedTabs, items)
    return
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.snoozedTabs]: items })
}

export async function getSnapshots(): Promise<SessionSnapshot[]> {
  if (!hasChromeStorage()) return (localFallback.get(STORAGE_KEYS.snapshots) as SessionSnapshot[] | undefined) ?? []
  const result = await chrome.storage.local.get(STORAGE_KEYS.snapshots)
  return (result[STORAGE_KEYS.snapshots] as SessionSnapshot[] | undefined) ?? []
}

export async function saveSnapshots(items: SessionSnapshot[]): Promise<void> {
  if (!hasChromeStorage()) {
    localFallback.set(STORAGE_KEYS.snapshots, items)
    return
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.snapshots]: items })
}
