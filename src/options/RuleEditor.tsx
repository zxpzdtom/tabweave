import { useState, useMemo } from 'react'
import { Check, CheckCircle, Copy, Browsers, PencilSimple, Plus, Trash, WarningCircle } from '@phosphor-icons/react'
import { GROUP_COLORS } from '../lib/constants'
import { getRuleConditions, getRuleMinimumTabs, isValidRegex } from '../lib/grouping'
import {
  type AutoGroupRule,
  type MatchMode,
  type MatchTarget,
  type RuleCondition,
  type WindowSnapshot,
  type TabSnapshot,
} from '../lib/types'
import { CHROME_GROUP_SWATCH, ruleStyle } from '../lib/options-colors'
import { TabPicker } from './OpenTabs'
import { appendPattern, tabPattern, tabValue, windowTabs } from './tabChoices'
import { choiceKeys } from './choiceKeys'
import { RuleIconPicker } from './RuleIcon'
import { resolveLanguage } from '../lib/i18n'
import {
  ChromeGroupPill,
  IosButton,
  IosFieldLabel,
  IosGroupedSection,
  IosInput,
  IosStepper,
  IosSegmented,
  IosSwitch,
  IosTextarea,
} from '../components/options-ui'
import { type Settings } from './useSettings'
import { MatchPreview } from './MatchPreview'
import { emptySample, getRulePreview, previewAddress, type PreviewSample } from './rulePreview'

export function RuleEditor({
  settings,
  selectedRule,
  selectedRuleIndex,
  onEdit,
  duplicateRule,
  requestDelete,
  windowSnapshot,
}: {
  settings: Settings
  selectedRule: AutoGroupRule
  selectedRuleIndex: number
  onEdit: (rule: AutoGroupRule) => void
  duplicateRule: () => void
  requestDelete: () => void
  windowSnapshot: WindowSnapshot | null
}) {
  const { preferences, t } = settings
  const isZh = resolveLanguage(preferences.languageMode) === 'zh'
  const [sample, setSample] = useState<PreviewSample>(emptySample)
  const [picker, setPicker] = useState<{ conditionId?: string }>()
  const defaultMinTabs = getRuleMinimumTabs({ ...selectedRule, minTabs: undefined }, preferences.groupMinTabs)

  function updateRule(patch: Partial<AutoGroupRule>) {
    if (Object.entries(patch).every(([key, value]) => selectedRule[key as keyof AutoGroupRule] === value)) return
    onEdit({ ...selectedRule, ...patch })
  }

  function saveRuleConditions(conditions: RuleCondition[]) {
    const [first] = conditions
    if (first) updateRule({ conditions, target: first.target, mode: first.mode, pattern: first.pattern })
  }

  function updateCondition(conditionId: string, patch: Partial<RuleCondition>) {
    const conditions = getRuleConditions(selectedRule).map((condition) =>
      condition.id === conditionId ? { ...condition, ...patch } : condition,
    )
    saveRuleConditions(conditions)
  }

  function addCondition() {
    const conditions = [
      ...getRuleConditions(selectedRule),
      { id: crypto.randomUUID(), target: 'url' as const, mode: 'contains' as const, pattern: '' },
    ]
    saveRuleConditions(conditions)
  }

  function removeCondition(conditionId: string) {
    const conditions = getRuleConditions(selectedRule).filter((condition) => condition.id !== conditionId)
    if (conditions.length === 0) return
    saveRuleConditions(conditions)
  }

  const targetSegments: Array<{ value: MatchTarget; label: string; title: string }> = [
    { value: 'url', label: t.targetUrl, title: t.targetUrlDesc },
    { value: 'title', label: t.targetTitle, title: t.targetTitleDesc },
    { value: 'domain', label: t.targetDomain, title: t.targetDomainDesc },
  ]

  const modeSegments: Array<{ value: MatchMode; label: string; title: string }> = [
    { value: 'contains', label: t.modeContains, title: t.modeContainsDesc },
    { value: 'equals', label: t.modeEquals, title: t.modeEqualsDesc },
    { value: 'regex', label: t.modeRegex, title: t.modeRegexDesc },
  ]

  const activeConditions = getRuleConditions(selectedRule)
  const preview = getRulePreview(activeConditions, sample)
  const regexInvalid = activeConditions.some(
    (condition) => condition.mode === 'regex' && !isValidRegex(condition.pattern),
  )
  const sampleTabs = useMemo(() => windowTabs(windowSnapshot), [windowSnapshot])
  const picking = activeConditions.find((condition) => condition.id === picker?.conditionId)
  const helpText = (condition: RuleCondition) => {
    if (condition.target === 'domain') return t.useDomainHint
    if (condition.target === 'title') return t.useTitleHint
    return condition.mode === 'equals' ? t.exactUrlHint : t.useUrlHint
  }
  const fieldHints = { url: t.addressPatternHint, domain: t.domainPatternHint, title: t.titlePatternHint }
  function selectTab(tab: TabSnapshot) {
    if (picking) {
      const pattern = appendPattern(picking.pattern, tabPattern(picking, tab), picking.mode === 'regex')
      updateCondition(picking.id, { pattern })
    }
    setSample(tab)
    setPicker(undefined)
  }

  return (
    <>
      <div style={ruleStyle(selectedRule)} className="opt-identity ios-grouped-card px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-5">
            <RuleIconPicker
              rule={selectedRule}
              language={resolveLanguage(preferences.languageMode)}
              t={t}
              onChange={(icon) => updateRule({ icon })}
            />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <ChromeGroupPill
                  title={selectedRule.groupTitle}
                  color={selectedRule.color}
                  fallbackLabel={t.unnamedGroup}
                />
                <span className="opt-priority text-[11.5px] font-medium tabular-nums text-[var(--ios-label-tertiary)]">
                  {t.priorityLabel.replace('{index}', String(selectedRuleIndex + 1))}
                </span>
              </div>
              <label className="opt-rule-name" title={t.ruleName}>
                <input
                  id="opt-rule-name"
                  name="ruleName"
                  aria-label={t.ruleName}
                  value={selectedRule.name}
                  onChange={(event) => void updateRule({ name: event.target.value })}
                  placeholder={t.ruleNameHint}
                  className="min-w-0 rounded-[9px] bg-transparent px-2 py-1 text-[20px] font-bold leading-[1.25] tracking-[-0.025em] text-[var(--ios-label)] outline-none transition-colors hover:bg-[var(--ios-fill-quaternary)] focus:bg-[var(--ios-bg-input-focus)] focus:ring-2 focus:ring-[var(--ios-tint-ring)]"
                />
                <PencilSimple aria-hidden size={15} className="shrink-0 text-[var(--ios-label-tertiary)]" />
              </label>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[12px] font-medium text-[var(--ios-label-secondary)]">
              {selectedRule.enabled ? t.activeLabel : t.inactiveLabel}
            </span>
            <IosSwitch
              checked={selectedRule.enabled}
              ariaLabel={selectedRule.name || t.untitled}
              onChange={(enabled) => void updateRule({ enabled })}
            />
            <span aria-hidden="true" className="mx-1 h-4 w-[0.5px] bg-[var(--ios-separator)]" />
            <IosButton
              variant="glass"
              size="sm"
              iconOnly
              title={t.copyRule}
              aria-label={t.copyRule}
              onClick={duplicateRule}
            >
              <Copy size={14} />
            </IosButton>
            <IosButton
              variant="glass"
              size="sm"
              iconOnly
              title={t.deleteRule}
              aria-label={t.deleteRule}
              onClick={requestDelete}
              className="hover:bg-[var(--ios-red-soft)] hover:text-[var(--ios-red)]"
            >
              <Trash size={14} />
            </IosButton>
          </div>
        </div>
      </div>

      <IosGroupedSection header={t.targetGroupLabel} footer={t.ruleMinTabsDesc}>
        <div className="space-y-4 p-4">
          <div className="opt-rule-fields grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3.5">
            <div className="space-y-1.5">
              <IosFieldLabel htmlFor="opt-rule-group-title">{t.groupNameLabel}</IosFieldLabel>
              <IosInput
                id="opt-rule-group-title"
                name="groupTitle"
                value={selectedRule.groupTitle}
                onChange={(event) => void updateRule({ groupTitle: event.target.value })}
                placeholder={t.groupNameHint}
              />
            </div>
            <IosStepper
              optional
              id="opt-rule-min-tabs"
              decrease={t.decrease}
              increase={t.increase}
              ariaLabel={t.ruleMinTabs}
              value={selectedRule.minTabs}
              fallbackValue={defaultMinTabs}
              min={1}
              max={30}
              unit={t.tabUnit}
              clearLabel={t.restoreThreshold}
              defaultLabel={t.thresholdDefault}
              onCommit={(minTabs) => updateRule({ minTabs })}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ios-separator)] pt-3.5">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-medium text-[var(--ios-label-secondary)]">{t.groupColorLabel}</span>
              <span className="text-[11.5px] text-[var(--ios-label-tertiary)]">
                {isZh
                  ? CHROME_GROUP_SWATCH[selectedRule.color].labelZh
                  : CHROME_GROUP_SWATCH[selectedRule.color].labelEn}
              </span>
            </div>
            <div
              role="group"
              aria-label={t.groupColorLabel}
              onKeyDown={choiceKeys}
              className="opt-swatches flex flex-wrap items-center gap-2.5"
            >
              {GROUP_COLORS.map((color) => {
                const swatch = CHROME_GROUP_SWATCH[color]
                const active = selectedRule.color === color
                return (
                  <button
                    key={color}
                    type="button"
                    title={isZh ? swatch.labelZh : swatch.labelEn}
                    aria-label={isZh ? swatch.labelZh : swatch.labelEn}
                    aria-pressed={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => void updateRule({ color })}
                    style={{
                      backgroundColor: swatch.dot,
                      boxShadow: active
                        ? `0 0 0 2px var(--ios-bg-card), 0 0 0 4px ${swatch.dot}`
                        : 'inset 0 0 0 1px rgba(0,0,0,0.08)',
                    }}
                    className="opt-swatch grid h-[24px] w-[24px] place-items-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ios-tint)]"
                  >
                    {active && <Check size={13} weight="bold" className="text-white" />}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </IosGroupedSection>

      <IosGroupedSection
        header={t.conditions}
        headerAction={
          <IosButton variant="tinted" size="xs" onClick={addCondition}>
            <Plus size={12} weight="bold" />
            {t.addCondition}
          </IosButton>
        }
        footer={
          <div className="space-y-1">
            <div>{t.patternHint}</div>
            {regexInvalid && (
              <div className="flex items-center gap-1.5 font-medium text-[var(--ios-red)]">
                <WarningCircle size={14} weight="fill" />
                <span>{t.invalidRegex}</span>
              </div>
            )}
          </div>
        }
      >
        <div className="p-4">
          {activeConditions.map((condition, index) => {
            const condRegexBad = condition.mode === 'regex' && !isValidRegex(condition.pattern)
            const condMatched = preview.match?.index === index
            return (
              <div key={condition.id}>
                {index > 0 && (
                  <div className="my-3.5 flex items-center gap-3">
                    <span className="h-[0.5px] flex-1 bg-[var(--ios-separator)]" />
                    <span className="rounded-full bg-[var(--ios-fill-tertiary)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ios-label-secondary)]">
                      {t.orLabel}
                    </span>
                    <span className="h-[0.5px] flex-1 bg-[var(--ios-separator)]" />
                  </div>
                )}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-[12px] font-semibold tabular-nums text-[var(--ios-label-secondary)]">
                      {t.conditionLabel.replace('{index}', String(index + 1))}
                    </span>
                    <IosSegmented<MatchTarget>
                      size="xs"
                      ariaLabel={t.matchTarget}
                      value={condition.target}
                      options={targetSegments}
                      onChange={(target) => updateCondition(condition.id, { target })}
                    />
                    <IosSegmented<MatchMode>
                      size="xs"
                      ariaLabel={t.matchMode}
                      value={condition.mode}
                      options={modeSegments}
                      onChange={(mode) => updateCondition(condition.id, { mode })}
                    />
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      {sampleTabs.length > 0 && (
                        <IosButton size="xs" variant="tinted" onClick={() => setPicker({ conditionId: condition.id })}>
                          <Browsers size={14} />
                          {t.pickCondition}
                        </IosButton>
                      )}
                      {condMatched && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ios-green-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--ios-green-text)]">
                          <CheckCircle size={13} weight="fill" />
                          {t.matched}
                        </span>
                      )}
                      {activeConditions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCondition(condition.id)}
                          aria-label={t.delete}
                          className="relative grid h-7 w-7 place-items-center rounded-full text-[var(--ios-label-tertiary)] transition-colors hover:bg-[var(--ios-red-soft)] hover:text-[var(--ios-red)] active:scale-[0.96] after:absolute after:-inset-1 after:content-['']"
                        >
                          <Trash size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <IosTextarea
                    id={`opt-condition-${condition.id}`}
                    name={`condition-${index + 1}`}
                    aria-label={`${t.matchPattern} #${index + 1}`}
                    aria-invalid={condRegexBad}
                    mono
                    rows={Math.min(5, Math.max(2, condition.pattern.split('\n').length))}
                    value={condition.pattern}
                    onChange={(event) => updateCondition(condition.id, { pattern: event.target.value })}
                    placeholder={
                      condition.mode === 'regex'
                        ? t.regexPatternHint
                        : condition.mode === 'equals'
                          ? t.exactPatternHint
                          : fieldHints[condition.target]
                    }
                    className={condRegexBad ? 'border-[var(--ios-red)]' : ''}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </IosGroupedSection>

      <MatchPreview
        t={t}
        groupTitle={selectedRule.groupTitle}
        sample={sample}
        preview={preview}
        tabs={sampleTabs}
        onChange={setSample}
        onBrowse={() => setPicker({})}
      />
      {picker && (picking || !picker.conditionId) && (
        <TabPicker
          t={t}
          title={picking ? t.pickCondition : t.pickSample}
          hint={
            picking
              ? [helpText(picking), picking.mode === 'regex' ? t.useRegexHint : ''].join(' ').trim()
              : t.sampleHint
          }
          tabs={sampleTabs}
          action={picking ? t.protectAdd : t.useSample}
          dismiss={() => setPicker(undefined)}
          choose={selectTab}
          describe={(tab) => {
            if (!picking) return { detail: previewAddress(tab.url) || tab.title }
            const value = tabValue(picking, tab)
            return {
              detail: picking.target === 'title' && value ? previewAddress(tab.url) || value : value,
              added:
                appendPattern(picking.pattern, tabPattern(picking, tab), picking.mode === 'regex') === picking.pattern,
            }
          }}
        />
      )}
    </>
  )
}
