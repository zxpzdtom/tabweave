import { type PointerEvent, type ReactNode, useCallback, useRef, useState } from 'react'

export interface LiquidGlassSecondaryAction {
  id: string
  label: string
  icon?: ReactNode
  onClick: () => void
  title?: string
}

export interface LiquidGlassActionBarProps {
  secondaryActions: readonly LiquidGlassSecondaryAction[]
  primaryAction: {
    label: string
    icon?: ReactNode
    onClick: () => void
    title?: string
  }
  ariaLabel?: string
  className?: string
}

/**
 * Adapted from @kit/liquid-glass-dock & @kit/gooey-actions:
 * High-refraction iOS 26 Liquid Glass action capsule with elastic water-droplet hover lens,
 * pointer-reactive specular glint, and a companion liquid-caustic primary droplet pill.
 */
export default function LiquidGlassActionBar({
  secondaryActions,
  primaryAction,
  ariaLabel = 'Quick actions',
  className = '',
}: LiquidGlassActionBarProps) {
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [lens, setLens] = useState<{ x: number; width: number }>({ x: 0, width: 0 })

  const moveLensTo = useCallback((id: string) => {
    const target = btnRefs.current[id]
    if (!target) return
    setLens({ x: target.offsetLeft, width: target.offsetWidth })
    setHoveredId(id)
  }, [])

  const handlePillPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--glint-x', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--glint-y', `${event.clientY - rect.top}px`)
  }

  return (
    <div role="toolbar" aria-label={ariaLabel} className={`inline-flex shrink-0 items-center gap-2 ${className}`}>
      {/* Clear high-refraction Liquid Glass capsule with elastic water-droplet sliding lens */}
      <div
        onPointerMove={handlePillPointerMove}
        onPointerLeave={() => setHoveredId(null)}
        className="tw-liquid-capsule relative inline-flex items-center p-[4px]"
      >
        {/* Pointer-following subtle specular refraction sheen */}
        <span
          aria-hidden="true"
          className="tw-liquid-glint pointer-events-none absolute inset-0 rounded-full transition-opacity duration-200"
        />

        {/* Elastic water-droplet lens sliding between secondary actions */}
        <span
          aria-hidden="true"
          className="tw-liquid-lens pointer-events-none absolute bottom-[4px] left-0 top-[4px] rounded-full"
          style={{
            width: lens.width,
            opacity: hoveredId ? 1 : 0,
            transform: `translate3d(${lens.x}px, 0, 0) scale(${hoveredId ? 1 : 0.92})`,
          }}
        />

        {secondaryActions.map((action, idx) => {
          const isHovered = hoveredId === action.id
          const nextHovered = hoveredId === secondaryActions[idx + 1]?.id
          const showDivider = idx < secondaryActions.length - 1 && !isHovered && !nextHovered
          return (
            <button
              key={action.id}
              ref={(el) => {
                btnRefs.current[action.id] = el
              }}
              type="button"
              title={action.title ?? action.label}
              aria-label={action.label}
              onMouseEnter={() => moveLensTo(action.id)}
              onFocus={() => moveLensTo(action.id)}
              onBlur={() => setHoveredId(null)}
              onClick={action.onClick}
              className="relative z-10 inline-flex h-[32px] items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[var(--ios-label)] outline-none transition-transform duration-150 ease-out active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)]"
            >
              {action.icon && (
                <span
                  aria-hidden="true"
                  className={`transition-colors duration-150 ${
                    isHovered ? 'text-[var(--ios-tint)]' : 'text-[var(--ios-label-secondary)]'
                  }`}
                >
                  {action.icon}
                </span>
              )}
              <span className="whitespace-nowrap">{action.label}</span>
              {showDivider && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-[0.5px] -translate-y-1/2 bg-[var(--ios-separator)]"
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Companion Liquid-Glass primary droplet pill with dual caustic specular highlights */}
      <button
        type="button"
        title={primaryAction.title ?? primaryAction.label}
        onClick={primaryAction.onClick}
        className="tw-liquid-primary relative inline-flex h-[40px] shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-4 text-[13px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] focus-visible:ring-offset-1"
      >
        {primaryAction.icon && (
          <span aria-hidden="true" className="-ml-0.5 inline-flex items-center">
            {primaryAction.icon}
          </span>
        )}
        <span className="whitespace-nowrap">{primaryAction.label}</span>
      </button>
    </div>
  )
}
