import { Moon, MoonStars, MusicNotes, UsersThree } from '@phosphor-icons/react'
import { SleepExceptions } from './SleepExceptions'
import { type HibernateResult, type WindowSnapshot } from '../lib/types'
import { IosGlyphWell, IosGroupedSection, IosListRow, IosSlider, IosStepper, IosSwitch } from '../components/options-ui'
import { type Settings } from './useSettings'

const HIBERNATE_PRESETS = [15, 30, 60, 120] as const

export function HibernationView({
  settings,
  windowSnapshot,
  lastHibernateResult,
}: {
  settings: Settings
  windowSnapshot: WindowSnapshot | null
  lastHibernateResult?: HibernateResult
}) {
  const { t, preferences, updatePreferences } = settings

  return (
    <div className="space-y-[var(--ios-section-gap)]">
      <IosGroupedSection
        header={t.autoSleep}
        footer={
          lastHibernateResult
            ? t.hibernateLastResult
                .replace('{count}', String(lastHibernateResult.discarded))
                .replace('{checked}', String(lastHibernateResult.checked))
            : t.hibernateAfterDesc
        }
      >
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.autoHibernateTabs}>
              <MoonStars size={15} weight={preferences.autoHibernateTabs ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.autoHibernate}
          description={t.autoHibernateDesc}
          control={
            <IosSwitch
              checked={preferences.autoHibernateTabs}
              ariaLabel={t.autoHibernate}
              onChange={(autoHibernateTabs) => void updatePreferences({ autoHibernateTabs })}
            />
          }
        />
        <div className="space-y-3.5 px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13.5px] font-medium text-[var(--ios-label)]">{t.idleThreshold}</span>
            <IosStepper
              value={preferences.hibernateAfterMinutes}
              decrease={t.decrease}
              increase={t.increase}
              min={1}
              max={1440}
              unit={t.minuteUnit}
              ariaLabel={t.hibernateAfter}
              onCommit={(hibernateAfterMinutes) => updatePreferences({ hibernateAfterMinutes })}
            />
          </div>

          <div>
            <div className="opt-night" aria-hidden="true">
              <div>
                <span
                  style={{
                    left: `${((Math.max(5, Math.min(180, preferences.hibernateAfterMinutes)) - 5) / 175) * 100}%`,
                  }}
                >
                  <MoonStars size={23} weight="fill" />
                </span>
              </div>
            </div>
            <IosSlider
              id="opt-ios-hibernate-slider"
              value={Math.min(180, preferences.hibernateAfterMinutes)}
              min={5}
              max={180}
              step={5}
              ariaLabel={t.hibernateAfter}
              onChange={(val) => updatePreferences({ hibernateAfterMinutes: val })}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {HIBERNATE_PRESETS.map((minutes) => {
                  const active = preferences.hibernateAfterMinutes === minutes
                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => updatePreferences({ hibernateAfterMinutes: minutes })}
                      className={`rounded-full px-3 py-1 text-[11.5px] font-medium tabular-nums transition-colors ${
                        active
                          ? 'bg-[var(--ios-button-fill)] text-white shadow-[var(--ios-tint-btn-shadow)]'
                          : 'bg-[var(--ios-fill-tertiary)] text-[var(--ios-label-secondary)] hover:text-[var(--ios-label)]'
                      }`}
                    >
                      {minutes}m
                    </button>
                  )
                })}
              </div>
              <span className="text-[11px] tabular-nums text-[var(--ios-label-tertiary)]">5m – 180m</span>
            </div>
          </div>
        </div>
      </IosGroupedSection>

      <IosGroupedSection header={t.safeguards} footer={t.safeguardsHelp}>
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.hibernateProtectMedia}>
              <MusicNotes size={15} weight={preferences.hibernateProtectMedia ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.protectMediaTabs}
          description={t.protectMediaTabsDesc}
          control={
            <IosSwitch
              checked={preferences.hibernateProtectMedia}
              ariaLabel={t.protectMediaTabs}
              onChange={(hibernateProtectMedia) => void updatePreferences({ hibernateProtectMedia })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.hibernateProtectCollaboration}>
              <UsersThree size={15} weight={preferences.hibernateProtectCollaboration ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.protectCollaborationTabs}
          description={t.protectCollaborationTabsDesc}
          control={
            <IosSwitch
              checked={preferences.hibernateProtectCollaboration}
              ariaLabel={t.protectCollaborationTabs}
              onChange={(hibernateProtectCollaboration) => void updatePreferences({ hibernateProtectCollaboration })}
            />
          }
        />
        <IosListRow
          isLast
          icon={
            <IosGlyphWell tinted={preferences.hibernateOnOrganize}>
              <Moon size={15} weight={preferences.hibernateOnOrganize ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.hibernateOnOrganize}
          description={t.hibernateOnOrganizeDesc}
          control={
            <IosSwitch
              checked={preferences.hibernateOnOrganize}
              ariaLabel={t.hibernateOnOrganize}
              onChange={(hibernateOnOrganize) => void updatePreferences({ hibernateOnOrganize })}
            />
          }
        />
      </IosGroupedSection>

      <SleepExceptions settings={settings} snapshot={windowSnapshot} />
    </div>
  )
}
