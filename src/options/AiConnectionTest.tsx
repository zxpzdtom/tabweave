import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle, Pulse, ShieldCheck, SpinnerGap, StopCircle, WarningCircle } from '@phosphor-icons/react'
import { IosButton } from '../components/options-ui'
import { testAiConnection, type ConnectionConfig, type ConnectionResult } from '../lib/ai/connection-test'
import type { Settings } from './useSettings'

type Props = ConnectionConfig & {
  compact?: boolean
  onChooseModel?: () => void
  labels: Settings['t']['connection']
}

type Attempt = { config: ConnectionConfig; result?: ConnectionResult }

export function AiConnectionTest({ provider, model, baseUrl, apiKey, compact, onChooseModel, labels }: Props) {
  const [attempt, setAttempt] = useState<Attempt>()
  const active = useRef<AbortController | null>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const local = provider === 'chromeBuiltIn'
  const config = useMemo(() => ({ provider, model, baseUrl, apiKey }), [provider, model, baseUrl, apiKey])

  // A late reply must never validate an edited key, model or endpoint.
  useLayoutEffect(() => {
    return () => {
      active.current?.abort()
      active.current = null
    }
  }, [config])

  async function toggleTest() {
    if (active.current) {
      active.current.abort()
      active.current = null
      setAttempt(undefined)
      return
    }
    const controller = new AbortController()
    active.current = controller
    setAttempt({ config })
    const result = await testAiConnection(config, controller.signal)
    if (controller.signal.aborted) return
    active.current = null
    setAttempt({ config, result })
  }

  const current = attempt?.config === config ? attempt : undefined
  const result = current?.result
  useLayoutEffect(() => {
    // An error adds a line below the row. Keep it visible if the user is still testing this key.
    const message = feedback.current
    if (!compact || !result || result.ok || !message?.parentElement?.matches(':focus-within')) return
    const button = document.activeElement?.getBoundingClientRect()
    if (button && button.bottom > 0 && button.top < window.innerHeight) {
      message.scrollIntoView({ block: 'nearest' })
    }
  }, [compact, result])

  const running = !!current && !result
  const action = running ? labels.stop : local ? labels.testLocal : labels.test
  const hint = local ? labels.localHint : labels.hint
  const chooseModel = result?.ok === false && result.issue === 'notFound' ? onChooseModel : undefined
  const status = running ? labels.running : result?.ok ? labels.success : result ? labels[result.issue] : hint
  const StatusIcon = running ? SpinnerGap : result?.ok ? CheckCircle : result ? WarningCircle : ShieldCheck

  return (
    <div className="opt-ai-test">
      <div
        ref={feedback}
        className="opt-ai-test-status"
        data-state={running ? 'pending' : result?.ok ? 'success' : result ? 'error' : 'idle'}
      >
        <div className="flex items-center gap-[inherit]" role="status" aria-atomic="true">
          <StatusIcon
            aria-hidden
            size={16}
            weight={result ? 'fill' : 'duotone'}
            className={running ? 'motion-safe:animate-spin' : ''}
          />
          <span>
            <span className={compact && (result?.ok || running) ? 'sr-only' : undefined}>
              {chooseModel ? labels.geminiNotFound : status}
            </span>
            {result?.ok && (
              <span className="whitespace-nowrap tabular-nums">
                {!compact && ' · '}
                {result.elapsedMs} ms
              </span>
            )}
            {result && !result.ok && result.status && (
              <span className="ml-1.5 whitespace-nowrap rounded-md bg-[var(--ios-red-soft)] px-1.5 py-0.5 text-[11px] tabular-nums">
                HTTP {result.status}
              </span>
            )}
          </span>
        </div>
        {chooseModel && (
          <IosButton variant="tinted" size="xs" onClick={chooseModel} aria-haspopup="dialog">
            {labels.chooseModel}
          </IosButton>
        )}
      </div>
      <div className="opt-ai-test-action">
        <IosButton variant="tinted" size="xs" onClick={toggleTest} title={running ? labels.stop : hint}>
          {running ? <StopCircle size={15} weight="bold" /> : <Pulse size={15} weight="bold" />}
          {action}
        </IosButton>
      </div>
    </div>
  )
}
