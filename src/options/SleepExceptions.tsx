import { useState } from 'react'
import { CaretDown, CaretRight, Globe, LinkSimple, Plus, ShieldCheck, TextT, X } from '@phosphor-icons/react'
import { IosButton, IosGroupedSection, IosInput, IosSegmented, IosTextarea } from '../components/options-ui'
import { matchesWhitelist } from '../lib/hibernation'
import { getDomain, isValidRegex } from '../lib/grouping'
import type { TabSnapshot, WindowSnapshot } from '../lib/types'
import { Modal } from './Modal'
import { OpenTabs } from './OpenTabs'
import {
  protectionFromLine,
  sameProtection,
  sleepValue,
  webAddress,
  windowTabs,
  type Protection,
  type SleepField,
} from './tabChoices'
import type { Settings } from './useSettings'

function AddProtection({
  t,
  protections,
  tabs,
  dismiss,
  add,
}: {
  t: Settings['t']
  protections: Protection[]
  tabs: TabSnapshot[]
  dismiss: () => void
  add: (field: SleepField, value: string) => void
}) {
  const [field, setField] = useState<SleepField>('domain')
  const [input, setInput] = useState('')
  const value = sleepValue(field, input)
  const invalid = input.trim() && (!value || (field === 'regex' && !isValidRegex(value)))
  const duplicate = protections.some((item) => sameProtection(item, { field, value }))
  const error = invalid ? (field === 'regex' ? t.invalidRegex : t.invalidSite) : duplicate ? t.alreadyProtected : ''
  const fields: Array<{ value: SleepField; label: string; hint: string; example: string }> = [
    { value: 'domain', label: t.siteLabel, hint: t.addSiteHelp, example: 'docs.google.com' },
    { value: 'url', label: t.addressLabel, hint: t.addUrlHelp, example: '/checkout' },
    { value: 'title', label: t.targetTitle, hint: t.addTitleHelp, example: t.titleExample },
    { value: 'regex', label: t.modeRegex, hint: t.addRegexHelp, example: 'meeting|upload' },
  ]
  // Avoid running user-authored regular expressions against every tab on each keystroke.
  const preview =
    value && !error && field !== 'regex' ? tabs.filter((tab) => matchesWhitelist(tab, field + ':' + value)) : null
  const current = fields.find((item) => item.value === field)!
  return (
    <Modal titleId="opt-add-protection-title" onDismiss={dismiss} className="opt-sleep-editor">
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3.5 pb-2">
        <h2 id="opt-add-protection-title" className="text-[15px] font-semibold">
          {t.manualProtection}
        </h2>
        <IosButton iconOnly aria-label={t.close} onClick={dismiss}>
          <X size={15} />
        </IosButton>
      </header>
      <form
        className="flex min-h-0 flex-col"
        onSubmit={(event) => {
          event.preventDefault()
          if (!value || error) return
          add(field, value)
          dismiss()
        }}
      >
        <div className="min-h-0 space-y-3 overflow-y-auto px-4 pt-1 pb-4">
          <IosSegmented
            size="xs"
            fullWidth
            ariaLabel={t.matchTarget}
            value={field}
            options={fields}
            onChange={setField}
          />
          <label htmlFor="opt-sleep-value" className="block text-[12.5px] leading-5 text-[var(--ios-label-secondary)]">
            {current.hint}
          </label>
          <IosInput
            id="opt-sleep-value"
            data-initial-focus
            aria-invalid={!!error}
            autoComplete="off"
            spellCheck={false}
            placeholder={current.example}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          {error ? (
            <p role="alert" className="text-xs text-[var(--ios-red)]">
              {error}
            </p>
          ) : (
            field === 'domain' &&
            value &&
            value !== input.trim() && (
              <p className="break-all text-xs text-[var(--ios-tint)]">
                {t.domainContains} · {value}
              </p>
            )
          )}
          {preview && (
            <div
              role="status"
              className="rounded-[10px] bg-[var(--ios-fill-quaternary)] px-3 py-2 text-xs leading-5 text-[var(--ios-label-secondary)]"
            >
              {preview.length ? t.matchesTabs.replace('{count}', String(preview.length)) : t.matchesLater}
              {preview.slice(0, 2).map((tab) => (
                <span className="block truncate text-[var(--ios-label)]" key={tab.id}>
                  {tab.title}
                </span>
              ))}
            </div>
          )}
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-[var(--ios-separator)] px-4 py-3">
          <IosButton onClick={dismiss}>{t.cancel}</IosButton>
          <IosButton type="submit" variant="filled" disabled={!value || !!error}>
            {t.protectAdd}
          </IosButton>
        </footer>
      </form>
    </Modal>
  )
}

export function SleepExceptions({ settings, snapshot }: { settings: Settings; snapshot: WindowSnapshot | null }) {
  const { preferences, updatePreferences, t } = settings
  const raw = preferences.hibernateWhitelist
  const lines = raw.split('\n')
  const entries = lines.flatMap((line, index) => (line.trim() ? [{ ...protectionFromLine(line), index }] : []))
  const [mode, setMode] = useState<'domain' | 'url'>('domain')
  const [manual, setManual] = useState(false)
  const [advanced, setAdvanced] = useState(false)
  const tabs = windowTabs(snapshot).filter((tab) => webAddress(tab.url))
  const domains = new Set(entries.filter((entry) => entry.field === 'domain').map((entry) => entry.value.toLowerCase()))
  const addresses = new Set(entries.filter((entry) => entry.field === 'url').map((entry) => entry.value.toLowerCase()))
  const labels = {
    domain: t.domainContains,
    url: t.urlContains,
    title: t.titleContains,
    regex: t.modeRegex,
    keyword: t.keyword,
  }
  const valueFor = (tab: TabSnapshot) => (mode === 'domain' ? getDomain(tab.url) : webAddress(tab.url)!)
  const save = (hibernateWhitelist: string) => updatePreferences({ hibernateWhitelist })
  function add(field: SleepField, value: string) {
    if (!value || entries.some((item) => sameProtection(item, { field, value }))) return
    save((raw.trim() ? raw.trimEnd() + '\n' : '') + field + ':' + value)
  }
  return (
    <IosGroupedSection
      header={t.hibernateWhitelist}
      headerAction={
        <IosButton size="xs" variant="tinted" onClick={() => setManual(true)}>
          <Plus size={13} weight="bold" />
          {t.manualAdd}
        </IosButton>
      }
    >
      <div className="opt-protected">
        <div className="flex items-center gap-2 text-[12.5px] leading-5 text-[var(--ios-label-secondary)]">
          <ShieldCheck size={18} className="shrink-0 text-[var(--ios-tint)]" weight="duotone" />
          {t.hibernateWhitelistDesc}
        </div>
        {entries.length > 0 && (
          <div className="opt-protected-items">
            {entries.map(({ field, value, index }) => {
              const label = labels[field]
              const bad = field === 'regex' && !isValidRegex(value)
              const Icon = field === 'domain' ? Globe : field === 'url' ? LinkSimple : TextT
              return (
                <span
                  key={index}
                  className="opt-protected-item"
                  title={label + ' · ' + value}
                  data-invalid={bad || undefined}
                >
                  <Icon aria-hidden size={14} />
                  <span className="shrink-0 text-[11px]">{label}</span>
                  <span className="min-w-0 truncate font-medium">{value}</span>
                  <button
                    type="button"
                    aria-label={t.removeProtection.replace('{name}', label + ' ' + value)}
                    onClick={() => save(lines.filter((_, i) => i !== index).join('\n'))}
                  >
                    <X size={12} weight="bold" />
                  </button>
                </span>
              )
            })}
          </div>
        )}
        {entries.some((entry) => entry.field === 'regex' && !isValidRegex(entry.value)) && (
          <p role="alert" className="mt-2 text-xs text-[var(--ios-red)]">
            {t.invalidProtection}
          </p>
        )}
      </div>
      <div className="opt-protect-tabs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold">
            {t.addOpenTabs}{' '}
            <span className="ml-1 text-xs font-medium tabular-nums text-[var(--ios-label-tertiary)]">
              {tabs.length}
            </span>
          </h3>
          <IosSegmented
            size="xs"
            ariaLabel={t.protectionScope}
            options={[
              { value: 'domain', label: t.bySite },
              { value: 'url', label: t.byUrl },
            ]}
            value={mode}
            onChange={setMode}
          />
        </div>
        <OpenTabs
          t={t}
          tabs={tabs}
          action={t.protectAdd}
          empty={t.noWebTabs}
          tools={
            <p className="text-xs leading-5 text-[var(--ios-label-secondary)]">
              {mode === 'domain' ? t.bySiteHelp : t.byUrlHelp}
            </p>
          }
          describe={(tab) => {
            const detail = valueFor(tab)
            const siteAdded = domains.has(getDomain(tab.url))
            const added = mode === 'domain' ? siteAdded : addresses.has(detail.toLowerCase())
            return { detail, added, covered: !added && siteAdded }
          }}
          choose={(tab) => add(mode, valueFor(tab))}
        />
      </div>
      <div className="opt-protect-advanced">
        <button
          type="button"
          aria-expanded={advanced}
          aria-controls="opt-sleep-advanced"
          onClick={() => setAdvanced(!advanced)}
        >
          {advanced ? <CaretDown size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}
          {t.advancedProtection}
        </button>
        <div hidden={!advanced} id="opt-sleep-advanced" className="space-y-2 pb-4">
          <p className="text-xs leading-5 text-[var(--ios-label-secondary)]">{t.rawProtectionHelp}</p>
          <IosTextarea
            id="opt-hibernate-whitelist"
            name="hibernateWhitelist"
            aria-label={t.advancedProtection}
            mono
            rows={5}
            value={raw}
            onChange={(event) => save(event.target.value)}
            placeholder={'domain:docs.google.com\nurl:/checkout\ntitle:' + t.titleExample + '\nregex:meeting|upload'}
          />
        </div>
      </div>
      {manual && <AddProtection t={t} tabs={tabs} protections={entries} add={add} dismiss={() => setManual(false)} />}
    </IosGroupedSection>
  )
}
