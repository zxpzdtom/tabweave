import { DEFAULT_AI_GROUPING_MODELS, isDefaultAiGroupingPrompt } from '../lib/constants'
import { changesBetween, type OptionsChanges, type OptionsData } from '../lib/options-changes'
import type { AiGroupingProvider, AutoGroupRule } from '../lib/types'

function sameRule(a: AutoGroupRule, b: AutoGroupRule) {
  if (a === b) return true
  // Editing a field and restoring it only changes updatedAt. Optional properties
  // (icon and minTabs) may also be absent rather than explicitly undefined.
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.enabled === b.enabled &&
    a.groupTitle === b.groupTitle &&
    a.color === b.color &&
    a.scope === b.scope &&
    a.minTabs === b.minTabs &&
    a.icon === b.icon &&
    a.mode === b.mode &&
    a.pattern === b.pattern &&
    a.target === b.target &&
    (a.conditions === b.conditions || JSON.stringify(a.conditions) === JSON.stringify(b.conditions))
  )
}

export function draftChanges(before: OptionsData, after: OptionsData, replace = false) {
  const changes: OptionsChanges = {}
  if (
    before.rules !== after.rules &&
    (before.rules.length !== after.rules.length ||
      before.rules.some((rule, index) => !sameRule(rule, after.rules[index])))
  ) {
    changes.rules = { before: before.rules, after: after.rules, replace }
  }
  if (before.preferences !== after.preferences) {
    const patch = changesBetween(before.preferences, after.preferences)
    if (Object.keys(patch).length) changes.preferences = patch
  }
  if (before.ai !== after.ai) {
    const patch = changesBetween(before.ai, after.ai)
    // model and apiKey are derived from the selected provider. Only send
    // actual per-provider changes, so another tab's keys survive a save.
    delete patch.apiKey
    delete patch.model
    if (
      patch.customPrompt &&
      isDefaultAiGroupingPrompt(patch.customPrompt) &&
      isDefaultAiGroupingPrompt(before.ai.customPrompt)
    ) {
      delete patch.customPrompt
    }
    for (const field of ['apiKeys', 'models'] as const) {
      if (!patch[field]) continue
      const delta = changesBetween(before.ai[field], after.ai[field])
      for (const provider of Object.keys(delta) as AiGroupingProvider[]) {
        const fallback = field === 'models' ? DEFAULT_AI_GROUPING_MODELS[provider] : ''
        if (delta[provider] === (before.ai[field][provider] ?? fallback)) delete delta[provider]
      }
      if (Object.keys(delta).length) patch[field] = delta
      else delete patch[field]
    }
    if (Object.keys(patch).length) changes.ai = patch
  }
  return changes
}

export type SettingsSection = 'rules' | 'automation' | 'ai' | 'hibernation' | 'system'

export function changedSections(changes: OptionsChanges) {
  const sections = new Set<SettingsSection>()
  if (changes.rules) sections.add('rules')
  if (changes.ai) sections.add('ai')
  for (const key of Object.keys(changes.preferences ?? {})) {
    if (['themeMode', 'languageMode', 'uiDensity', 'syncRules'].includes(key)) sections.add('system')
    else if (key.startsWith('hibernate') || key === 'autoHibernateTabs') {
      sections.add('hibernation')
      if (key === 'hibernateOnOrganize') sections.add('automation')
    } else sections.add('automation')
  }
  return sections
}
