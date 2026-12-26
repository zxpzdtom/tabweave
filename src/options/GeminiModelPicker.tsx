import { useEffect, useState } from 'react'
import { CaretRight, Sparkle, SpinnerGap, X } from '@phosphor-icons/react'
import { IosButton } from '../components/options-ui'
import { listGeminiModels, type ModelListResult } from '../lib/ai/connection-test'
import { getChatModel } from '../lib/ai/provider'
import { DEFAULT_GEMINI_AI_GROUPING_MODEL } from '../lib/constants'
import { Modal } from './Modal'
import type { Settings } from './useSettings'

type Props = {
  t: Settings['t']
  apiKey: string
  model: string
  onDismiss: () => void
  onSelect: (model: string) => void
}

export function GeminiModelPicker({ t, apiKey, model, onDismiss, onSelect }: Props) {
  const [result, setResult] = useState<ModelListResult>()
  useEffect(() => {
    const controller = new AbortController()
    void listGeminiModels(apiKey, controller.signal).then((response) => {
      if (!controller.signal.aborted) setResult(response)
    })
    return () => controller.abort()
  }, [apiKey])

  const current = getChatModel('gemini', model)
  const alternatives = result?.ok ? result.models.filter((id) => id !== current) : []
  let message = t.geminiModelsLoading
  if (result?.ok) message = t.geminiModelsEmpty
  else if (result) {
    message = ['notFound', 'invalidReply', 'rejected'].includes(result.issue)
      ? t.geminiModelsFailed
      : t.connection[result.issue]
  }

  return (
    <Modal titleId="opt-gemini-title" className="opt-gemini-dialog" onDismiss={onDismiss}>
      <header className="flex shrink-0 items-center gap-2 px-4 py-3">
        <Sparkle size={20} weight="fill" className="text-[var(--ios-tint)]" aria-hidden />
        <h2 id="opt-gemini-title" className="grow text-[15px] font-semibold">
          {t.geminiModelsTitle}
        </h2>
        <IosButton size="xs" iconOnly aria-label={t.close} onClick={onDismiss}>
          <X size={14} weight="bold" />
        </IosButton>
      </header>
      <div className="soft-scrollbar min-h-0 overflow-y-auto px-3 pb-3">
        {alternatives.length ? (
          <>
            <p className="px-1 pb-3 text-[12px] text-[var(--ios-label-secondary)]">{t.geminiModelsHelp}</p>
            {alternatives.map((id) => (
              <button
                type="button"
                key={id}
                onClick={() => onSelect(id)}
                className="flex w-full items-center gap-2 rounded-[10px] px-2 py-2.5 text-left text-[13px] hover:bg-[var(--ios-tint-soft)]"
              >
                <span className="tw-opt-mono min-w-0 flex-1 wrap-anywhere">{id}</span>
                {id === DEFAULT_GEMINI_AI_GROUPING_MODEL && (
                  <span className="rounded-md bg-[var(--ios-tint-soft)] px-1.5 py-0.5 text-[11px] text-[var(--ios-tint)]">
                    {t.defaultModel}
                  </span>
                )}
                <CaretRight size={14} aria-hidden className="shrink-0 text-[var(--ios-label-tertiary)]" />
              </button>
            ))}
          </>
        ) : (
          <div
            role="status"
            className="flex items-center justify-center gap-2 px-2 py-6 text-[13px] text-[var(--ios-label-secondary)]"
          >
            {!result && <SpinnerGap size={16} className="motion-safe:animate-spin" aria-hidden />}
            {message}
          </div>
        )}
      </div>
    </Modal>
  )
}
