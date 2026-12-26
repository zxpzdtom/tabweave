import { Lightning, Broom, Copy, FileArrowUp, FolderSimple, Globe, Moon, SquaresFour, Tag } from '@phosphor-icons/react'
import { IosGlyphWell, IosGroupedSection, IosListRow, IosStepper, IosSwitch } from '../components/options-ui'
import { type Settings } from './useSettings'

export function AutomationView({ settings }: { settings: Settings }) {
  const { t, preferences, updatePreferences } = settings
  const triggerStatusText =
    preferences.autoGroupOnCreate && preferences.autoGroupOnUpdate
      ? t.bothTriggers
      : preferences.autoGroupOnCreate
        ? t.onCreation
        : preferences.autoGroupOnUpdate
          ? t.onLoaded
          : t.manual

  return (
    <div className="space-y-[var(--ios-section-gap)]">
      <div className="opt-stats ios-grouped-card grid grid-cols-4 divide-x divide-[var(--ios-separator)]">
        {[
          {
            icon: Lightning,
            label: t.trigger,
            value: triggerStatusText,
            active: preferences.autoGroupOnCreate || preferences.autoGroupOnUpdate,
          },
          {
            icon: Broom,
            label: t.dedupe,
            value: preferences.autoDeduplicateTabs
              ? t.autoClose
              : preferences.deduplicateOnOrganize
                ? t.onRun
                : t.offLabel,
            active: preferences.autoDeduplicateTabs || preferences.deduplicateOnOrganize,
          },
          {
            icon: Moon,
            label: t.sleep,
            value: preferences.hibernateOnOrganize ? t.onLabel : t.offLabel,
            active: preferences.hibernateOnOrganize,
          },
          {
            icon: SquaresFour,
            label: t.minTabsLabel,
            value: t.minTabsCount.replace('{count}', String(preferences.groupMinTabs)),
            active: false,
          },
        ].map((stat) => (
          <div key={stat.label} data-active={stat.active} className="flex items-center justify-center gap-3 px-2 py-4">
            <stat.icon size={26} aria-hidden weight="duotone" />
            <div>
              <div className="text-[11.5px] text-[var(--ios-label-secondary)]">{stat.label}</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[16px] font-semibold tabular-nums text-[var(--ios-label)]">
                <span>{stat.value}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <IosGroupedSection header={t.triggerSection}>
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.autoGroupOnCreate}>
              <FileArrowUp size={15} weight={preferences.autoGroupOnCreate ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.onCreate}
          description={t.onCreateDesc}
          control={
            <IosSwitch
              checked={preferences.autoGroupOnCreate}
              ariaLabel={t.onCreate}
              onChange={(autoGroupOnCreate) => void updatePreferences({ autoGroupOnCreate })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.autoGroupOnUpdate}>
              <Globe size={15} weight={preferences.autoGroupOnUpdate ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.onUpdate}
          description={t.onUpdateDesc}
          control={
            <IosSwitch
              checked={preferences.autoGroupOnUpdate}
              ariaLabel={t.onUpdate}
              onChange={(autoGroupOnUpdate) => void updatePreferences({ autoGroupOnUpdate })}
            />
          }
        />
        <IosListRow
          isLast
          icon={
            <IosGlyphWell tinted={preferences.autoDeduplicateTabs}>
              <Broom size={15} weight={preferences.autoDeduplicateTabs ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.autoDeduplicate}
          description={t.autoDeduplicateDesc}
          control={
            <IosSwitch
              checked={preferences.autoDeduplicateTabs}
              ariaLabel={t.autoDeduplicate}
              onChange={(autoDeduplicateTabs) => void updatePreferences({ autoDeduplicateTabs })}
            />
          }
        />
      </IosGroupedSection>

      <IosGroupedSection header={t.duringOrganize}>
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.deduplicateOnOrganize}>
              <Copy size={15} weight={preferences.deduplicateOnOrganize ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.deduplicateOnOrganize}
          description={t.deduplicateOnOrganizeDesc}
          control={
            <IosSwitch
              checked={preferences.deduplicateOnOrganize}
              ariaLabel={t.deduplicateOnOrganize}
              onChange={(deduplicateOnOrganize) => void updatePreferences({ deduplicateOnOrganize })}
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

      <IosGroupedSection
        header={t.groupingBehavior}
        footer={
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 pt-0.5">
            {t.policyItems.map((item) => (
              <div key={item}>· {item}</div>
            ))}
          </div>
        }
      >
        <IosListRow
          icon={
            <IosGlyphWell tinted>
              <SquaresFour size={15} weight="fill" />
            </IosGlyphWell>
          }
          title={t.groupMinTabs}
          description={t.groupMinTabsDesc}
          control={
            <IosStepper
              value={preferences.groupMinTabs}
              decrease={t.decrease}
              increase={t.increase}
              min={1}
              max={30}
              unit={t.tabUnit}
              ariaLabel={t.groupMinTabs}
              onCommit={(groupMinTabs) => updatePreferences({ groupMinTabs })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell tinted={preferences.domainFallbackGrouping}>
              <Tag size={15} weight={preferences.domainFallbackGrouping ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.domainFallbackGrouping}
          description={t.domainFallbackGroupingDesc}
          control={
            <IosSwitch
              checked={preferences.domainFallbackGrouping}
              ariaLabel={t.domainFallbackGrouping}
              onChange={(domainFallbackGrouping) => void updatePreferences({ domainFallbackGrouping })}
            />
          }
        />
        <IosListRow
          isLast
          icon={
            <IosGlyphWell tinted={preferences.autoCollapseGroups}>
              <FolderSimple size={15} weight={preferences.autoCollapseGroups ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.autoCollapseGroups}
          description={t.autoCollapseGroupsDesc}
          control={
            <IosSwitch
              checked={preferences.autoCollapseGroups}
              ariaLabel={t.autoCollapseGroups}
              onChange={(autoCollapseGroups) => void updatePreferences({ autoCollapseGroups })}
            />
          }
        />
      </IosGroupedSection>
    </div>
  )
}
