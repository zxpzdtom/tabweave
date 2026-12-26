import { useCallback, useRef, useState } from 'react'
import type { IosToast } from '../components/options-ui'
import { getDefaultAiGroupingPrompt, isDefaultAiGroupingPrompt } from '../lib/constants'
import { resolveLanguage } from '../lib/i18n'
import { useOptionsPersistence } from './useOptionsPersistence'
import { getOptionsMessages } from './messages'

export function useSettings() {
  const [toasts, setToasts] = useState<IosToast[]>([])
  const sequence = useRef(0)
  const pushToast = useCallback((phase: IosToast['phase'], label: string, detail?: string, durationMs?: number) => {
    const id = ++sequence.current
    setToasts([{ id, phase, label, detail }])
    window.setTimeout(
      () => {
        setToasts((current) => current.filter((item) => item.id !== id))
      },
      durationMs ?? (phase === 'error' ? 4200 : 1800),
    )
  }, [])
  const state = useOptionsPersistence(pushToast)
  const { preferences, ai } = state
  const t = getOptionsMessages(preferences.languageMode)
  // The default prompt follows the interface language without modifying AI settings.
  const customPrompt = isDefaultAiGroupingPrompt(ai.customPrompt)
    ? getDefaultAiGroupingPrompt(resolveLanguage(preferences.languageMode))
    : ai.customPrompt
  return { ...state, ai: { ...ai, customPrompt }, t, toasts, pushToast }
}

export type Settings = ReturnType<typeof useSettings>
