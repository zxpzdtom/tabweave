import {
  getPreferences,
  getRules,
  getAiGroupingSettings,
  migrateRuleStorage,
  savePreferences,
  saveRules,
  saveAiGroupingSettings,
} from './storage'
import { DEFAULT_AI_GROUPING_MODELS } from './constants'
import { hasPageContextPermission, PAGE_CONTEXT_ORIGINS } from './ai/context'
import {
  queryTabsByScope,
  sortCurrentWindowGroupsByRuleOrder,
  ungroupCurrentWindowGroupsByTitle,
  ungroupFallbackGroupsBelowThreshold,
} from './grouping'
import type { AiGroupingSettings, AutoGroupRule, Preferences } from './types'

export interface OptionsData {
  rules: AutoGroupRule[]
  preferences: Preferences
  ai: AiGroupingSettings
}

export interface OptionsChanges {
  preferences?: Partial<Preferences>
  ai?: Partial<AiGroupingSettings>
  rules?: { before: AutoGroupRule[]; after: AutoGroupRule[]; replace?: boolean }
}

export function changesBetween<T extends object>(before: T, after: T) {
  const patch: Partial<T> = {}
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (before[key] !== after[key] && JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      patch[key] = after[key]
    }
  }
  return patch
}

// Rebase edits on the latest stored rows, preserving independent edits from other options pages.
export function mergeRuleChanges(current: AutoGroupRule[], change: NonNullable<OptionsChanges['rules']>) {
  const { before, after, replace } = change
  if (replace) return after
  const previous = new Map(before.map((rule) => [rule.id, rule]))
  const edited = new Map(after.map((rule) => [rule.id, rule]))
  const merged = current.flatMap((rule) => {
    const base = previous.get(rule.id)
    if (!base) return [rule]
    const next = edited.get(rule.id)
    if (!next) return []
    const result = { ...rule, ...changesBetween(base, next) }
    // Chrome JSON messaging omits undefined fields.
    if (base.minTabs !== undefined && next.minTabs === undefined) delete result.minTabs
    if (base.icon !== undefined && next.icon === undefined) delete result.icon
    return [result]
  })
  const rows = new Map(merged.map((rule) => [rule.id, rule]))
  const order = after.filter((rule) => previous.has(rule.id)).map((rule) => rule.id)
  const original = before.filter((rule) => edited.has(rule.id))
  if (order.some((id, index) => original[index]?.id !== id)) {
    const sorted = order.flatMap((id) => rows.get(id) ?? [])
    let index = 0
    for (const [position, rule] of merged.entries()) {
      if (previous.has(rule.id)) merged[position] = sorted[index++]
    }
  }
  // A new rule can be moved before its first save.
  after.forEach((rule, index) => {
    if (!previous.has(rule.id) && !rows.has(rule.id)) merged.splice(index, 0, rule)
  })
  return merged
}

// Only explicit deletions and priority changes affect live groups. Imports,
// resets and rules created and removed within a draft have no such effects.
export function groupEffects(
  change: NonNullable<OptionsChanges['rules']>,
  stored: AutoGroupRule[],
  merged: AutoGroupRule[],
) {
  const orphaned = new Set<string>()
  if (change.replace) return { orphaned, reordered: false }
  const before = new Set(change.before.map((rule) => rule.id))
  const after = new Set(change.after.map((rule) => rule.id))
  const managed = new Set(merged.filter((rule) => rule.enabled).map((rule) => rule.groupTitle))
  for (const rule of stored) {
    if (before.has(rule.id) && !after.has(rule.id) && rule.groupTitle.trim() && !managed.has(rule.groupTitle)) {
      orphaned.add(rule.groupTitle)
    }
  }
  const previous = change.before.filter((rule) => after.has(rule.id))
  const reordered = change.after.filter((rule) => before.has(rule.id)).some((rule, i) => rule.id !== previous[i]?.id)
  return { orphaned, reordered }
}

async function commit(changes: OptionsChanges) {
  const inExtension = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id)
  if (inExtension && changes.ai?.readPageContext === true && !(await hasPageContextPermission())) {
    throw new Error('Website access was not granted')
  }
  const prefs = await getPreferences()
  const next = { ...prefs, ...changes.preferences }
  const migrating = prefs.syncRules !== next.syncRules
  const thresholdChanged = prefs.groupMinTabs !== next.groupMinTabs && !changes.rules?.replace
  // Read the source area before changing syncRules, then write the destination in the same job.
  const needsRules = migrating || changes.rules || thresholdChanged
  const existing = needsRules && !changes.rules?.replace ? await getRules() : []
  const rules = changes.rules ? mergeRuleChanges(existing, changes.rules) : existing
  if (migrating) {
    await migrateRuleStorage(rules, next)
  } else {
    if (changes.preferences) await savePreferences(next)
    if (changes.rules) await saveRules(rules)
  }
  if (changes.ai) {
    const ai = await getAiGroupingSettings()
    const patch = changes.ai
    const provider = patch.provider ?? ai.provider
    const models = { ...ai.models, ...patch.models }
    const apiKeys = { ...ai.apiKeys, ...patch.apiKeys }
    await saveAiGroupingSettings(
      {
        ...ai,
        ...patch,
        provider,
        models,
        apiKeys,
        model: models[provider] ?? patch.model ?? DEFAULT_AI_GROUPING_MODELS[provider],
        apiKey: apiKeys[provider] ?? '',
      },
      next.languageMode,
    )
    if (inExtension && patch.readPageContext === false && chrome.permissions?.remove) {
      await chrome.permissions.remove({ origins: PAGE_CONTEXT_ORIGINS }).catch(() => false)
    }
  }
  // Storage succeeded. A closed window or disappearing tab must not cause
  // the editor to retry the whole write.
  try {
    if (
      typeof chrome !== 'undefined' &&
      typeof chrome.tabs?.query === 'function' &&
      typeof chrome.windows?.getAll === 'function'
    ) {
      if (thresholdChanged) {
        const tabs = await queryTabsByScope(next.organizeScope)
        await ungroupFallbackGroupsBelowThreshold(rules, tabs, next.groupMinTabs)
      }
      if (changes.rules && typeof chrome.tabGroups?.query === 'function') {
        const { orphaned, reordered } = groupEffects(changes.rules, existing, rules)
        for (const title of orphaned) await ungroupCurrentWindowGroupsByTitle(title)
        if (reordered) await sortCurrentWindowGroupsByRuleOrder(rules)
      }
    }
    return { groupsFailed: false }
  } catch {
    return { groupsFailed: true }
  }
}

// The extension service worker owns this queue so a closing settings tab cannot strand a write.
let pending: Promise<unknown> = Promise.resolve()
export function commitOptions(changes: OptionsChanges) {
  const result = pending.then(() => commit(changes))
  pending = result.catch(() => {})
  return result
}
