import type { KeyboardEvent } from 'react'

export function choiceKeys(event: KeyboardEvent<HTMLElement>) {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
  const index = buttons.findIndex((button) => button === event.target)
  if (index < 0) return
  let next: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = (index + 1) % buttons.length
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = (index + buttons.length - 1) % buttons.length
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = buttons.length - 1
      break
    default:
      return
  }
  event.preventDefault()
  buttons[next].focus()
  buttons[next].click()
}
