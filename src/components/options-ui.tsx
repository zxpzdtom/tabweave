import { useId, useRef, useState } from 'react'
import { choiceKeys } from '../options/choiceKeys'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowCounterClockwise, CaretRight, Check, MagnifyingGlass, Minus, Plus, X } from '@phosphor-icons/react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, RefObject, TextareaHTMLAttributes } from 'react'
import type { ChromeGroupColor } from '../lib/types'
import { CHROME_GROUP_SWATCH } from '../lib/options-colors'

const IOS_SWITCH_SPRING = { type: 'spring' as const, stiffness: 520, damping: 34 }
const IOS_SEG_SPRING = { type: 'spring' as const, duration: 0.25, bounce: 0 }

export type IosButtonVariant = 'filled' | 'tinted' | 'glass' | 'plain' | 'destructive'
export type IosButtonSize = 'xs' | 'sm' | 'md'

export function IosButton({
  variant = 'glass',
  size = 'sm',
  iconOnly = false,
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: IosButtonVariant
  size?: IosButtonSize
  iconOnly?: boolean
}) {
  const sizeClass = iconOnly
    ? size === 'xs'
      ? 'h-7 w-7 p-0 rounded-full text-[12px]'
      : size === 'sm'
        ? 'h-8 w-8 p-0 rounded-full text-[13px]'
        : 'h-9 w-9 p-0 rounded-full text-[14px]'
    : size === 'xs'
      ? 'h-7 px-2.5 gap-1 rounded-full text-[12px]'
      : size === 'sm'
        ? 'h-8 px-3.5 gap-1.5 rounded-full text-[13px]'
        : 'h-9 px-4 gap-1.5 rounded-[10px] text-[13.5px]'

  const variantClass =
    variant === 'filled'
      ? 'bg-[var(--ios-button-fill)] text-white shadow-[var(--ios-tint-btn-shadow)] hover:brightness-110'
      : variant === 'tinted'
        ? 'bg-[var(--ios-tint-soft)] text-[var(--ios-tint)] hover:opacity-85'
        : variant === 'destructive'
          ? 'bg-[var(--ios-red-soft)] text-[var(--ios-red)] hover:bg-[var(--ios-red)] hover:text-white'
          : variant === 'plain'
            ? 'bg-transparent text-[var(--ios-tint)] hover:bg-[var(--ios-fill-quaternary)]'
            : 'bg-[var(--ios-fill-tertiary)] text-[var(--ios-label)] hover:bg-[var(--ios-fill-quaternary)]'

  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium outline-none transition-[transform,background-color,color,box-shadow,opacity] duration-150 ease-out active:not-disabled:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] disabled:cursor-not-allowed disabled:opacity-40 ${sizeClass} ${variantClass} ${className}`}
      {...props}
    />
  )
}

/**
 * Refined iOS 26 UISwitch — pure Apple systemGreen when ON, soft translucent fill when OFF.
 */
export function IosSwitch({
  checked,
  onChange,
  ariaLabel,
  size = 'md',
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  ariaLabel?: string
  size?: 'sm' | 'md'
}) {
  const isSm = size === 'sm'
  const trackW = isSm ? 'w-[36px]' : 'w-[44px]'
  const trackH = isSm ? 'h-[22px]' : 'h-[26px]'
  const thumbSize = isSm ? 'h-[18px] w-[18px]' : 'h-[22px] w-[22px]'
  const shiftX = isSm ? (checked ? 14 : 0) : checked ? 18 : 0

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex ${trackH} ${trackW} shrink-0 items-center rounded-full p-[2px] outline-none transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] after:absolute after:-inset-2 after:content-['']`}
      style={{
        backgroundColor: checked ? 'var(--ios-green)' : 'var(--ios-switch-off)',
        boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.1)',
      }}
    >
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ x: shiftX }}
        transition={IOS_SWITCH_SPRING}
        className={`block ${thumbSize} rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.2),0_0.5px_1px_rgba(0,0,0,0.08)]`}
      />
    </button>
  )
}

/**
 * Whisper-quiet monochrome frosted icon well — replaces rainbow candy blocks for Tahoe 26 restraint.
 */
export function IosGlyphWell({
  children,
  tinted = false,
  danger = false,
}: {
  children: ReactNode
  tinted?: boolean
  danger?: boolean
}) {
  return (
    <span
      aria-hidden="true"
      className="opt-well grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] transition-colors"
      style={{
        backgroundColor: danger ? 'var(--ios-red-soft)' : tinted ? 'var(--ios-tint-soft)' : 'var(--ios-fill-tertiary)',
        color: danger ? 'var(--ios-red)' : tinted ? 'var(--ios-tint)' : 'var(--ios-label-secondary)',
      }}
    >
      {children}
    </span>
  )
}

export function IosGroupedSection({
  header,
  headerAction,
  footer,
  children,
  className = '',
}: {
  header?: string
  headerAction?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={className}>
      {(header || headerAction) && (
        <div className="opt-section-title mb-2 flex flex-wrap items-center justify-between gap-3 px-1">
          {header ? (
            <h2 className="text-[14px] font-semibold tracking-[-0.005em] text-[var(--ios-label)]">{header}</h2>
          ) : (
            <span />
          )}
          {headerAction && <div className="min-w-0 max-w-full break-words">{headerAction}</div>}
        </div>
      )}
      <div className="ios-grouped-card overflow-hidden">{children}</div>
      {footer && (
        <div className="mt-2 px-1 text-pretty text-[12px] leading-[1.5] text-[var(--ios-label-tertiary)]">{footer}</div>
      )}
    </section>
  )
}

export function IosListRow({
  title,
  description,
  icon,
  control,
  onClick,
  destructive = false,
  chevron = false,
  isLast = false,
  className = '',
}: {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  control?: ReactNode
  onClick?: () => void
  destructive?: boolean
  chevron?: boolean
  isLast?: boolean
  className?: string
}) {
  const Tag = onClick ? 'button' : 'div'
  const dividerInset = icon ? 'left-[58px]' : 'left-4'

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`opt-row relative flex min-h-[50px] w-full items-center justify-between gap-4 px-4 py-[var(--ios-row-py)] text-left outline-none ${
        onClick
          ? 'cursor-pointer transition-colors duration-100 hover:bg-[var(--ios-fill-quaternary)] active:bg-[var(--ios-fill-tertiary)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ios-tint-ring)]'
          : ''
      } ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {icon && <div className="shrink-0">{icon}</div>}
        <div className="min-w-0 flex-1">
          <div
            className={`text-[13.5px] leading-[1.35] ${
              destructive ? 'font-medium text-[var(--ios-red)]' : 'font-medium text-[var(--ios-label)]'
            }`}
          >
            {title}
          </div>
          {description && (
            <div className="mt-0.5 text-pretty text-[12px] leading-[1.45] text-[var(--ios-label-secondary)]">
              {description}
            </div>
          )}
        </div>
      </div>

      {(control || chevron) && (
        <div className="flex shrink-0 items-center gap-2">
          {control}
          {chevron && <CaretRight size={14} weight="bold" className="text-[var(--ios-label-tertiary)]" />}
        </div>
      )}

      {!isLast && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0 right-0 h-[0.5px] bg-[var(--ios-separator)] ${dividerInset}`}
        />
      )}
    </Tag>
  )
}

export function IosFieldLabel({
  children,
  hint,
  htmlFor,
}: {
  children: ReactNode
  hint?: ReactNode
  htmlFor?: string
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={htmlFor} className="text-[12px] font-medium text-[var(--ios-label-secondary)]">
        {children}
      </label>
      {hint && <span className="text-[11px] text-[var(--ios-label-tertiary)]">{hint}</span>}
    </div>
  )
}

export function IosInput({
  className = '',
  mono = false,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }) {
  return (
    <input
      {...props}
      className={`ios-input px-3 text-[13.5px] ${mono ? 'tw-opt-mono text-[12.5px]' : ''} ${className}`}
    />
  )
}

export function IosSearchField({
  id,
  inputRef,
  value,
  label,
  clearLabel,
  onChange,
  shortcut,
  onKeyDown,
  initialFocus,
}: {
  id: string
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  label: string
  clearLabel: string
  onChange: (value: string) => void
  shortcut?: string
  onKeyDown?: InputHTMLAttributes<HTMLInputElement>['onKeyDown']
  initialFocus?: boolean
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <MagnifyingGlass
        aria-hidden
        size={15}
        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ios-label-tertiary)]"
      />
      <input
        id={id}
        name={id}
        ref={inputRef}
        type="text"
        autoComplete="off"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        data-initial-focus={initialFocus || undefined}
        onKeyDown={onKeyDown}
        placeholder={label}
        className="ios-search-input pl-8 pr-8 text-[13px]"
      />
      {value ? (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
          className="absolute right-2 top-1/2 grid h-4 w-4 -translate-y-1/2 place-items-center rounded-full bg-[var(--ios-label-tertiary)] text-[var(--ios-bg-elevated)] after:absolute after:-inset-2 after:content-['']"
        >
          <X size={10} weight="bold" />
        </button>
      ) : (
        shortcut && (
          <span
            aria-hidden="true"
            className="tw-opt-mono pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] bg-[var(--ios-fill-tertiary)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--ios-label-tertiary)]"
          >
            {shortcut}
          </span>
        )
      )}
    </div>
  )
}

export function IosTextarea({
  className = '',
  mono = false,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean }) {
  return (
    <textarea
      {...props}
      className={`ios-input resize-none px-3 py-2 text-[13.5px] leading-[1.55] ${mono ? 'tw-opt-mono text-[12.5px]' : ''} ${className}`}
    />
  )
}

type NumberProps = {
  min: number
  max: number
  unit: string | ((value: number) => string)
  id?: string
  ariaLabel: string
  decrease: string
  increase: string
}

type StepperProps = NumberProps & {
  optional?: false
  value: number
  onCommit: (value: number) => void
}

type OptionalProps = NumberProps & {
  optional: true
  value?: number
  fallbackValue: number
  defaultLabel: string
  clearLabel: string
  onCommit: (value?: number) => void
}

export function IosStepper(props: StepperProps | OptionalProps) {
  const { value, min, max, unit, ariaLabel } = props
  const autoId = useId()
  const id = props.id ?? autoId
  const input = useRef<HTMLInputElement>(null)
  const { optional } = props
  const [draft, setDraft] = useState<string | null>(null)
  const beforeTyping = useRef(value)
  const text = draft ?? String(value ?? '')
  const placeholder = optional ? String(props.fallbackValue) : ''
  const current = text ? Number(text) : optional ? props.fallbackValue : props.value
  const unitText = typeof unit === 'string' ? unit : unit(current)
  const clamp = (n: number) => Math.min(max, Math.max(min, n))

  function stage(next: number | undefined) {
    const result = next === undefined ? undefined : clamp(next)
    if (result === value) return
    if (result !== undefined) props.onCommit(result)
    else if (optional) props.onCommit(undefined)
  }

  function commit(next: number | undefined) {
    setDraft(null)
    stage(next)
  }

  function adjust(delta: number) {
    const next = clamp(current + delta)
    if (next !== current || draft !== null) commit(next)
  }

  function button(direction: 1 | -1) {
    const down = direction === -1
    const Icon = down ? Minus : Plus
    return (
      <button
        type="button"
        disabled={down ? current <= min : current >= max}
        aria-label={down ? props.decrease : props.increase}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => adjust(direction)}
        className="grid h-full w-[30px] shrink-0 place-items-center text-[var(--ios-label-secondary)] hover:bg-[var(--ios-fill-tertiary)] disabled:cursor-not-allowed disabled:opacity-30"
      >
        <Icon size={13} weight="bold" />
      </button>
    )
  }

  const divider = <span aria-hidden className="h-4 w-px shrink-0 bg-[var(--ios-separator)]" />
  const stepper = (
    <div className="ios-stepper w-[136px]">
      {button(-1)}
      {divider}
      <label htmlFor={id} className="flex h-full min-w-0 flex-1 cursor-text items-center justify-center gap-1">
        <input
          id={id}
          name={id}
          type="text"
          ref={input}
          inputMode="numeric"
          pattern="[0-9]*"
          role="spinbutton"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clamp(current)}
          aria-valuetext={`${clamp(current)} ${unitText}`}
          aria-label={ariaLabel}
          value={text}
          placeholder={placeholder}
          aria-description={optional && !text ? props.defaultLabel : undefined}
          style={{ width: `${Math.max(1, (text || placeholder).length) + 0.5}ch` }}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            if (draft === null) beforeTyping.current = value
            const digits = event.target.value.replace(/[^0-9]/g, '').slice(0, 6)
            setDraft(digits)
            // Keep the raw text while typing, but make Save available on the
            // first keystroke. Empty required fields revert to their last value.
            stage(digits ? Number(digits) : optional ? undefined : beforeTyping.current)
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              if (draft !== null) commit(beforeTyping.current)
              event.currentTarget.select()
            } else if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault()
              adjust((event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 5 : 1))
            }
          }}
          className="min-w-0 bg-transparent text-center text-[13.5px] font-semibold tabular-nums outline-none placeholder:text-[var(--ios-label)]"
        />
        <span className="shrink-0 text-[12px] text-[var(--ios-label-secondary)]">{unitText}</span>
      </label>
      {divider}
      {button(1)}
    </div>
  )
  if (!optional) return stepper

  return (
    <div className="flex w-fit flex-col gap-1.5">
      <IosFieldLabel
        htmlFor={id}
        hint={
          value === undefined ? (
            props.defaultLabel
          ) : (
            <button
              type="button"
              title={`${props.defaultLabel} ${props.fallbackValue}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                commit(undefined)
                input.current?.focus({ preventScroll: true })
              }}
              className="flex items-center gap-0.5 rounded text-[var(--ios-tint)] hover:underline"
            >
              <ArrowCounterClockwise aria-hidden size={12} weight="bold" />
              {props.clearLabel}
            </button>
          )
        }
      >
        {ariaLabel}
      </IosFieldLabel>
      {stepper}
    </div>
  )
}

export function IosSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  ariaLabel,
  id,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  ariaLabel: string
  id?: string
}) {
  const clamped = Math.max(min, Math.min(max, value))
  const percent = ((clamped - min) / (max - min)) * 100

  return (
    <input
      id={id}
      name={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={clamped}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      style={{
        backgroundImage: `linear-gradient(90deg, var(--ios-tint) 0%, var(--ios-tint) ${percent}%, var(--ios-segmented-rail) ${percent}%, var(--ios-segmented-rail) 100%)`,
      }}
      className="ios-slider w-full"
    />
  )
}

export function IosSegmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = 'sm',
  fullWidth = false,
  className = '',
}: {
  value: T
  options: Array<{ value: T; label: ReactNode; title?: string }>
  onChange: (value: T) => void
  ariaLabel?: string
  size?: 'xs' | 'sm'
  fullWidth?: boolean
  className?: string
}) {
  const layoutGroupId = useId()
  return (
    <div
      role="group"
      onKeyDown={choiceKeys}
      aria-label={ariaLabel}
      className={`${fullWidth ? 'flex w-full' : 'inline-flex'} items-center rounded-[10px] bg-[var(--ios-segmented-rail)] p-[3px] ${className}`}
    >
      {options.map((option, idx) => {
        const active = option.value === value
        const nextActive = options[idx + 1]?.value === value
        const showDivider = idx < options.length - 1 && !active && !nextActive
        return (
          <button
            key={option.value}
            type="button"
            title={option.title}
            aria-label={option.title}
            aria-pressed={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`relative z-0 inline-flex items-center justify-center rounded-[7px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] ${
              fullWidth ? 'flex-1' : ''
            } ${
              size === 'xs' ? 'h-[26px] min-w-[28px] px-2.5 text-[11.5px]' : 'h-[28px] min-w-[34px] px-3 text-[12.5px]'
            } ${active ? 'font-semibold text-[var(--ios-label)]' : 'font-medium text-[var(--ios-label-secondary)] hover:text-[var(--ios-label)]'}`}
          >
            {active && (
              <motion.span
                layoutId={`ios-seg-${layoutGroupId}`}
                initial={false}
                transition={IOS_SEG_SPRING}
                className="absolute inset-0 -z-10 rounded-[7px] bg-[var(--ios-segmented-thumb)] shadow-[var(--ios-segmented-shadow)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1 whitespace-nowrap">{option.label}</span>
            {showDivider && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-1/2 h-3 w-[0.5px] -translate-y-1/2 bg-[var(--ios-separator)]"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

export function IosKbdSequence({ shortcut, unboundLabel }: { shortcut: string; unboundLabel: string }) {
  if (!shortcut || shortcut === unboundLabel) {
    return <span className="text-[12.5px] text-[var(--ios-label-tertiary)]">{unboundLabel}</span>
  }

  const tokens = shortcut.split(' + ')
  const symbols = new Map([
    ['Command', '⌘'],
    ['Option', '⌥'],
    ['Shift', '⇧'],
    ['Control', '⌃'],
  ])

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" aria-label={shortcut}>
      {tokens.map((token, idx) => (
        <kbd key={`${token}-${idx}`} className="tw-opt-kbd">
          {symbols.has(token) && <span aria-hidden="true">{symbols.get(token)}</span>}
          {token}
        </kbd>
      ))}
    </span>
  )
}

export function ChromeGroupPill({
  title,
  color,
  fallbackLabel = 'Group',
}: {
  title: string
  color: ChromeGroupColor
  fallbackLabel?: string
}) {
  const swatch = CHROME_GROUP_SWATCH[color]
  return (
    <span
      className="inline-flex min-w-0 max-w-[180px] items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
      style={{
        backgroundColor: swatch.badgeBg,
        color: 'var(--rule-ink)',
        boxShadow: `inset 0 0 0 0.5px ${swatch.dot}30`,
      }}
    >
      <span className="h-[7px] w-[7px] shrink-0 rounded-full" style={{ backgroundColor: swatch.dot }} />
      <span className="truncate">{title.trim() || fallbackLabel}</span>
    </span>
  )
}

export type IosToast = {
  id: number
  phase: 'saved' | 'error'
  label: string
  detail?: string
}

export function IosToastViewport({ toasts }: { toasts: IosToast[] }) {
  return (
    <div className="opt-toasts pointer-events-none fixed z-[31] flex flex-col items-center gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ type: 'spring', duration: 0.24, bounce: 0 }}
            role={toast.phase === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            title={toast.detail}
            className="ios-glass-pill inline-flex max-w-[min(380px,100%)] items-center gap-2 px-4 py-2 text-[13px] font-medium text-[var(--ios-label)]"
          >
            <span
              aria-hidden="true"
              className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-white"
              style={{
                backgroundColor: toast.phase === 'error' ? 'var(--ios-red)' : 'var(--ios-green)',
              }}
            >
              {toast.phase === 'error' ? (
                <span className="text-[10px] font-bold leading-none">!</span>
              ) : (
                <Check size={10} weight="bold" />
              )}
            </span>
            <span className="truncate">{toast.label}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
