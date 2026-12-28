import { z } from 'zod'
import { GROUP_COLORS } from '../lib/constants'
import { isRuleIconKey, type RuleIconKey } from '../lib/rule-icon-catalog'
import type { AutoGroupRule, Preferences } from '../lib/types'

const id = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^\r\n]+$/)
const scope = z.enum(['currentWindow', 'allWindows'])
const threshold = z.number().int().positive()
const condition = z.object({
  id,
  target: z.enum(['title', 'domain', 'url']),
  mode: z.enum(['contains', 'equals', 'regex']),
  pattern: z.string(),
})

function uniqueIds(items: { id: string }[]) {
  return new Set(items.map((item) => item.id)).size === items.length
}

export const rulesSchema = z
  .array(
    condition.extend({
      name: z.string(),
      icon: z.custom<RuleIconKey>(isRuleIconKey).optional().catch(undefined),
      enabled: z.boolean(),
      groupTitle: z.string(),
      color: z.enum(GROUP_COLORS),
      scope: scope.default('currentWindow'),
      minTabs: threshold.optional(),
      conditions: z.array(condition).refine(uniqueIds).optional(),
      createdAt: z.number().default(0),
      updatedAt: z.number().default(0),
    }),
  )
  .refine(uniqueIds)

const preferences = z
  .object({
    autoGroupOnCreate: z.boolean(),
    autoGroupOnUpdate: z.boolean(),
    organizeScope: scope,
    autoDeduplicateTabs: z.boolean(),
    deduplicateOnOrganize: z.boolean(),
    autoHibernateTabs: z.boolean(),
    hibernateAfterMinutes: threshold,
    hibernateScope: scope,
    hibernateProtectMedia: z.boolean(),
    hibernateProtectCollaboration: z.boolean(),
    hibernateOnOrganize: z.boolean(),
    hibernateWhitelist: z.string(),
    autoCollapseGroups: z.boolean(),
    domainFallbackGrouping: z.boolean(),
    groupMinTabs: threshold,
    duplicateScope: scope,
    syncRules: z.boolean(),
    autoGroupOnPopupOpen: z.boolean(),
    openInSidePanel: z.boolean(),
    openWorkspaceOnNewTab: z.boolean(),
    themeMode: z.enum(['dark', 'light', 'system']),
    languageMode: z.enum(['zh', 'en', 'system']),
    uiDensity: z.enum(['default', 'compact']),
    newTabDashboardEnabled: z.boolean(),
    newTabShowSearch: z.boolean(),
  })
  .partial()

const config = z.object({ rules: rulesSchema, preferences: preferences.optional() })

export function parseConfig(json: string): { rules: AutoGroupRule[]; preferences?: Partial<Preferences> } {
  return config.parse(JSON.parse(json))
}
