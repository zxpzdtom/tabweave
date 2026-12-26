import { memo, useRef, useState, type KeyboardEvent } from 'react'
import { CaretDown, Check, MagnifyingGlass, X } from '@phosphor-icons/react'
import { IosSearchField, IosSegmented } from '../components/options-ui'
import { automaticRuleIcon, resolveRuleIcon } from '../lib/rule-icons'
import {
  ICON_CATEGORIES,
  CATEGORY_KEYS,
  RULE_ICONS,
  filterRuleIcons,
  isRuleIconKey,
  type IconCategory,
  type RuleIconKey,
} from '../lib/rule-icon-catalog'
import type { AutoGroupRule } from '../lib/types'
import { Modal } from './Modal'
import { RuleGlyph } from './RuleGlyph'
import type { Settings } from './useSettings'

export const RuleIcon = memo(function RuleIcon({ rule }: { rule: AutoGroupRule }) {
  const { key, initial } = resolveRuleIcon(rule)
  return (
    <span aria-hidden="true" className="opt-rule-icon" data-icon={key}>
      {initial ?? <RuleGlyph name={key} size={18} weight="duotone" />}
    </span>
  )
})

// Arrow keys move focus without applying the choice. Enter and Space use the native button action.
function navigateIcons(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  const grid = event.currentTarget
  const items = [...grid.querySelectorAll('button')]
  const index = items.findIndex((item) => item === event.target)
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  const next = new Map([
    ['ArrowRight', index + 1],
    ['ArrowLeft', index - 1],
    ['ArrowDown', index + columns],
    ['ArrowUp', index - columns],
    ['Home', 0],
    ['End', items.length - 1],
  ]).get(event.key)
  if (next === undefined) return
  event.preventDefault()
  items[next]?.focus()
}

type PickerProps = {
  rule: AutoGroupRule
  language: 'zh' | 'en'
  t: Settings['t']
  onChange: (icon?: RuleIconKey) => void
}

export function RuleIconPicker({ rule, language, t, onChange }: PickerProps) {
  const [open, setOpen] = useState(false)
  const { key: selected, initial } = resolveRuleIcon(rule)
  const label = initial ?? RULE_ICONS[selected][language]
  const description = isRuleIconKey(rule.icon) ? label : `${t.autoIcon} · ${label}`

  return (
    <>
      <button
        type="button"
        className="opt-stack opt-icon-trigger"
        aria-label={t.changeRuleIcon}
        aria-description={description}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-icon={selected}
        title={`${t.changeRuleIcon} · ${description}`}
        onClick={() => setOpen(true)}
      >
        {initial ? (
          <strong aria-hidden>{initial}</strong>
        ) : (
          <RuleGlyph key={selected} name={selected} size={30} weight="bold" />
        )}
        <span aria-hidden="true">
          <CaretDown size={11} weight="bold" />
        </span>
      </button>
      {open && (
        <Modal titleId="rule-icon-title" className="opt-icon-dialog" onDismiss={() => setOpen(false)}>
          <IconChooser
            rule={rule}
            language={language}
            t={t}
            onClose={() => setOpen(false)}
            onChange={(key) => {
              setOpen(false)
              onChange(key)
            }}
          />
        </Modal>
      )}
    </>
  )
}

type Filter = IconCategory | 'all'

function IconChooser({ rule, language, t, onChange, onClose }: PickerProps & { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Filter>('all')
  const manual = isRuleIconKey(rule.icon) ? rule.icon : undefined
  const [focused, setFocused] = useState(manual)
  const search = useRef<HTMLInputElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const automatic = automaticRuleIcon(rule)
  const keys = filterRuleIcons(query, category)
  const tabStop = focused && keys.includes(focused) ? focused : keys[0]
  const options = [
    { value: 'all' as const, label: t.allLabel },
    ...CATEGORY_KEYS.map((value) => ({ value, label: ICON_CATEGORIES[value][language] })),
  ]

  function searchKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !keys.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      grid.current?.querySelector('button')?.focus()
    } else if (event.key === 'Enter' && query.trim()) {
      event.preventDefault()
      onChange(keys[0])
    }
  }

  return (
    <>
      <header>
        <h2 id="rule-icon-title">
          {t.ruleIconTitle} <span aria-live="polite">{keys.length}</span>
        </h2>
        <button type="button" aria-label={t.close} onClick={onClose}>
          <X size={15} weight="bold" />
        </button>
      </header>
      <div className="opt-icon-filters">
        <button type="button" className="opt-icon-auto" aria-pressed={!manual} onClick={() => onChange()}>
          <span aria-hidden="true" className="opt-rule-icon">
            {automatic.initial ?? <RuleGlyph name={automatic.key} size={24} weight="duotone" />}
          </span>
          <span className="min-w-0">
            <strong>
              {t.autoIcon} · {automatic.initial ?? RULE_ICONS[automatic.key][language]}
            </strong>
            <small>{t.autoIconHelp}</small>
          </span>
          {!manual && <Check size={17} weight="bold" aria-hidden />}
        </button>
        <div className="flex gap-2">
          <IosSearchField
            id="opt-icon-search"
            label={t.iconSearch}
            clearLabel={t.clearSearch}
            value={query}
            onChange={setQuery}
            inputRef={search}
            initialFocus={!manual}
            onKeyDown={searchKeys}
          />
          <select
            aria-label={t.iconCategory}
            className="ios-input"
            value={category}
            onChange={(event) => setCategory(event.target.value as Filter)}
          >
            {options.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <IosSegmented
          size="xs"
          className="opt-icon-categories"
          ariaLabel={t.iconCategory}
          fullWidth
          value={category}
          options={options}
          onChange={setCategory}
        />
      </div>
      <div key={category + ':' + query} className="opt-icon-scroll soft-scrollbar">
        {keys.length ? (
          <div ref={grid} className="opt-icon-grid" role="group" aria-label={t.manualIcon} onKeyDown={navigateIcons}>
            {keys.map((key) => {
              const active = manual === key
              return (
                <button
                  key={key}
                  type="button"
                  data-icon={key}
                  tabIndex={tabStop === key ? 0 : -1}
                  data-initial-focus={active || undefined}
                  aria-pressed={active}
                  onFocus={() => setFocused(key)}
                  onClick={() => onChange(key)}
                >
                  <RuleGlyph name={key} size={24} weight={active ? 'fill' : 'duotone'} />
                  <span>{RULE_ICONS[key][language]}</span>
                  {active && <Check className="opt-icon-check" size={12} weight="bold" aria-hidden />}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="opt-icon-empty">
            <MagnifyingGlass size={28} weight="duotone" aria-hidden />
            <span role="status">{t.noIcons}</span>
            <button
              type="button"
              onClick={() => {
                setCategory('all')
                setQuery('')
                search.current?.focus()
              }}
            >
              {t.resetIconFilters}
            </button>
          </div>
        )}
      </div>
    </>
  )
}
