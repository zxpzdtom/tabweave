import { useState, useRef } from 'react'
import { getDefaultAiGroupingPrompt } from '../lib/constants'
import { getLanguageName, resolveLanguage } from '../lib/i18n'
import { type Settings } from './useSettings'
import { Modal } from './Modal'

export function AiPromptEditor({
  settings,
  dismiss,
  onDone,
}: {
  settings: Settings
  dismiss: () => void
  onDone: (prompt: string) => void
}) {
  const { t, preferences, ai } = settings
  const [draft, setDraft] = useState(ai.customPrompt)
  const input = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const defaultPrompt = getDefaultAiGroupingPrompt(resolveLanguage(preferences.languageMode))
  const hints: Record<string, string> = {
    '{{language}}': getLanguageName(preferences.languageMode),
    '{{minTabs}}': String(ai.groupMinTabs),
    '{{tabCount}}': t.tabCountHint,
  }

  function insert(text: string, replaceAll = false) {
    const editor = input.current!
    editor.focus()
    if (replaceAll) editor.select()
    // In Chromium insertText joins the native textarea undo stack, including IME edits.
    if (!document.execCommand('insertText', false, text)) {
      editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end')
      setDraft(editor.value)
    }
  }

  return (
    <Modal titleId="prompt-title" onDismiss={dismiss}>
      <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-[var(--ios-separator)] px-5 py-3.5">
        <button
          type="button"
          onClick={dismiss}
          className="justify-self-start text-[14px] font-medium text-[var(--ios-label-secondary)] transition-colors hover:text-[var(--ios-label)]"
        >
          {t.cancel}
        </button>
        <h2 id="prompt-title" className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--ios-label)]">
          {t.aiPromptTitle}
        </h2>
        <button
          type="button"
          onClick={() => onDone(draft.trim() ? draft : defaultPrompt)}
          className="justify-self-end text-[14px] font-semibold text-[var(--ios-tint)] transition-opacity hover:opacity-75"
        >
          {t.doneLabel}
        </button>
      </div>

      <div className="min-h-0 space-y-3.5 overflow-auto p-5">
        <p className="text-pretty text-[12.5px] leading-[1.5] text-[var(--ios-label-secondary)]">{t.aiPromptDesc}</p>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['{{language}}', '{{minTabs}}', '{{tabCount}}'] as const).map((token) => (
              <button
                key={token}
                type="button"
                title={hints[token]}
                onClick={() => insert(token)}
                className="tw-opt-mono rounded-full bg-[var(--ios-tint-soft)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--ios-tint)] transition-opacity hover:opacity-80"
              >
                + {token}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => insert(defaultPrompt, true)}
            className="text-[12.5px] font-medium text-[var(--ios-tint)] transition-opacity hover:opacity-75"
          >
            {t.aiPromptReset}
          </button>
        </div>

        <div className="tw-opt-prompt-editor relative">
          <div ref={mirror} aria-hidden="true" className="opt-prompt-mirror">
            {draft
              .split(/(\{\{\s*(?:language|minTabs|tabCount)\s*\}\})/g)
              .map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))}
            {'\n'}
          </div>
          <textarea
            ref={input}
            data-initial-focus
            spellCheck={false}
            aria-label={t.aiPromptTitle}
            value={draft}
            placeholder={defaultPrompt}
            onChange={(event) => setDraft(event.target.value)}
            onScroll={(event) => {
              mirror.current!.scrollTop = event.currentTarget.scrollTop
            }}
          />
        </div>
      </div>
    </Modal>
  )
}
