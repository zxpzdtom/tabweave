import { ArrowCounterClockwise, Check, CircleNotch } from '@phosphor-icons/react'
import { isMacPlatform } from '../lib/shortcuts'
import type { Settings } from './useSettings'

export function SaveActions({
  settings: { t, saving, save },
  onDiscard,
}: {
  settings: Settings
  onDiscard: () => void
}) {
  const shortcut = isMacPlatform() ? '⌘S' : 'Ctrl+S'
  return (
    <div className="opt-actions pointer-events-none fixed z-30 flex items-center justify-center gap-2">
      <div className="opt-draft-bar tw-liquid-capsule pointer-events-auto flex items-center">
        <span role="status" className="opt-draft-status">
          <span className="opt-change-dot" aria-hidden />
          {t.unsavedChanges}
        </span>
        <button type="button" data-options-discard disabled={saving} onClick={onDiscard}>
          <ArrowCounterClockwise size={14} weight="bold" aria-hidden />
          {t.discardChanges}
        </button>
      </div>
      <button
        type="button"
        data-options-save
        className="opt-save pointer-events-auto"
        aria-keyshortcuts="Meta+S Control+S"
        title={t.saveAllHint + ' (' + shortcut + ')'}
        disabled={saving}
        aria-busy={saving}
        onClick={() => void save()}
      >
        {saving ? (
          <CircleNotch size={16} className="animate-spin" aria-hidden />
        ) : (
          <Check size={15} weight="bold" aria-hidden />
        )}
        {saving ? t.settingsSaving : t.save}
        {!saving && <kbd aria-hidden>{shortcut}</kbd>}
      </button>
    </div>
  )
}
