import { CheckCircle, X } from '@phosphor-icons/react'
import { IosButton, IosGroupedSection, IosInput } from '../components/options-ui'
import type { TabSnapshot } from '../lib/types'
import { TabLabel } from './OpenTabs'
import { emptySample, previewAddress, type getRulePreview, type PreviewSample } from './rulePreview'
import type { Settings } from './useSettings'

type Preview = ReturnType<typeof getRulePreview>

export function MatchPreview({
  t,
  groupTitle,
  sample,
  preview,
  tabs,
  onChange,
  onBrowse,
}: {
  t: Settings['t']
  groupTitle: string
  sample: PreviewSample
  preview: Preview
  tabs: TabSnapshot[]
  onChange: (sample: PreviewSample) => void
  onBrowse: () => void
}) {
  const { byAddress, byTitle, domain, targets, hasInput, match } = preview
  const labels = { url: t.targetUrl, domain: t.targetDomain, title: t.targetTitle }
  const domainOnly = !targets.has('url') && targets.has('domain')
  const address = domainOnly && sample.id !== undefined && domain ? domain : sample.url
  const selected = tabs.find((tab) => tab.id === sample.id && tab.url === sample.url && tab.title === sample.title)
  const quickTabs = tabs.slice(0, 4)
  if (selected && !quickTabs.includes(selected)) quickTabs[3] = selected

  function edit(field: 'url' | 'title', value: string) {
    // A manual sample must not match a different tab's auto-filled companion field.
    const base = sample.id === undefined ? sample : emptySample
    onChange({ ...base, [field]: value })
  }

  return (
    <IosGroupedSection
      className="opt-match-preview"
      header={t.matchTest}
      headerAction={
        <div className="flex min-h-7 items-center gap-1.5 text-[11.5px] font-medium text-[var(--ios-label-secondary)]">
          <div role="status" className="flex min-w-0">
            {match ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--ios-green-soft)] px-2.5 py-1 text-[var(--ios-green-text)]">
                <CheckCircle size={14} weight="fill" className="shrink-0" aria-hidden />
                <span className="shrink-0">
                  {t.matchedCondition.replace('{index}', String(match.index + 1))} · {labels[match.target]}
                </span>
                {match.fragment && (
                  <mark
                    className="tw-opt-mono max-w-32 truncate rounded bg-[var(--ios-highlight-bg)] px-1 text-[var(--ios-label)]"
                    title={match.fragment}
                  >
                    {match.fragment}
                  </mark>
                )}
                {groupTitle && (
                  <span className="truncate" title={groupTitle}>
                    → {groupTitle}
                  </span>
                )}
              </span>
            ) : hasInput ? (
              t.notMatched
            ) : tabs.length ? (
              t.sampleChoose
            ) : (
              t.matchTestIdle
            )}
          </div>
          {((byAddress && sample.url) || (byTitle && sample.title)) && (
            <IosButton
              iconOnly
              variant="plain"
              size="xs"
              aria-label={t.clearSample}
              title={t.clearSample}
              onClick={(event) => {
                onChange(emptySample)
                event.currentTarget.closest('section')?.querySelector('input')?.focus()
              }}
            >
              <X size={14} weight="bold" />
            </IosButton>
          )}
        </div>
      }
    >
      <div className="space-y-2.5 p-4">
        {byAddress && (
          <label className="opt-sample-field">
            <span>{domainOnly ? t.targetDomain : t.targetUrl}</span>
            <IosInput
              id="opt-match-sample"
              mono
              autoComplete="off"
              spellCheck={false}
              value={address}
              onChange={(event) => edit('url', event.target.value)}
              placeholder={domainOnly ? t.sampleDomain : t.matchTestPlaceholder}
            />
          </label>
        )}
        {byTitle && (
          <label className="opt-sample-field">
            <span>{t.targetTitle}</span>
            <IosInput
              id="opt-match-sample-title"
              autoComplete="off"
              value={sample.title}
              onChange={(event) => edit('title', event.target.value)}
              placeholder={t.sampleTitle}
            />
          </label>
        )}
        {targets.has('domain') && address.trim() && address.trim() !== domain && (
          <div className="break-all text-xs text-[var(--ios-label-secondary)]">
            {domain ? (
              <>
                {t.targetDomain} · <span className="tw-opt-mono">{domain}</span>
              </>
            ) : (
              t.sampleNoDomain
            )}
          </div>
        )}
        {tabs.length > 0 && (
          <div>
            <div className="mb-1.5 flex min-h-6 items-center justify-between text-xs font-medium text-[var(--ios-label-secondary)]">
              <span>{t.openTabsLabel}</span>
              {tabs.length > 4 && (
                <IosButton size="xs" variant="plain" className="-mr-2.5" onClick={onBrowse}>
                  {t.allTabs.replace('{count}', String(tabs.length))}
                </IosButton>
              )}
            </div>
            <div className="opt-sample-tabs">
              {quickTabs.map((tab) => {
                const detail = previewAddress(tab.url)
                return (
                  <button
                    key={tab.id}
                    type="button"
                    title={detail}
                    aria-pressed={tab === selected}
                    className="opt-sample-tab"
                    onClick={() => onChange(tab)}
                  >
                    <TabLabel title={tab.title} url={tab.url} detail={detail} />
                    {tab === selected && (
                      <CheckCircle size={16} weight="fill" className="shrink-0 text-[var(--ios-tint)]" aria-hidden />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </IosGroupedSection>
  )
}
