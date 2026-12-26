import { type AutoGroupRule, type Preferences } from '../lib/types'
import { IosButton } from '../components/options-ui'
import { type Settings } from './useSettings'
import { Modal } from './Modal'

export type ConfirmAction =
  | { type: 'discard' }
  | { type: 'reset' }
  | { type: 'delete'; rule: AutoGroupRule }
  | { type: 'deleteMany'; rules: AutoGroupRule[] }
  | { type: 'import'; rules: AutoGroupRule[]; preferences?: Partial<Preferences> }

function content(t: Settings['t'], action: ConfirmAction) {
  switch (action.type) {
    case 'discard':
      return [t.discardTitle, t.discardBody, t.discardChanges]
    case 'reset':
      return [t.confirmResetTitle, t.confirmResetBody, t.reset]
    case 'import':
      return [
        t.confirmImportTitle,
        t.confirmImportBody.replace('{count}', String(action.rules.length)),
        t.confirmImportButton,
      ]
    case 'deleteMany': {
      const count = String(action.rules.length)
      return [
        t.confirmBulkDeleteTitle.replace('{count}', count),
        t.confirmBulkDeleteBody.replace('{count}', count),
        t.deleteRule,
      ]
    }
    case 'delete':
      return [t.confirmDeleteTitle, t.confirmDeleteBody.replace('{name}', action.rule.name), t.deleteRule]
  }
}

export function ConfirmDialog({
  t,
  confirmAction,
  dismiss,
  confirm,
}: {
  t: Settings['t']
  confirmAction: ConfirmAction
  dismiss: () => void
  confirm: () => void
}) {
  const [title, body, label] = content(t, confirmAction)
  return (
    <Modal titleId="confirm-title" onDismiss={dismiss} className="opt-confirm text-center">
      <div className="shrink-0 px-5 pt-5">
        <h2 id="confirm-title" className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
          {title}
        </h2>
      </div>
      <div className="min-h-0 overflow-auto break-words px-5 pb-4">
        <p className="mt-1.5 text-pretty text-[13px] leading-[1.45] text-[var(--ios-label-secondary)]">{body}</p>
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-2 p-4 pt-0">
        <IosButton variant="glass" size="md" onClick={dismiss} className="w-full">
          {t.cancel}
        </IosButton>
        <IosButton variant="destructive" size="md" onClick={confirm} className="w-full">
          {label}
        </IosButton>
      </div>
    </Modal>
  )
}
