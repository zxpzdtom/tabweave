import { useState, useRef, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowsDownUp, Plus } from '@phosphor-icons/react'
import {
  closestCenter,
  DndContext,
  PointerSensor,
  KeyboardSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { SortableContext, verticalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { getRuleConditions } from '../lib/grouping'
import { type AutoGroupRule, type WindowSnapshot } from '../lib/types'
import { IosButton, IosSearchField } from '../components/options-ui'
import { type Settings } from './useSettings'
import { ConfirmDialog, type ConfirmAction } from './ConfirmDialog'
import { RuleRow } from './RuleRow'
import { RuleEditor } from './RuleEditor'
import StatusFilters from '../components/kit/StatusFilters'

const now = () => Date.now()
function createRule(name: string): AutoGroupRule {
  return {
    id: crypto.randomUUID(),
    name,
    enabled: true,
    target: 'url',
    mode: 'contains',
    pattern: '',
    conditions: [{ id: crypto.randomUUID(), target: 'url', mode: 'contains', pattern: '' }],
    groupTitle: '',
    color: 'blue',
    scope: 'currentWindow',
    createdAt: now(),
    updatedAt: now(),
  }
}

function getRuleSearchText(rule: AutoGroupRule) {
  return [
    rule.name,
    rule.groupTitle,
    rule.target,
    rule.mode,
    rule.pattern,
    String(rule.minTabs ?? ''),
    ...getRuleConditions(rule).flatMap((condition) => [condition.target, condition.mode, condition.pattern]),
  ]
    .join('\n')
    .toLowerCase()
}

function ruleMatchesQuery(rule: AutoGroupRule, normalizedQuery: string) {
  return !normalizedQuery || getRuleSearchText(rule).includes(normalizedQuery)
}

function ruleIdFromDnd(value: DragEndEvent['active']['id']) {
  return String(value)
}

const ruleCollisionDetection: CollisionDetection = (args) => {
  const pointerIntersections = pointerWithin(args)
  return pointerIntersections.length > 0 ? pointerIntersections : closestCenter(args)
}

export function RulesView({
  settings,
  windowSnapshot,
  onImport,
  exportRules,
  active,
}: {
  settings: Settings
  windowSnapshot: WindowSnapshot | null
  onImport: () => void
  exportRules: () => void
  active: boolean
}) {
  const { rules, t, change, setDragging } = settings
  const [detailOpen, setDetailOpen] = useState(false)
  const [confirmAction, setConfirmAction] = useState<Extract<ConfirmAction, { type: 'delete' | 'deleteMany' }> | null>(
    null,
  )
  const [selectedId, setSelectedId] = useState<string>('')
  const ruleSearchInputRef = useRef<HTMLInputElement>(null)
  const [draggingRuleId, setDraggingRuleId] = useState<string | null>(null)
  const lastOverRuleIdRef = useRef<string | null>(null)
  const [ruleQuery, setRuleQuery] = useState('')
  const [ruleVisibility, setRuleVisibility] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [batchMode, setBatchMode] = useState(false)
  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>([])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const normalizedRuleQuery = ruleQuery.trim().toLowerCase()

  const filteredRules = useMemo(() => {
    return rules.filter((rule) => {
      if (ruleVisibility === 'enabled' && !rule.enabled) return false
      if (ruleVisibility === 'disabled' && rule.enabled) return false
      return ruleMatchesQuery(rule, normalizedRuleQuery)
    })
  }, [normalizedRuleQuery, ruleVisibility, rules])

  const enabledRuleCount = useMemo(() => rules.filter((rule) => rule.enabled).length, [rules])
  const disabledRuleCount = rules.length - enabledRuleCount
  const visibleRuleIds = useMemo(() => filteredRules.map((rule) => rule.id), [filteredRules])
  const liveSelectedRuleIds = useMemo(
    () => selectedRuleIds.filter((id) => rules.some((rule) => rule.id === id)),
    [rules, selectedRuleIds],
  )
  const allVisibleSelected = visibleRuleIds.length > 0 && visibleRuleIds.every((id) => liveSelectedRuleIds.includes(id))

  const positions = new Map(rules.map((rule, index) => [rule.id, index]))
  const selectedRule = filteredRules.find((rule) => rule.id === selectedId) ?? filteredRules[0]

  function selectRule(id: string, focusName = false) {
    setSelectedId(id)
    setDetailOpen(true)
    requestAnimationFrame(() => {
      if (focusName) {
        const name = document.querySelector<HTMLInputElement>('#opt-rule-name')
        window.scrollTo(0, 0)
        name?.focus({ preventScroll: true })
        name?.select()
        return
      }
      const back = document.querySelector<HTMLElement>('.opt-back')
      if (back?.offsetWidth) {
        window.scrollTo(0, 0)
        back.focus({ preventScroll: true })
      }
    })
  }

  useEffect(() => {
    if (!active) return
    function focusSearch(event: KeyboardEvent) {
      const target = event.target
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]'))
        return
      if (target instanceof HTMLElement && target.matches('input,textarea,[contenteditable]')) return
      event.preventDefault()
      setDetailOpen(false)
      requestAnimationFrame(() => ruleSearchInputRef.current?.focus())
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [active])

  function editRule(next: AutoGroupRule) {
    // Keep the same input mounted while a rename or pattern edit stops matching a search.
    if (!ruleMatchesQuery(next, normalizedRuleQuery)) {
      setSelectedId(next.id)
      setRuleQuery('')
    }
    const updated = { ...next, updatedAt: Date.now() }
    change({ rules: rules.map((rule) => (rule.id === next.id ? updated : rule)) })
  }

  function addRule() {
    const rule = createRule(t.newRule)
    const next = [rule, ...rules]
    setRuleQuery('')
    setRuleVisibility('all')
    selectRule(rule.id, true)
    change({ rules: next })
  }

  function duplicateRule(rule: AutoGroupRule) {
    const copy: AutoGroupRule = {
      ...rule,
      id: crypto.randomUUID(),
      name: `${rule.name} ${t.duplicateSuffix}`,
      conditions: getRuleConditions(rule).map((condition) => ({ ...condition, id: crypto.randomUUID() })),
      createdAt: now(),
      updatedAt: now(),
    }
    setRuleQuery('')
    setRuleVisibility('all')
    selectRule(copy.id)
    change({ rules: [copy, ...rules] })
  }

  function removeRules(ids: string[]) {
    const idSet = new Set(ids)
    const next = rules.filter((rule) => !idSet.has(rule.id))
    if (next.length === rules.length) return
    setSelectedId((current) => (next.some((rule) => rule.id === current) ? current : (next[0]?.id ?? '')))
    setSelectedRuleIds((current) => current.filter((id) => !idSet.has(id)))
    change({ rules: next })
  }

  function mergeReorderedVisibleRules(sourceRules: AutoGroupRule[], nextVisibleRules: AutoGroupRule[]) {
    if (!normalizedRuleQuery && ruleVisibility === 'all') return nextVisibleRules
    const visibleQueue = [...nextVisibleRules]
    const visibleIds = new Set(nextVisibleRules.map((rule) => rule.id))
    return sourceRules.map((rule) => (visibleIds.has(rule.id) ? (visibleQueue.shift() ?? rule) : rule))
  }

  function reorderVisibleRules(sourceRules: AutoGroupRule[], draggedId: string, overId: string) {
    if (draggedId === overId) return sourceRules
    const visibleRules = sourceRules.filter((rule) => {
      if (ruleVisibility === 'enabled' && !rule.enabled) return false
      if (ruleVisibility === 'disabled' && rule.enabled) return false
      return ruleMatchesQuery(rule, normalizedRuleQuery)
    })
    const fromIndex = visibleRules.findIndex((rule) => rule.id === draggedId)
    const toIndex = visibleRules.findIndex((rule) => rule.id === overId)
    if (fromIndex < 0 || toIndex < 0) return sourceRules
    const nextVisibleRules = [...visibleRules]
    const [movedRule] = nextVisibleRules.splice(fromIndex, 1)
    nextVisibleRules.splice(toIndex, 0, movedRule)
    return mergeReorderedVisibleRules(sourceRules, nextVisibleRules)
  }

  function handleRuleDragStart(event: DragStartEvent) {
    const ruleId = ruleIdFromDnd(event.active.id)
    setDragging(true)
    lastOverRuleIdRef.current = ruleId
    setDraggingRuleId(ruleId)
  }

  function handleRuleDragOver(event: DragOverEvent) {
    const overId = event.over ? ruleIdFromDnd(event.over.id) : ''
    if (overId) lastOverRuleIdRef.current = overId
  }

  function handleRuleDragEnd(event: DragEndEvent) {
    const activeId = ruleIdFromDnd(event.active.id)
    const overId = event.over ? ruleIdFromDnd(event.over.id) : lastOverRuleIdRef.current
    lastOverRuleIdRef.current = null
    setDragging(false)
    setDraggingRuleId(null)
    if (!overId || activeId === overId) return

    const next = reorderVisibleRules(rules, activeId, overId)
    change({ rules: next })
  }

  function toggleVisibleSelection() {
    if (allVisibleSelected) {
      setSelectedRuleIds((current) => current.filter((id) => !visibleRuleIds.includes(id)))
    } else {
      setSelectedRuleIds((current) => [...new Set([...current, ...visibleRuleIds])])
    }
  }

  function invertVisibleSelection() {
    setSelectedRuleIds((current) => {
      const next = new Set(current)
      for (const id of visibleRuleIds) {
        if (next.has(id)) next.delete(id)
        else next.add(id)
      }
      return [...next]
    })
  }

  if (!active) return null
  return (
    <div
      data-detail={detailOpen && !!selectedRule}
      className="opt-rules grid grid-cols-[var(--ios-rule-list-w)_minmax(0,1fr)] items-start gap-5"
    >
      <div className="opt-rule-list sticky top-[var(--ios-shell-inset)] flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <IosSearchField
            id="opt-rule-search"
            inputRef={ruleSearchInputRef}
            label={t.searchRules}
            clearLabel={t.clearSearch}
            value={ruleQuery}
            onChange={setRuleQuery}
            shortcut="/"
          />
          <IosButton variant="tinted" size="sm" iconOnly onClick={addRule} aria-label={t.newRuleLabel}>
            <Plus size={15} weight="bold" />
          </IosButton>
          <IosButton
            variant="plain"
            size="xs"
            onClick={() => {
              setBatchMode((prev) => {
                if (prev) setSelectedRuleIds([])
                return !prev
              })
            }}
          >
            {batchMode ? t.doneLabel : t.selectLabel}
          </IosButton>
        </div>

        <StatusFilters
          size="sm"
          aria-label={t.filterRules}
          value={ruleVisibility}
          onValueChange={(next) => setRuleVisibility(next as 'all' | 'enabled' | 'disabled')}
          options={[
            { id: 'all', label: t.allLabel, count: rules.length },
            { id: 'enabled', label: t.activeLabel, count: enabledRuleCount },
            { id: 'disabled', label: t.inactiveLabel, count: disabledRuleCount },
          ]}
        />

        <AnimatePresence initial={false}>
          {batchMode && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <IosButton
                  variant="glass"
                  size="xs"
                  onClick={toggleVisibleSelection}
                  disabled={visibleRuleIds.length === 0}
                >
                  {allVisibleSelected ? t.clearVisibleRules : t.selectVisibleRules}
                </IosButton>
                <IosButton
                  variant="glass"
                  size="xs"
                  onClick={invertVisibleSelection}
                  disabled={visibleRuleIds.length === 0}
                >
                  {t.invertSelection}
                </IosButton>
                <IosButton
                  variant="destructive"
                  size="xs"
                  disabled={liveSelectedRuleIds.length === 0}
                  onClick={() => {
                    const targets = rules.filter((r) => liveSelectedRuleIds.includes(r.id))
                    if (targets.length > 0) setConfirmAction({ type: 'deleteMany', rules: targets })
                  }}
                >
                  {t.deleteSelected.replace('{count}', String(liveSelectedRuleIds.length))}
                </IosButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="ios-grouped-card flex min-h-0 flex-1 flex-col overflow-hidden p-1.5">
          <DndContext
            sensors={sensors}
            collisionDetection={ruleCollisionDetection}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragStart={handleRuleDragStart}
            onDragOver={handleRuleDragOver}
            onDragEnd={(event) => void handleRuleDragEnd(event)}
            onDragCancel={() => {
              lastOverRuleIdRef.current = null
              setDragging(false)
              setDraggingRuleId(null)
            }}
          >
            <SortableContext items={visibleRuleIds} strategy={verticalListSortingStrategy}>
              <ol className="soft-scrollbar min-h-0 flex-1 space-y-0.5 overflow-y-auto">
                {filteredRules.map((rule) => (
                  <RuleRow
                    key={rule.id}
                    rule={rule}
                    index={positions.get(rule.id)!}
                    selected={selectedRule?.id === rule.id}
                    dragging={draggingRuleId === rule.id}
                    batchMode={batchMode}
                    checked={liveSelectedRuleIds.includes(rule.id)}
                    searchQuery={ruleQuery.trim()}
                    dragHint={t.dragHint}
                    t={t}
                    onSelect={() => selectRule(rule.id)}
                    onToggleChecked={(checked) =>
                      setSelectedRuleIds((current) =>
                        checked ? [...new Set([...current, rule.id])] : current.filter((id) => id !== rule.id),
                      )
                    }
                  />
                ))}
                {filteredRules.length === 0 && (
                  <li className="list-none px-4 py-12 text-center text-[13px] text-[var(--ios-label-secondary)]">
                    {t.noRulesMatched}
                  </li>
                )}
              </ol>
            </SortableContext>
          </DndContext>
        </div>

        <div className="flex items-center justify-between px-1.5 text-[11.5px] text-[var(--ios-label-tertiary)]">
          <span className="inline-flex items-center gap-1">
            <ArrowsDownUp size={12} />
            {t.dragLabel}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onImport}
              className="font-medium text-[var(--ios-label-secondary)] transition-colors hover:text-[var(--ios-tint)]"
            >
              {t.importLabel}
            </button>
            <button
              type="button"
              onClick={exportRules}
              className="font-medium text-[var(--ios-label-secondary)] transition-colors hover:text-[var(--ios-tint)]"
            >
              {t.exportLabel}
            </button>
          </div>
        </div>
      </div>

      <div className="opt-inspector min-w-0 space-y-[var(--ios-section-gap)]" onFocus={() => setDetailOpen(true)}>
        <button
          type="button"
          className="opt-back text-[13px] font-semibold text-[var(--ios-tint)]"
          onClick={() => {
            setDetailOpen(false)
            requestAnimationFrame(() =>
              document.querySelector<HTMLButtonElement>('.opt-rule [aria-pressed=true]')?.focus(),
            )
          }}
        >
          ‹ {t.rulesPage}
        </button>
        {selectedRule ? (
          <RuleEditor
            key={selectedRule.id}
            selectedRule={selectedRule}
            selectedRuleIndex={positions.get(selectedRule.id)!}
            onEdit={editRule}
            settings={settings}
            windowSnapshot={windowSnapshot}
            duplicateRule={() => duplicateRule(selectedRule)}
            requestDelete={() => setConfirmAction({ type: 'delete', rule: selectedRule })}
          />
        ) : (
          <div className="ios-grouped-card grid min-h-[320px] place-items-center p-8 text-center">
            <div className="space-y-3">
              <p className="text-[14px] text-[var(--ios-label-secondary)]">
                {rules.length ? t.noRulesMatched : t.emptyRule}
              </p>
              <IosButton variant="filled" size="sm" onClick={addRule}>
                <Plus size={14} weight="bold" />
                {t.newRuleLabel}
              </IosButton>
            </div>
          </div>
        )}
      </div>
      {confirmAction && (
        <ConfirmDialog
          t={t}
          confirmAction={confirmAction}
          dismiss={() => setConfirmAction(null)}
          confirm={() => {
            const targets = confirmAction.type === 'delete' ? [confirmAction.rule] : confirmAction.rules
            setConfirmAction(null)
            setBatchMode(false)
            setSelectedRuleIds([])
            setDetailOpen(false)
            removeRules(targets.map((rule) => rule.id))
          }}
        />
      )}
    </div>
  )
}
