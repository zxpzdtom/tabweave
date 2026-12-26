import { choiceKeys } from '../../options/choiceKeys'
import type React from 'react'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'

export interface StatusFilterOption {
  id: string
  label: string
  count?: number
}

export interface StatusFiltersProps extends React.HTMLAttributes<HTMLDivElement> {
  options: StatusFilterOption[]
  value: string
  onValueChange: (next: string) => void
  size?: 'sm' | 'md'
}

/**
 * Adapted from @kit/status-filters to match native iOS UISegmentedControl physics & proportions.
 */
export default function StatusFilters({
  options,
  value,
  onValueChange,
  size = 'sm',
  className = '',
  ...props
}: StatusFiltersProps) {
  const railRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [indicator, setIndicator] = useState<{ left: number; top: number; width: number; height: number } | null>(null)

  const measure = useCallback(() => {
    const rail = railRef.current
    const activeEl = itemRefs.current[value]
    if (!rail || !activeEl) return
    setIndicator({
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
    })
  }, [value])

  useLayoutEffect(() => {
    measure()
    const rail = railRef.current
    if (!rail) return
    const observer = new ResizeObserver(measure)
    observer.observe(rail)
    return () => observer.disconnect()
  }, [measure, options.length])

  return (
    <div
      ref={railRef}
      role="group"
      onKeyDown={choiceKeys}
      aria-label="Filter"
      {...props}
      className={`relative inline-flex w-full items-center bg-[var(--ios-segmented-rail)] p-[3px] ${
        size === 'sm' ? 'rounded-[10px]' : 'rounded-[11px]'
      } ${className}`}
    >
      {indicator && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bg-[var(--ios-segmented-thumb)] shadow-[var(--ios-segmented-shadow)] transition-[transform,width,height] duration-250 ease-[cubic-bezier(0.25,1,0.5,1)] ${
            size === 'sm' ? 'rounded-[7px]' : 'rounded-[8px]'
          }`}
          style={{
            width: indicator.width,
            height: indicator.height,
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
            top: 0,
            left: 0,
          }}
        />
      )}

      {options.map((option, idx) => {
        const active = option.id === value
        const nextActive = options[idx + 1]?.id === value
        const showDivider = idx < options.length - 1 && !active && !nextActive
        return (
          <button
            key={option.id}
            ref={(el) => {
              itemRefs.current[option.id] = el
            }}
            type="button"
            tabIndex={active ? 0 : -1}
            aria-pressed={active}
            onClick={() => onValueChange(option.id)}
            className={`relative z-10 inline-flex flex-1 cursor-pointer items-center justify-center gap-1 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] ${
              size === 'sm' ? 'h-[28px] rounded-[7px] px-2 text-[12px]' : 'h-[32px] rounded-[8px] px-3 text-[13px]'
            } ${active ? 'font-semibold text-[var(--ios-label)]' : 'font-medium text-[var(--ios-label-secondary)] hover:text-[var(--ios-label)]'}`}
          >
            <span className="truncate">{option.label}</span>
            {option.count !== undefined && (
              <span className="text-[11px] font-medium tabular-nums text-[var(--ios-label-tertiary)]">
                {option.count}
              </span>
            )}
            {showDivider && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-[1px] -translate-y-1/2 bg-[var(--ios-separator)]"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
