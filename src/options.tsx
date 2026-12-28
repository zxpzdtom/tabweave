import { StrictMode, useState, useRef, useEffect, useMemo, useCallback, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { motion, MotionConfig } from 'framer-motion'
import {
  Broom,
  GearSix,
  ListBullets,
  MagicWand,
  Monitor,
  Moon,
  MoonStars,
  Robot,
  Sun,
} from '@phosphor-icons/react'
import { DEFAULT_RULES, STORAGE_KEYS } from './lib/constants'
import { getLastHibernateResult, normalizeSavedRules } from './lib/storage'
import { GENERAL_SETTINGS_HASH, getExtensionVersion } from './lib/links'
import { getCurrentWindowSnapshot } from './lib/grouping'
import {
  type HibernateResult,
  type LanguageMode,
  type ShortcutInfo,
  type ThemeMode,
  type WindowSnapshot,
} from './lib/types'
import { IosSegmented, IosToastViewport } from './components/options-ui'
import { useSettings } from './options/useSettings'
import { parseConfig, rulesSchema } from './options/config'
import { SaveActions } from './options/SaveActions'
import { type SettingsSection } from './options/draft'
import { ConfirmDialog, type ConfirmAction } from './options/ConfirmDialog'
import { RulesView } from './options/RulesView'
import { AutomationView } from './options/AutomationView'
import { AiView } from './options/AiView'
import { HibernationView } from './options/HibernationView'
import { SystemView } from './options/SystemView'
import LiquidGlassActionBar from './components/kit/LiquidGlassActionBar'
import './index.css'
import './options/options.css'

const NAV_SPRING = { type: 'spring' as const, duration: 0.28, bounce: 0 }

async function getConfiguredShortcuts(): Promise<ShortcutInfo[]> {
  if (typeof chrome === 'undefined' || !chrome.commands?.getAll) return []
  try {
    const commands = await chrome.commands.getAll()
    return commands.flatMap((command) =>
      command.name ? [{ name: command.name, description: command.description, shortcut: command.shortcut }] : [],
    )
  } catch {
    return []
  }
}

async function loadSafeWindowSnapshot(): Promise<WindowSnapshot | null> {
  if (typeof chrome === 'undefined' || !chrome.tabs?.query || !chrome.tabGroups?.query) return null
  try {
    return await getCurrentWindowSnapshot()
  } catch {
    return null
  }
}

export function Options() {
  const settings = useSettings()
  const {
    ready,
    t,
    rules,
    ai: aiGroupingSettings,
    preferences,
    updateAppearance,
    change,
    dirty,
    modified,
    saving,
    discard,
    pushToast,
  } = settings
  const [generation, setGeneration] = useState(0)
  const [confirmAction, setConfirmAction] = useState<Extract<ConfirmAction, { type: 'reset' | 'import' | 'discard' }> | null>(null)
  const [running, setRunning] = useState(false)
  const [shortcuts, setShortcuts] = useState<ShortcutInfo[]>([])
  const [windowSnapshot, setWindowSnapshot] = useState<WindowSnapshot | null>(null)
  const [lastHibernateResult, setLastHibernateResult] = useState<HibernateResult | undefined>(undefined)
  const importInputRef = useRef<HTMLInputElement>(null)
  const [activeSection, setActiveSection] = useState<SettingsSection>(
    window.location.hash === GENERAL_SETTINGS_HASH ? 'system' : 'rules',
  )
  const enabledRuleCount = useMemo(() => rules.filter((rule) => rule.enabled).length, [rules])
  const snapshotVersion = useRef(0)
  const refreshLiveTelemetry = useCallback(async () => {
    const version = ++snapshotVersion.current
    const [snapshot, lastHibernate] = await Promise.all([loadSafeWindowSnapshot(), getLastHibernateResult()])
    if (version !== snapshotVersion.current) return
    setWindowSnapshot(snapshot)
    setLastHibernateResult(lastHibernate)
  }, [])

  useEffect(() => {
    const events = typeof chrome !== 'undefined' ? chrome.storage?.onChanged : undefined
    const refresh = () => {
      void getConfiguredShortcuts().then(setShortcuts)
      void refreshLiveTelemetry()
    }
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[STORAGE_KEYS.hibernateLastResult]) void refreshLiveTelemetry()
    }
    const tabs = typeof chrome !== 'undefined' ? chrome.tabs : undefined
    const tabEvents = [tabs?.onCreated, tabs?.onRemoved, tabs?.onUpdated, tabs?.onAttached, tabs?.onDetached, tabs?.onReplaced]
    let timer: number | undefined
    const queueSnapshot = () => {
      if (timer !== undefined || document.hidden) return
      timer = window.setTimeout(() => {
        timer = undefined
        void refreshLiveTelemetry()
      }, 180)
    }
    tabEvents.forEach((event) => event?.addListener(queueSnapshot))
    refresh()
    window.addEventListener('focus', refresh)
    events?.addListener(changed)
    return () => {
      tabEvents.forEach((event) => event?.removeListener(queueSnapshot))
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      events?.removeListener(changed)
    }
  }, [refreshLiveTelemetry])

  function navigate(section: SettingsSection) {
    setActiveSection(section)
    window.scrollTo({ top: 0 })
  }

  function confirmChanges() {
    if (!confirmAction) return
    setConfirmAction(null)
    if (confirmAction.type === 'discard') {
      discard()
      return
    }
    const importing = confirmAction.type === 'import'
    const nextRules = rulesSchema.parse(normalizeSavedRules(importing ? confirmAction.rules : DEFAULT_RULES))
    const patch = importing && confirmAction.preferences
    change({ rules: nextRules, ...(patch && { preferences: { ...preferences, ...patch } }) }, true)
    setGeneration((n) => n + 1)
    pushToast('saved', importing ? t.importDraft : t.resetDraft)
  }

  function formatOrganizeStatus(response: {
    ok?: boolean
    checked?: number
    ungroupedBefore?: number
    changed?: number
    consolidated?: number
    deduplicated?: { closed: number }
    hibernated?: { discarded: number }
    error?: string
  }) {
    if (!response?.ok) return response?.error ?? t.failed
    const closed = response.deduplicated?.closed ?? 0
    const discarded = response.hibernated?.discarded ?? 0
    const checked = response.checked ?? 0
    const changed = response.changed ?? 0
    const consolidated = response.consolidated ?? 0
    if (discarded > 0) {
      return t.organizedWithCleanup
        .replace('{closed}', String(closed))
        .replace('{discarded}', String(discarded))
        .replace('{checked}', String(checked))
        .replace('{changed}', String(changed))
    }
    if (closed > 0) {
      return t.organizedWithDeduplication
        .replace('{closed}', String(closed))
        .replace('{checked}', String(checked))
        .replace('{changed}', String(changed))
    }
    if (consolidated > 0) {
      return t.organizedWithGroupConsolidation
        .replace('{checked}', String(checked))
        .replace('{changed}', String(changed))
        .replace('{groups}', String(consolidated))
    }
    if (changed === 0 && response.ungroupedBefore && aiGroupingSettings.enabled) {
      return t.rulesNoChanges.replace('{checked}', String(checked)).replace('{remaining}', String(response.ungroupedBefore))
    }
    return t.organized.replace('{checked}', String(checked)).replace('{changed}', String(changed))
  }

  async function runAction(type: 'TABWEAVE_REGROUP' | 'TABWEAVE_DEDUPLICATE' | 'TABWEAVE_HIBERNATE') {
    if (running || saving || dirty) return
    if (typeof chrome === 'undefined' || !chrome.runtime?.id) {
      pushToast('error', t.extensionRequired)
      return
    }
    setRunning(true)
    try {
      const result = await chrome.runtime.sendMessage({ type })
      if (!result?.ok) throw new Error(result?.error ?? t.failed)
      const label =
        type === 'TABWEAVE_REGROUP'
          ? formatOrganizeStatus(result)
          : type === 'TABWEAVE_DEDUPLICATE'
            ? result.closed > 0
              ? t.deduplicated.replace('{count}', String(result.closed))
              : t.noDuplicates
            : result.discarded > 0
              ? t.hibernated.replace('{count}', String(result.discarded))
              : t.noHibernateCandidates
      pushToast('saved', label, undefined, 3000)
      void refreshLiveTelemetry()
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : t.failed)
    } finally {
      setRunning(false)
    }
  }

  const onImport = () => importInputRef.current?.click()

  function exportRules() {
    const blob = new Blob([JSON.stringify({ rules, preferences }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'tabweave-rules.json'
    link.click()
    URL.revokeObjectURL(url)
    pushToast('saved', t.exportComplete)
  }

  async function importRules(file: File) {
    try {
      const parsed = parseConfig(await file.text())
      setConfirmAction({ type: 'import', ...parsed })
    } catch {
      pushToast('error', t.importFailed)
    }
  }

  const extensionVersion = getExtensionVersion()
  const liveTabCount = windowSnapshot
    ? windowSnapshot.ungroupedTabs.length + windowSnapshot.groups.reduce((sum, g) => sum + g.tabs.length, 0)
    : null
  const liveGroupCount = windowSnapshot ? windowSnapshot.groups.length : null
  const automationActive =
    preferences.autoGroupOnCreate || preferences.autoGroupOnUpdate || preferences.autoDeduplicateTabs
  const regroupLabel = preferences.deduplicateOnOrganize ? t.regroupWithDeduplicationWindow : t.organizeByRules
  const sidebarGroups: Array<
    Array<{
      id: SettingsSection
      label: string
      icon: (active: boolean) => ReactNode
      badge?: string
      dotActive?: boolean
    }>
  > = [
    [
      {
        id: 'rules',
        label: t.rulesPage,
        icon: (active) => <ListBullets size={19} weight={active ? 'bold' : 'regular'} />,
        badge: String(enabledRuleCount),
      },
      {
        id: 'automation',
        label: t.automationPage,
        icon: (active) => <MagicWand size={19} weight={active ? 'fill' : 'regular'} />,
        dotActive: automationActive,
      },
      {
        id: 'ai',
        label: t.aiPage,
        icon: (active) => <Robot size={19} weight={active ? 'fill' : 'regular'} />,
        dotActive: aiGroupingSettings.enabled,
      },
      {
        id: 'hibernation',
        label: t.sleepPage,
        icon: (active) => <MoonStars size={19} weight={active ? 'fill' : 'regular'} />,
        badge: preferences.autoHibernateTabs ? `${preferences.hibernateAfterMinutes}m` : undefined,
        dotActive: preferences.autoHibernateTabs,
      },
    ],
    [
      {
        id: 'system',
        label: t.generalPage,
        icon: (active) => <GearSix size={19} weight={active ? 'fill' : 'regular'} />,
      },
    ],
  ]

  const sectionMeta: Record<SettingsSection, { title: string; subtitle: string; maxWidth: string }> = {
    rules: {
      title: t.rulesPage,
      subtitle: t.rulesSubtitle,
      maxWidth: 'max-w-[1140px]',
    },
    automation: {
      title: t.automationPage,
      subtitle: t.automationSubtitle,
      maxWidth: 'max-w-[780px]',
    },
    ai: {
      title: t.aiPage,
      subtitle: t.aiSubtitle,
      maxWidth: 'max-w-[780px]',
    },
    hibernation: {
      title: t.sleepPage,
      subtitle: t.sleepSubtitle,
      maxWidth: 'max-w-[780px]',
    },
    system: {
      title: t.generalPage,
      subtitle: t.generalSubtitle,
      maxWidth: 'max-w-[780px]',
    },
  }

  const activeMeta = sectionMeta[activeSection]
  if (!ready) return null

  return (
    <main
      data-section={activeSection}
      data-pending={dirty}
      data-density={preferences.uiDensity}
      className="tw-options flex min-h-screen w-full items-start p-[var(--ios-shell-inset)]"
    >
      <aside inert={saving} className="ios-glass-sidebar sticky top-[var(--ios-shell-inset)] flex h-[calc(100vh-var(--ios-shell-inset)*2)] w-[var(--ios-sidebar-w)] shrink-0 flex-col py-3">
        <div className="px-3">
          <button
            type="button"
            onClick={() => navigate('rules')}
            className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left outline-none transition-colors hover:bg-[var(--ios-fill-quaternary)] focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)]"
          >
            <img
              src="/icons/icon-128.png"
              alt=""
              className="h-9 w-9 shrink-0 rounded-[10px] outline outline-1 -outline-offset-1 outline-white/10 light:outline-black/10"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[16px] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
                TabWeave
              </div>
              <div className="mt-0.5 truncate text-[11px] tabular-nums text-[var(--ios-label-secondary)]">
                {liveTabCount !== null && liveGroupCount !== null
                  ? t.liveCounts.replace('{tabs}', String(liveTabCount)).replace('{groups}', String(liveGroupCount))
                  : t.ruleCounts.replace('{count}', String(enabledRuleCount)).replace('{version}', extensionVersion)}
              </div>
            </div>
          </button>
        </div>

        <div aria-hidden="true" className="mx-3 my-2.5 h-[0.5px] bg-[var(--ios-separator)]" />

        <nav aria-label={t.settingsNav} className="soft-scrollbar flex-1 overflow-y-auto px-3 py-1">
          {sidebarGroups.map((group, groupIdx) => (
            <div key={groupIdx}>
              {groupIdx > 0 && <div aria-hidden="true" className="my-2.5 h-[0.5px] bg-[var(--ios-separator)]" />}
              <div className="space-y-0.5">
                {group.map((item) => {
                  const active = activeSection === item.id
                  return (
                    <button
                      key={item.id}
                      aria-current={active ? 'page' : undefined}
                      aria-label={item.label}
                      aria-description={modified.has(item.id) ? t.unsavedChanges : undefined}
                      title={modified.has(item.id) ? item.label + ' · ' + t.unsavedChanges : item.label}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`relative z-0 flex h-[42px] w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] ${
                        active
                          ? 'font-semibold text-[var(--ios-label)]'
                          : 'font-medium text-[var(--ios-label-secondary)] hover:bg-[var(--ios-fill-quaternary)] hover:text-[var(--ios-label)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="tahoe-nav-pill"
                          initial={false}
                          transition={NAV_SPRING}
                          style={{ background: 'var(--ios-nav-active-bg)' }}
                          className="absolute inset-0 -z-10 rounded-[10px] shadow-[var(--ios-nav-active-shadow)]"
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className={`grid h-5 w-5 shrink-0 place-items-center transition-colors ${
                          active ? 'text-[var(--ios-tint)]' : 'text-[var(--ios-label-tertiary)]'
                        }`}
                      >
                        {item.icon(active)}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {modified.has(item.id) ? (
                        <span className="opt-change-dot opt-nav-change" aria-hidden="true" />
                      ) : item.dotActive && (
                        <span
                          aria-hidden="true"
                          className="h-[6px] w-[6px] shrink-0 rounded-full bg-[var(--ios-green)]"
                        />
                      )}
                      {item.badge && (
                        <span className="opt-badge text-[11.5px] font-medium tabular-nums text-[var(--ios-label-tertiary)]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-2 px-3">
          <div className="space-y-2 border-t border-[var(--ios-separator)] pt-2.5">
            <IosSegmented<ThemeMode>
              size="xs"
              fullWidth
              ariaLabel={t.appearance}
              value={preferences.themeMode}
              onChange={(value) => void updateAppearance('themeMode', value)}
              options={[
                { value: 'light', label: <Sun size={13} />, title: t.themeLight },
                { value: 'dark', label: <Moon size={13} />, title: t.themeDark },
                { value: 'system', label: <Monitor size={13} />, title: t.themeSystem },
              ]}
            />
            <IosSegmented<LanguageMode>
              size="xs"
              fullWidth
              ariaLabel={t.language}
              value={preferences.languageMode}
              onChange={(value) => void updateAppearance('languageMode', value)}
              options={[
                { value: 'system', label: t.automatic, title: t.languageSystem },
                { value: 'zh', label: '中文', title: t.languageZh },
                { value: 'en', label: 'EN', title: t.languageEn },
              ]}
            />
          </div>
        </div>
      </aside>

      <div className="opt-content min-w-0 flex-1 px-[var(--ios-pad-x)] pt-2">
        <div className={`mx-auto w-full ${activeMeta.maxWidth}`}>
          <header className="opt-header">
            <div className="opt-title">
              {activeSection !== 'rules' && (
                <span className="opt-page-icon" aria-hidden="true">
                  {sidebarGroups
                    .flat()
                    .find((item) => item.id === activeSection)
                    ?.icon(true)}
                </span>
              )}
              <div>
                <h1 className="text-balance text-[27px] font-bold leading-[1.2] tracking-[-0.03em] text-[var(--ios-label)]">
                  {activeMeta.title}
                </h1>
                <p className="mt-1.5 text-pretty text-[13px] leading-[1.4] text-[var(--ios-label-secondary)]">
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>
            <fieldset
              className="opt-quick-actions"
              disabled={dirty || saving || running}
              title={dirty ? t.saveBeforeAction : undefined}
              aria-description={dirty ? t.saveBeforeAction : undefined}
            >
              <LiquidGlassActionBar
                ariaLabel={t.quickActions}
                secondaryActions={[
                  {
                    id: 'dedupe',
                    label: t.deduplicateNow,
                    icon: <Broom size={14} weight="regular" />,
                    onClick: () => void runAction('TABWEAVE_DEDUPLICATE'),
                  },
                  {
                    id: 'hibernate',
                    label: t.hibernateNow,
                    icon: <MoonStars size={14} weight="regular" />,
                    onClick: () => void runAction('TABWEAVE_HIBERNATE'),
                  },
                ]}
                primaryAction={{
                  label: regroupLabel,
                  icon: <ListBullets size={15} weight="bold" />,
                  onClick: () => void runAction('TABWEAVE_REGROUP'),
                }}
              />
            </fieldset>
          </header>

          <div className="opt-body" inert={saving}>
            <RulesView
              key={generation}
              settings={settings}
              active={activeSection === 'rules'}
              windowSnapshot={windowSnapshot}
              onImport={onImport}
              exportRules={exportRules}
            />
            {activeSection === 'automation' && <AutomationView settings={settings} />}
            {activeSection === 'ai' && <AiView settings={settings} onApplied={refreshLiveTelemetry} />}
            {activeSection === 'hibernation' && (
              <HibernationView settings={settings} windowSnapshot={windowSnapshot} lastHibernateResult={lastHibernateResult} />
            )}
            {activeSection === 'system' && (
              <SystemView
                settings={settings}
                shortcuts={shortcuts}
                onImport={onImport}
                exportRules={exportRules}
                reset={() => setConfirmAction({ type: 'reset' })}
              />
            )}
          </div>
        </div>
        {dirty && <SaveActions settings={settings} onDiscard={() => setConfirmAction({ type: 'discard' })} />}
        <IosToastViewport toasts={settings.toasts} />
      </div>

      <input
        id="opt-import-file"
        name="importFile"
        aria-label={t.import}
        ref={importInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void importRules(file)
        }}
      />

      {confirmAction && (
        <ConfirmDialog
          t={t}
          confirmAction={confirmAction}
          dismiss={() => setConfirmAction(null)}
          confirm={confirmChanges}
        />
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <Options />
    </MotionConfig>
  </StrictMode>,
)
