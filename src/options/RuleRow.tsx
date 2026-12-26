import { ruleStyle } from '../lib/options-colors'
import { DotsSixVertical } from '@phosphor-icons/react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { getRuleConditions } from '../lib/grouping'
import { type AutoGroupRule } from '../lib/types'
import { RuleIcon } from './RuleIcon'
import { type Settings } from './useSettings'
import HighlightText from '../components/kit/HighlightText'

function summarizeRulePattern(rule: AutoGroupRule, t: Settings['t'], search: string) {
  const conditions = getRuleConditions(rule)
  const first = conditions[0]
  if (search) {
    const term = search.toLowerCase()
    const match = conditions.find((item) => item.pattern.toLowerCase().includes(term))
    if (match) {
      const index = match.pattern.toLowerCase().indexOf(term)
      return (index > 6 ? '…' : '') + match.pattern.slice(Math.max(0, index - 6))
    }
  }
  if (conditions.length > 1) return t.conditionCount.replace('{count}', String(conditions.length))
  if (first.mode === 'regex') {
    const target = { url: t.targetUrl, title: t.targetTitle, domain: t.targetDomain }[first.target]
    return `${target} ${t.modeRegex}`
  }
  return first.pattern.split('\n').find((line) => line.trim()) || '—'
}

export function RuleRow({
  rule,
  index,
  selected,
  dragging,
  batchMode,
  checked,
  searchQuery,
  dragHint,
  t,
  onSelect,
  onToggleChecked,
}: {
  rule: AutoGroupRule
  index: number
  selected: boolean
  dragging: boolean
  batchMode: boolean
  checked: boolean
  searchQuery: string
  dragHint: string
  t: Settings['t']
  onSelect: () => void
  onToggleChecked: (checked: boolean) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: rule.id })
  const isLifted = dragging || isDragging
  const patternSnippet = summarizeRulePattern(rule, t, searchQuery)

  return (
    <li
      ref={setNodeRef}
      data-selected={selected}
      onClick={onSelect}
      style={{
        ...ruleStyle(rule),
        transform: CSS.Transform.toString(transform),
        transition,
        backgroundColor: isLifted ? 'var(--ios-bg-elevated)' : undefined,
        boxShadow: isLifted ? 'var(--ios-popover-shadow)' : undefined,
      }}
      className={`opt-rule group relative flex list-none cursor-pointer select-none items-center gap-2 rounded-[10px] px-2 py-2.5 transition-colors duration-100 ${
        selected ? '' : 'hover:bg-[var(--ios-fill-quaternary)]'
      } ${!rule.enabled ? 'opacity-75' : ''} ${isLifted ? 'z-30 opacity-100' : ''}`}
    >
      {batchMode ? (
        <input
          id={`opt-rule-check-${rule.id}`}
          name={`ruleCheck-${rule.id}`}
          type="checkbox"
          checked={checked}
          onChange={(event) => onToggleChecked(event.target.checked)}
          onClick={(event) => event.stopPropagation()}
          aria-label={rule.name || t.untitled}
          className="relative h-4 w-4 shrink-0 cursor-pointer rounded accent-[var(--ios-tint)]"
        />
      ) : (
        <button
          type="button"
          title={dragHint}
          aria-label={`${dragHint} · ${rule.name || t.untitled}`}
          onClick={(event) => event.stopPropagation()}
          className="relative grid h-6 w-3.5 shrink-0 cursor-grab place-items-center text-[var(--ios-label-tertiary)] opacity-60 transition-opacity focus-visible:opacity-100 group-hover:opacity-90 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <DotsSixVertical size={13} weight="bold" />
        </button>
      )}

      <RuleIcon rule={rule} />

      <button
        type="button"
        aria-label={t.selectRule.replace('{name}', rule.name || t.untitled)}
        aria-pressed={selected}
        className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ios-tint)]"
      >
        <div className="flex items-center gap-1.5">
          <span
            className={`truncate text-[13.5px] leading-[1.3] ${
              selected ? 'font-semibold text-[var(--ios-label)]' : 'font-medium text-[var(--ios-label)]'
            }`}
          >
            {searchQuery ? (
              <HighlightText text={rule.name || t.untitled} highlight={searchQuery} />
            ) : (
              rule.name || t.untitled
            )}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-1 text-[11px] leading-[1.3] text-[var(--ios-label-secondary)]">
          <span className="max-w-[55%] shrink-0 truncate font-medium">
            {searchQuery ? (
              <HighlightText text={rule.groupTitle || '—'} highlight={searchQuery} />
            ) : (
              rule.groupTitle || '—'
            )}
          </span>
          <span aria-hidden="true" className="text-[var(--ios-label-tertiary)]">
            ·
          </span>
          <span className="truncate text-[var(--ios-label-tertiary)]">
            {searchQuery ? <HighlightText text={patternSnippet} highlight={searchQuery} /> : patternSnippet}
          </span>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1.5">
        {!rule.enabled && (
          <span className="rounded-full bg-[var(--ios-fill-tertiary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ios-label-secondary)]">
            {t.inactiveShort}
          </span>
        )}
        <span className="opt-rank min-w-[18px] text-right text-[11px] font-medium tabular-nums text-[var(--ios-label-tertiary)]">
          #{index + 1}
        </span>
      </div>
    </li>
  )
}
