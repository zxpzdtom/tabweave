import {
  Broom,
  Browser,
  Browsers,
  MagnifyingGlass,
  Sidebar,
  Sparkle,
  type Icon,
  Cloud,
  DownloadSimple,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react'
import {
  CHROME_WEB_STORE_URL,
  GITHUB_ISSUES_URL,
  GITHUB_REPO_URL,
  TAB_WORKSPACE_QUERY,
  getExtensionVersion,
  openExternalUrl,
} from '../lib/links'
import { type LanguageMode, type ShortcutInfo, type ThemeMode, type UiDensity } from '../lib/types'
import { formatShortcut } from '../lib/shortcuts'
import {
  IosGlyphWell,
  IosGroupedSection,
  IosKbdSequence,
  IosListRow,
  IosSegmented,
  IosSwitch,
} from '../components/options-ui'
import { type Settings } from './useSettings'

function getShortcutLabel(shortcuts: ShortcutInfo[], name: string, unboundLabel: string) {
  return formatShortcut(shortcuts.find((shortcut) => shortcut.name === name)?.shortcut ?? '', unboundLabel)
}

export function SystemView({
  settings,
  shortcuts,
  onImport,
  exportRules,
  reset,
}: {
  settings: Settings
  shortcuts: ShortcutInfo[]
  onImport: () => void
  exportRules: () => void
  reset: () => void
}) {
  const { t, preferences, updatePreferences, updateAppearance } = settings
  async function openShortcutSettings() {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      await chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
      return
    }
    window.open('chrome://extensions/shortcuts', '_blank')
  }

  const extensionVersion = getExtensionVersion()
  const openPopupShortcutLabel = getShortcutLabel(shortcuts, '_execute_action', t.unbound)
  const commandSearchShortcutLabel = getShortcutLabel(shortcuts, 'open-command-search', t.unbound)
  const regroupShortcutLabel = getShortcutLabel(shortcuts, 'regroup-current-window', t.unbound)
  const deduplicateShortcutLabel = getShortcutLabel(shortcuts, 'deduplicate-tabs', t.unbound)
  const shortcutRows: Array<{ icon: Icon; label: string; shortcut: string }> = [
    { icon: Sidebar, label: t.openSidePanel, shortcut: openPopupShortcutLabel },
    { icon: MagnifyingGlass, label: t.commandSearch, shortcut: commandSearchShortcutLabel },
    { icon: Sparkle, label: t.organizeNow, shortcut: regroupShortcutLabel },
    { icon: Broom, label: t.deduplicateTabs, shortcut: deduplicateShortcutLabel },
  ]

  return (
    <div className="space-y-[var(--ios-section-gap)]">
      <IosGroupedSection>
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.newTabDashboardEnabled}>
              <Browser size={16} weight="duotone" />
            </IosGlyphWell>
          }
          title={t.newTabDashboardEnabled}
          description={t.newTabDashboardEnabledDesc}
          control={
            <IosSwitch
              checked={preferences.newTabDashboardEnabled}
              ariaLabel={t.newTabDashboardEnabled}
              onChange={(newTabDashboardEnabled) => updatePreferences({ newTabDashboardEnabled })}
            />
          }
        />
        <IosListRow
          isLast
          icon={
            <IosGlyphWell tinted>
              <Browsers size={16} weight="duotone" />
            </IosGlyphWell>
          }
          title={t.openWorkspace}
          description={t.workspaceDesc}
          chevron
          onClick={() => openExternalUrl(new URL(`newtab.html${TAB_WORKSPACE_QUERY}`, window.location.href).href)}
        />
      </IosGroupedSection>

      <IosGroupedSection header={t.shortcuts} footer={t.shortcutHelp}>
        {shortcutRows.map((row) => (
          <IosListRow
            key={row.label}
            icon={<row.icon aria-hidden size={18} weight="duotone" className="text-[var(--ios-tint)]" />}
            title={row.label}
            control={<IosKbdSequence shortcut={row.shortcut} unboundLabel={t.unbound} />}
          />
        ))}
        <IosListRow
          isLast
          title={<span className="text-[var(--ios-tint)]">{t.editShortcuts}</span>}
          chevron
          onClick={openShortcutSettings}
        />
      </IosGroupedSection>

      <IosGroupedSection header={t.syncData} footer={t.syncHelp}>
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.syncRules}>
              <Cloud size={15} weight={preferences.syncRules ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.syncRules}
          description={t.syncRulesDesc}
          control={
            <IosSwitch
              checked={preferences.syncRules}
              ariaLabel={t.syncRules}
              onChange={(syncRules) => void updatePreferences({ syncRules })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell>
              <UploadSimple size={15} weight="bold" />
            </IosGlyphWell>
          }
          title={t.import}
          chevron
          onClick={onImport}
        />
        <IosListRow
          icon={
            <IosGlyphWell>
              <DownloadSimple size={15} weight="bold" />
            </IosGlyphWell>
          }
          title={t.export}
          chevron
          onClick={exportRules}
        />
        <IosListRow
          isLast
          destructive
          icon={
            <IosGlyphWell danger>
              <Trash size={15} weight="bold" />
            </IosGlyphWell>
          }
          title={t.reset}
          description={t.resetDesc}
          onClick={reset}
        />
      </IosGroupedSection>

      <IosGroupedSection header={t.appearanceLanguage}>
        <IosListRow
          title={t.appearance}
          control={
            <IosSegmented<ThemeMode>
              ariaLabel={t.appearance}
              value={preferences.themeMode}
              onChange={(value) => void updateAppearance('themeMode', value)}
              options={[
                { value: 'light', label: t.lightLabel },
                { value: 'dark', label: t.darkLabel },
                { value: 'system', label: t.automatic },
              ]}
            />
          }
        />
        <IosListRow
          title={t.language}
          control={
            <IosSegmented<LanguageMode>
              ariaLabel={t.language}
              value={preferences.languageMode}
              onChange={(value) => void updateAppearance('languageMode', value)}
              options={[
                { value: 'system', label: t.followSystem },
                { value: 'zh', label: '中文' },
                { value: 'en', label: 'English' },
              ]}
            />
          }
        />
        <IosListRow
          isLast
          title={t.uiDensity}
          control={
            <IosSegmented<UiDensity>
              ariaLabel={t.uiDensity}
              value={preferences.uiDensity}
              onChange={(value) => void updateAppearance('uiDensity', value)}
              options={[
                { value: 'default', label: t.standard },
                { value: 'compact', label: t.compactLabel },
              ]}
            />
          }
        />
      </IosGroupedSection>

      <IosGroupedSection header={t.about}>
        <div className="relative flex items-center justify-between gap-4 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/icons/icon-48.png"
              alt=""
              className="h-10 w-10 shrink-0 rounded-[10px] outline outline-1 -outline-offset-1 outline-white/10 light:outline-black/10"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ios-label)]">
                  TabWeave
                </span>
                <span className="rounded-full bg-[var(--ios-fill-tertiary)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ios-label-secondary)]">
                  v{extensionVersion}
                </span>
              </div>
              <div className="mt-0.5 text-[12px] text-[var(--ios-label-secondary)]">{t.aboutSummary}</div>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-4 right-0 h-[0.5px] bg-[var(--ios-separator)]"
          />
        </div>
        <IosListRow title={t.repo} chevron onClick={() => openExternalUrl(GITHUB_REPO_URL)} />
        <IosListRow title={t.feedback} chevron onClick={() => openExternalUrl(GITHUB_ISSUES_URL)} />
        <IosListRow isLast title={t.webStore} chevron onClick={() => openExternalUrl(CHROME_WEB_STORE_URL)} />
      </IosGroupedSection>
    </div>
  )
}
