import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_AI_GROUPING_SETTINGS, DEFAULT_PREFERENCES, STORAGE_KEYS } from '../lib/constants'
import { commitOptions, type OptionsChanges, type OptionsData } from '../lib/options-changes'
import { getAiGroupingSettings, getPreferences, getRules } from '../lib/storage'
import { applyTheme } from '../lib/theme'
import { resolveLanguage } from '../lib/i18n'
import { sitePattern } from '../lib/ai/context'
import type { Preferences } from '../lib/types'
import { rulesSchema } from './config'
import { draftChanges, changedSections } from './draft'
import { getOptionsMessages } from './messages'
import type { IosToast } from '../components/options-ui'

const initial: OptionsData = { rules: [], preferences: DEFAULT_PREFERENCES, ai: DEFAULT_AI_GROUPING_SETTINGS }
const read = {
  preferences: getPreferences,
  rules: async () => rulesSchema.parse(await getRules()),
  ai: getAiGroupingSettings,
}
type Key = keyof OptionsData
type AppearanceKey = 'languageMode' | 'themeMode' | 'uiDensity'
type Notify = (phase: IosToast['phase'], label: string, detail?: string) => void

async function send(changes: OptionsChanges) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.id) return commitOptions(changes)
  const result = await chrome.runtime.sendMessage({ type: 'TABWEAVE_SAVE_OPTIONS', changes })
  if (!result?.ok) throw new Error(result?.error || 'Save failed')
  return { groupsFailed: Boolean(result.groupsFailed) }
}

export function useOptionsPersistence(notify: Notify) {
  const [data, setData] = useState(initial)
  const [ready, setReady] = useState(false)
  const current = useRef(initial)
  const baseline = useRef(initial)
  const pending = useRef<OptionsChanges>({})
  const [modified, setModified] = useState(() => changedSections({}))
  const dirty = modified.size > 0
  const [saving, setSaving] = useState(false)
  const writing = useRef(false)
  const appearanceWrites = useRef(0)
  const versions = useRef({ rules: 0, preferences: 0, ai: 0 })
  const deferred = useRef(new Set<Key>())
  const dragging = useRef(false)

  const applyDraft = useCallback((next: OptionsData, replace = false) => {
    const changes = draftChanges(baseline.current, next, replace || pending.current.rules?.replace)
    // Reverted sections can resume listening for external changes immediately.
    current.current = {
      rules: changes.rules ? next.rules : baseline.current.rules,
      preferences: changes.preferences ? next.preferences : baseline.current.preferences,
      ai: changes.ai ? next.ai : baseline.current.ai,
    }
    pending.current = changes
    setModified(changedSections(changes))
    setData(current.current)
  }, [])

  const refresh = useCallback(
    async (key: Key) => {
      const version = ++versions.current[key]
      const blocked = () =>
        writing.current ||
        (key === 'preferences' ? appearanceWrites.current > 0 : pending.current[key] !== undefined) ||
        (key === 'rules' && dragging.current)
      if (blocked()) {
        deferred.current.add(key)
        return
      }
      deferred.current.delete(key)
      const value = await read[key]().catch(() => {
        if (versions.current[key] === version) {
          notify('error', getOptionsMessages(current.current.preferences.languageMode).loadFailed)
        }
      })
      if (!value) return
      if (versions.current[key] !== version) return
      if (blocked()) {
        deferred.current.add(key)
        return
      }
      baseline.current = { ...baseline.current, [key]: value }
      if (key === 'preferences' && pending.current.preferences) {
        // A theme change in another tab can arrive while thresholds are still being edited.
        applyDraft({
          ...current.current,
          preferences: { ...baseline.current.preferences, ...pending.current.preferences },
        })
        return
      }
      current.current = { ...current.current, [key]: value }
      setData(current.current)
    },
    [applyDraft, notify],
  )

  const refreshDeferred = useCallback(() => {
    const keys = [...deferred.current]
    deferred.current.clear()
    for (const key of keys) void refresh(key)
  }, [refresh])

  const change = useCallback(
    (patch: Partial<OptionsData>, replace = false) => {
      if (writing.current) return
      applyDraft({ ...current.current, ...patch }, replace)
      if (deferred.current.size) refreshDeferred()
    },
    [applyDraft, refreshDeferred],
  )

  function updatePreferences(patch: Partial<Omit<Preferences, AppearanceKey>>) {
    change({ preferences: { ...current.current.preferences, ...patch } })
  }

  async function updateAppearance<K extends AppearanceKey>(key: K, value: Preferences[K]) {
    if (writing.current || current.current.preferences[key] === value) return
    // Direct choices are immediate. Imported preferences stay in the manual draft.
    const patch = { [key]: value }
    const needsWrite = baseline.current.preferences[key] !== value
    baseline.current = { ...baseline.current, preferences: { ...baseline.current.preferences, ...patch } }
    applyDraft({ ...current.current, preferences: { ...current.current.preferences, ...patch } })
    if (!needsWrite) return

    appearanceWrites.current++
    try {
      await send({ preferences: patch })
    } catch {
      notify('error', getOptionsMessages(current.current.preferences.languageMode).appearanceSaveFailed)
    } finally {
      // Reconcile with storage after the last rapid click, including failed writes.
      if (--appearanceWrites.current === 0) void refresh('preferences')
    }
  }

  const discard = useCallback(() => {
    if (writing.current) return
    pending.current = {}
    current.current = baseline.current
    setData(current.current)
    setModified(changedSections({}))
    refreshDeferred()
  }, [refreshDeferred])

  const save = useCallback(async () => {
    if (writing.current || dragging.current) return
    const changes = pending.current
    if (!Object.keys(changes).length) return
    const draft = current.current
    const t = getOptionsMessages(draft.preferences.languageMode)
    writing.current = true
    setSaving(true)
    try {
      // Request optional access directly within the user's Save gesture.
      if (draft.ai.sendPageContext && (changes.ai?.articleOrigins || changes.ai?.sendPageContext)) {
        const origins = [...new Set(draft.ai.articleOrigins.map(sitePattern))]
        if (
          origins.length &&
          typeof chrome !== 'undefined' &&
          chrome.runtime?.id &&
          !(await chrome.permissions.request({ origins }))
        ) {
          notify('error', t.siteDenied)
          return
        }
      }
      const result = await send(changes)
      baseline.current = draft
      pending.current = {}
      setModified(changedSections({}))
      // Reload the merged values, including sync quota fallback and defaults.
      for (const key of Object.keys(read) as Key[]) deferred.current.add(key)
      if (result.groupsFailed) notify('error', t.groupsFailed)
      else notify('saved', t.settingsSaved)
    } catch (error) {
      notify('error', t.settingsSaveFailed, String(error))
    } finally {
      writing.current = false
      setSaving(false)
      refreshDeferred()
    }
  }, [notify, refreshDeferred])

  function setDragging(value: boolean) {
    dragging.current = value
    if (!value) refreshDeferred()
  }

  useEffect(() => {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'sync' && changes[STORAGE_KEYS.preferences]) {
        const { oldValue, newValue } = changes[STORAGE_KEYS.preferences] as {
          oldValue?: OptionsData['preferences']
          newValue?: OptionsData['preferences']
        }
        void refresh('preferences')
        if (oldValue?.syncRules !== newValue?.syncRules) void refresh('rules')
        if (oldValue?.languageMode !== newValue?.languageMode) void refresh('ai')
      }
      if (area === 'local' && changes[STORAGE_KEYS.aiGroupingSettings]) void refresh('ai')
      if (changes[STORAGE_KEYS.rules]) void refresh('rules')
    }
    const events = typeof chrome !== 'undefined' ? chrome.storage?.onChanged : undefined
    events?.addListener(listener)
    let active = true
    void Promise.all([refresh('rules'), refresh('preferences'), refresh('ai')]).then(() => {
      if (active) setReady(true)
    })

    return () => {
      active = false
      events?.removeListener(listener)
    }
  }, [refresh])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 's') return
      event.preventDefault()
      if (event.repeat || event.isComposing || document.querySelector('dialog[open]')) return
      if (event.target instanceof HTMLInputElement && event.target.closest('.ios-stepper')) event.target.blur()
      void save()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [save])

  useEffect(() => {
    const { themeMode, languageMode } = data.preferences
    const update = () => applyTheme(themeMode)
    const media = window.matchMedia('(prefers-color-scheme: light)')
    update()
    document.documentElement.lang = resolveLanguage(languageMode) === 'zh' ? 'zh-CN' : 'en'
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [data.preferences])

  return { ...data, ready, dirty, modified, saving, change, updatePreferences, updateAppearance, save, discard, setDragging }
}
