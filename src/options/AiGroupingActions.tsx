import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleNotch, Sparkle, X } from '@phosphor-icons/react'
import { ChromeGroupPill, IosButton } from '../components/options-ui'
import { prepareChromeBuiltInAi } from '../lib/ai/chrome-built-in'
import { articleOrigin, sitePattern } from '../lib/ai/context'
import { getBaseUrl } from '../lib/ai/provider'
import { planCoverage, requestAiPlan } from '../lib/ai/plan-request'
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
  return (
    <Modal
      titleId="ai-review"
      onDismiss={() => {
        if (!locked) dismiss()
      }}
      className="opt-ai-review"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 px-5 pt-4 pb-2">
        <h2 id="ai-review" className="text-[16px] font-semibold">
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

export function ArticleSites({
  settings,
  dismiss,
  onDone,
}: {
  settings: Settings
  dismiss: () => void
  onDone: (sites: string[]) => void
}) {
  const { ai, t } = settings
  const [open, setOpen] = useState<chrome.tabs.Tab[]>([])
  const [query, setQuery] = useState('')
  const sites = new Map<string, chrome.tabs.Tab[]>(ai.articleOrigins.map((site) => [site, []]))
  for (const tab of open) {
    const site = articleOrigin(tab.url)
    if (!site || tab.incognito) continue
    if (!sites.has(site)) sites.set(site, [])
    sites.get(site)!.push(tab)
  }
  const needle = query.trim().toLowerCase()
  const visible = [...sites.entries()].filter(
    ([site, tabs]) =>
      !needle ||
      site.toLowerCase().includes(needle) ||
      tabs.some((tab) => tab.title?.toLowerCase().includes(needle) || tab.url?.toLowerCase().includes(needle)),
  )
  const [selected, setSelected] = useState(ai.sendPageContext ? ai.articleOrigins : [])
  const [error, setError] = useState('')
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.tabs) return
    let active = true
    void queryTabsByScope(ai.scope)
      .then((tabs) => {
        if (active) setOpen(tabs)
      })
      .catch(() => {
        if (active) setError(t.loadFailed)
      })
    return () => {
      active = false
    }
  }, [ai.scope, t.loadFailed])

  return (
    <ReviewDialog
      t={t}
      title={t.pickSites}
      dismiss={dismiss}
      action={
        <IosButton
          variant="filled"
          disabled={!sites.size}
          onClick={() => onDone([...sites.keys()].filter((site) => selected.includes(site)))}
        >
          {t.doneLabel}
        </IosButton>
      }
    >
      <p>{t.siteNotice}</p>
      {error && (
        <p role="alert" className="text-[var(--ios-red)]">
          {error}
        </p>
      )}
      {sites.size > 0 && (
        <div className="sticky top-0 z-10 bg-[var(--ios-bg-elevated)] py-1">
          <TabSearch t={t} value={query} onChange={setQuery} />
        </div>
      )}
      {!visible.length && <p role="status">{needle ? t.noTabsFound : t.noSites}</p>}
      <div className="divide-y divide-[var(--ios-separator)]">
        {visible.map(([site, tabs]) => {
          const tab = tabs.find((tab) => tab.title?.toLowerCase().includes(needle)) ?? tabs[0]
          return (
            <label
              key={site}
              className="flex cursor-pointer items-center gap-3 py-2.5 text-[13px] text-[var(--ios-label)]"
              title={site}
            >
              <input
                type="checkbox"
                checked={selected.includes(site)}
                onChange={(event) =>
                  setSelected(event.target.checked ? [...selected, site] : selected.filter((value) => value !== site))
                }
              />
              <TabLabel url={tab?.url ?? site} title={tab?.title || site} detail={site} />
              {tabs.length > 1 && (
                <span className="shrink-0 text-xs text-[var(--ios-label-secondary)]">
                  {t.siteTabs.replace('{count}', String(tabs.length))}
                </span>
              )}
            </label>
          )
        })}
      </div>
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
