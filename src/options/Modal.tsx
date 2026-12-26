import { useLayoutEffect, useRef, type ReactNode } from 'react'

export function Modal({
  titleId,
  onDismiss,
  children,
  className = '',
}: {
  titleId: string
  onDismiss: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const trigger = document.activeElement
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-modal="true"
      className={`opt-dialog ${className}`}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const items = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'button:enabled, input:enabled, textarea:enabled, select:enabled, a[href], [tabindex="0"]',
          ),
        ].filter((item) => item.tabIndex >= 0 && item.getClientRects().length)
        const first = items[0]
        const last = items.at(-1)
        if (!first || !last) return
        if (document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault()
          const destination = event.shiftKey ? last : first
          destination.focus()
        }
      }}
      onCancel={(event) => {
        event.preventDefault()
        onDismiss()
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const box = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          onDismiss()
      }}
    >
      {children}
    </dialog>
  )
}
