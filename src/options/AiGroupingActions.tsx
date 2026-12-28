import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CircleNotch, Sparkle, X } from '@phosphor-icons/react'
import { ChromeGroupPill, IosButton } from '../components/options-ui'
import { prepareChromeBuiltInAi } from '../lib/ai/chrome-built-in'
import { isReadableArticleTab, MAX_PAGE_SAMPLES, promptUrl, sitePattern, type PageSample } from '../lib/ai/context'
import { getBaseUrl } from '../lib/ai/provider'
import { planCoverage, readPageSamples, requestAiPlan } from '../lib/ai/plan-request'
import { queryTabsByScope } from '../lib/grouping'
import type { AiGroupingPlan } from '../lib/types'
import { Modal } from './Modal'
import { TabLabel, TabSearch } from './OpenTabs'
import type { Settings } from './useSettings'

function ReviewDialog({
  t,
  title,
  dismiss,
  action,
  children,
  locked,
}: {
  t: Settings['t']
  title: string
  dismiss: () => void
  action: ReactNode
  children: ReactNode
  locked?: boolean
}) {
  const titleId = useId()
  return (
    <Modal
      titleId={titleId}
      onDismiss={() => {
        if (!locked) dismiss()
      }}
      className="opt-ai-review"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 px-5 pt-4 pb-2">
        <h2 id={titleId} className="text-[16px] font-semibold">
          {title}
        </h2>
        <IosButton iconOnly aria-label={t.close} disabled={locked} onClick={dismiss}>
          <X size={15} />
        </IosButton>
      </header>
      <div className="min-h-0 space-y-3 overflow-y-auto px-5 pb-4 text-[12.5px] leading-5 text-[var(--ios-label-secondary)]">
        {children}
      </div>
      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--ios-separator)] px-5 py-3">
        <IosButton disabled={locked} onClick={dismiss}>
          {t.cancel}
        </IosButton>
        {action}
      </footer>
    </Modal>
  )
}

export function ArticleExtractionPreview({
  t,
  dismiss,
}: {
  t: Settings['t']
  dismiss: () => void
}) {
  const [tabs, setTabs] = useState<Array<chrome.tabs.Tab & { id: number; url: string }>>([])
  const [selected, setSelected] = useState<number[]>([])
  const [query, setQuery] = useState('')
  const [loadingTabs, setLoadingTabs] = useState(() => typeof chrome !== 'undefined' && Boolean(chrome.tabs))
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [samples, setSamples] = useState<PageSample[]>()
  const selectedTabs = tabs.filter((tab) => selected.includes(tab.id))
  const sampleById = new Map(samples?.map((sample) => [sample.tabId, sample.context]))
  const needle = query.trim().toLowerCase()
  const visible = tabs.filter((tab) => ((tab.title ?? '') + ' ' + tab.url).toLowerCase().includes(needle))

  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.tabs) return
    let active = true
    void queryTabsByScope('allWindows')
      .then((open) => {
        if (active) setTabs(open.filter(isReadableArticleTab))
      })
      .catch(() => {
        if (active) setError(t.failed)
      })
      .finally(() => {
        if (active) setLoadingTabs(false)
      })
    return () => {
      active = false
    }
  }, [t.failed])

  async function extract() {
    if (running || !selectedTabs.length) return
    setRunning(true)
    setError('')
    try {
      const origins = [...new Set(selectedTabs.map((tab) => sitePattern(tab.url)))]
      if (!(await chrome.permissions.request({ origins }))) {
        setError(t.articlePreviewDenied)
        return
      }
      setSamples(await readPageSamples(selectedTabs))
    } catch {
      setError(t.failed)
    } finally {
      setRunning(false)
    }
  }

  return (
    <ReviewDialog
      t={t}
      title={t.articlePreview}
      dismiss={dismiss}
      locked={running}
      action={
        samples ? (
          <IosButton variant="tinted" onClick={() => setSamples(undefined)}>{t.articlePreviewChoose}</IosButton>
        ) : (
          <IosButton variant="filled" disabled={!selected.length || running} onClick={extract} aria-busy={running}>
            {running ? t.articlePreviewLoading : t.articlePreviewRead.replace('{count}', String(selected.length))}
          </IosButton>
        )
      }
    >
      {error && <p role="alert" className="text-[var(--ios-red)]">{error}</p>}
      {samples ? (
        <div className="space-y-2">
          {selectedTabs.map((tab) => {
            const context = sampleById.get(tab.id)
            return (
              <article key={tab.id} className="rounded-xl bg-[var(--ios-fill-quaternary)] p-3">
                <div className="flex items-center gap-2">
                  <TabLabel title={tab.title ?? ''} url={tab.url} detail={promptUrl(tab.url) ?? tab.url} />
                </div>
                {context ? (
                  <dl className="mt-3 space-y-2 [overflow-wrap:anywhere]">
                    {context.description && (
                      <div>
                        <dt className="font-semibold text-[var(--ios-label)]">{t.articlePreviewDescription}</dt>
                        <dd>{context.description}</dd>
                      </div>
                    )}
                    {!!context.headings?.length && (
                      <div>
                        <dt className="font-semibold text-[var(--ios-label)]">{t.articlePreviewHeadings}</dt>
                        <dd>
                          <ul className="list-disc pl-4">
                            {context.headings.map((heading, index) => <li key={index}>{heading}</li>)}
                          </ul>
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className="font-semibold text-[var(--ios-label)]">{t.articlePreviewExcerpt}</dt>
                      <dd>{context.excerpt ?? t.articlePreviewNoExcerpt}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-2">{t.articlePreviewUnavailable}</p>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <>
          <p>{t.articlePreviewNotice}</p>
          {tabs.length > 0 && (
            <div className="sticky top-0 z-10 bg-[var(--ios-bg-elevated)] py-1">
              <TabSearch t={t} value={query} onChange={setQuery} />
            </div>
          )}
          {!loadingTabs && !visible.length && <p role="status">{needle ? t.noTabsFound : t.articlePreviewEmpty}</p>}
          <div className="divide-y divide-[var(--ios-separator)]">
            {visible.map((tab) => {
              const checked = selected.includes(tab.id)
              return (
                <label key={tab.id} className="flex cursor-pointer items-center gap-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={running || (!checked && selected.length >= MAX_PAGE_SAMPLES)}
                    onChange={() => setSelected((current) => checked ? current.filter((id) => id !== tab.id) : [...current, tab.id])}
                  />
                  <TabLabel title={tab.title ?? ''} url={tab.url} detail={promptUrl(tab.url) ?? tab.url} />
                </label>
              )
            })}
          </div>
        </>
      )}
    </ReviewDialog>
  )
}

type Preview = { plan: AiGroupingPlan; coverage: string; titles: Map<number, string>; skipped: boolean }
type PreviewProps = { settings: Settings; onApplied: () => void }

export function AiPreview({ settings, onApplied }: PreviewProps) {
  const { dirty, saving, t } = settings
  if (dirty || saving) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[var(--ios-label-secondary)]">{t.saveBeforeAction}</span>
        <IosButton variant="tinted" disabled>
          <Sparkle size={14} weight="fill" />
          {t.aiOrganize}
        </IosButton>
      </div>
    )
  }
  return <SavedAiPreview settings={settings} onApplied={onApplied} />
}

function SavedAiPreview({ settings, onApplied }: PreviewProps) {
  const { ai, t, pushToast } = settings
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const [preview, setPreview] = useState<Preview>()
  const [excluded, setExcluded] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState('')
  const groups = preview?.plan.groups.filter((_, i) => !excluded.includes(i)) ?? []

  async function generate() {
    if (typeof chrome === 'undefined' || !chrome.runtime?.id) return pushToast('error', t.extensionRequired)
    if (ai.provider !== 'chromeBuiltIn' && (!ai.apiKey.trim() || !ai.model.trim()))
      return pushToast('error', t.aiNeedsSetup)
    setLoading(true)
    setError('')
    try {
      if (ai.provider === 'compatible') {
        const base = getBaseUrl(ai)
        if (!base) return pushToast('error', t.connection.invalidUrl)
        if (!(await chrome.permissions.request({ origins: [sitePattern(base)] })))
          return pushToast('error', t.aiPermissionDenied)
      }
      if (ai.provider === 'chromeBuiltIn') await prepareChromeBuiltInAi()
      // Permission prompts and local model startup may outlive this saved configuration.
      if (!active.current) return
      const result = await requestAiPlan(ai)
      if (!active.current) return
      if (!result?.ok) return pushToast('error', result?.error || t.failed)
      const tabs = await queryTabsByScope(ai.scope)
      const titles = new Map(
        tabs.flatMap((tab) => (tab.id === undefined ? [] : [[tab.id, tab.title || tab.url || ''] as const])),
      )
      setExcluded([])
      setPreview({ plan: result.plan, coverage: planCoverage(t, result), titles, skipped: result.skipped })
    } catch {
      if (active.current) pushToast('error', ai.provider === 'chromeBuiltIn' ? t.aiChromeBuiltInUnavailable : t.failed)
    } finally {
      setLoading(false)
    }
  }

  async function apply() {
    if (!preview || !groups.length || applying) return
    setApplying(true)
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'TABWEAVE_AI_APPLY_GROUPING_PLAN',
        plan: { ...preview.plan, groups },
        saveRules: false,
      })
      if (!result?.ok) {
        setError(result?.error || t.failed)
        return
      }
      setPreview(undefined)
      pushToast('saved', t.aiApplied.replace('{changed}', String(result.changed)))
      onApplied()
    } catch {
      setError(t.failed)
    } finally {
      setApplying(false)
    }
  }

  return (
    <>
      <IosButton variant="tinted" disabled={loading} onClick={generate} aria-busy={loading}>
        {loading ? <CircleNotch className="animate-spin" size={14} /> : <Sparkle size={14} weight="fill" />}
        {loading ? t.organizing : t.aiOrganize}
      </IosButton>
      {preview && (
        <ReviewDialog
          t={t}
          title={t.aiPlanTitle}
          locked={applying}
          dismiss={() => setPreview(undefined)}
          action={
            <IosButton variant="filled" disabled={!groups.length || applying} onClick={apply}>
              {t.aiApplyPlan}
            </IosButton>
          }
        >
          <p>{preview.coverage}</p>
          {error && (
            <p role="alert" className="text-[var(--ios-red)]">
              {error}
            </p>
          )}
          {!preview.plan.groups.length ? (
            <p>{preview.skipped ? t.tooFew : t.aiNoPlan}</p>
          ) : (
            <>
              {preview.plan.groups.map((group, index) => (
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-xl bg-[var(--ios-fill-quaternary)] p-3"
                  key={index}
                >
                  <input
                    type="checkbox"
                    className="mt-1"
                    aria-label={group.title}
                    checked={!excluded.includes(index)}
                    disabled={applying}
                    onChange={(event) =>
                      setExcluded(event.target.checked ? excluded.filter((i) => i !== index) : [...excluded, index])
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <ChromeGroupPill color={group.color} title={group.title} />
                    {group.reason && <span className="my-1 block break-words">{group.reason}</span>}
                    {group.tabIds.map((id) => (
                      <span key={id} className="block truncate text-[var(--ios-label)]" title={preview.titles.get(id)}>
                        {preview.titles.get(id)}
                      </span>
                    ))}
                  </span>
                </label>
              ))}
              <p>{t.previewHelp}</p>
            </>
          )}
        </ReviewDialog>
      )}
    </>
  )
}
