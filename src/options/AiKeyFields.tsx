import { useRef, useState, type ReactNode } from 'react'
import { ArrowsClockwise, Copy, Eye, EyeSlash, Plus, ShieldCheck, Trash, X } from '@phosphor-icons/react'
import { IosButton, IosInput } from '../components/options-ui'
import { AiConnectionTest } from './AiConnectionTest'
import { GeminiModelPicker } from './GeminiModelPicker'
import { Modal } from './Modal'
import { addPastedKeys, readKeyRows, serializeKeyRows, type KeyRow } from './keyList'
import type { Settings } from './useSettings'

type Props = {
  settings: Pick<Settings, 'ai' | 't' | 'pushToast'>
  onChange: (apiKey: string) => void
  onModelChange: (model: string) => void
  children: ReactNode
}

export function AiKeyFields({ settings, onChange, onModelChange, children }: Props) {
  const { ai, t, pushToast } = settings
  const [list, setList] = useState(() => readKeyRows(ai.apiKey))
  const [revealed, setRevealed] = useState<number>()
  const [removing, setRemoving] = useState<number>()
  const [modelRow, setModelRow] = useState<number>()
  const container = useRef<HTMLDivElement>(null)
  const { rows, nextId } = list
  const multiple = rows.length > 1
  const count = rows.filter((row) => row.value.trim()).length

  // External changes must also close confirmations and mask any newly arrived keys.
  if (list.source !== ai.apiKey) {
    setList(readKeyRows(ai.apiKey, nextId))
    setRevealed(undefined)
    setRemoving(undefined)
    setModelRow(undefined)
  }

  function focusRow(index: number) {
    requestAnimationFrame(() => {
      const input = container.current?.querySelectorAll<HTMLInputElement>('.opt-key-input input')[index]
      input?.focus()
      input?.select()
    })
  }

  function apply(next: KeyRow[]) {
    const serialized = serializeKeyRows(next)
    // Adding or dismissing an empty row alone is not a storage edit.
    const source = serialized === serializeKeyRows(rows) ? list.source : serialized
    setList({ source, rows: next, nextId: Math.max(nextId, next[next.length - 1].id + 1) })
    if (source !== list.source) onChange(source)
  }

  function add() {
    const empty = rows.findIndex((row) => !row.value.trim())
    setRevealed(undefined)
    if (empty >= 0 && multiple) return focusRow(empty)
    apply([...rows, { id: nextId, value: '' }])
    focusRow(rows.length)
  }

  function edit(index: number, value: string) {
    if (/[,，\r\n]/.test(value)) return
    if (value.trim() && rows.some((row, i) => i !== index && row.value.trim() === value.trim())) {
      pushToast('error', t.duplicateKey)
      return
    }
    apply(rows.map((row, i) => (i === index ? { ...row, value } : row)))
  }

  function remove(index: number) {
    const next = rows.filter((_, i) => i !== index)
    setRemoving(undefined)
    setRevealed(undefined)
    apply(next.length ? next : [{ id: nextId, value: '' }])
    focusRow(Math.max(0, Math.min(index, next.length - 1)))
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value.trim())
      pushToast('saved', t.keyCopied)
    } catch {
      pushToast('error', t.copyKeyFailed)
    }
  }

  return (
    <div className="opt-key-editor" data-multiple={multiple} ref={container}>
      {children}
      <div className="opt-key-heading">
        <label htmlFor="opt-ai-api-key">{t.aiApiKey}</label>
        {count > 1 && (
          <span className="opt-key-count" title={t.aiApiKeyCount.replace('{count}', String(count))}>
            {count}
          </span>
        )}
        {count > 1 && (
          <span className="opt-key-rotation">
            <ArrowsClockwise size={13} aria-hidden />
            {t.rotateKeys}
          </span>
        )}
        <IosButton variant="plain" size="xs" onClick={add}>
          <Plus size={13} weight="bold" aria-hidden />
          {t.addKey}
        </IosButton>
      </div>
      <div className="opt-key-rows soft-scrollbar">
        {rows.map(({ id, value }, index) => {
          const number = String(index + 1)
          const label = t.keyNumber.replace('{number}', number)
          const visible = revealed === id
          const key = value.trim()
          const suffix = multiple && !visible && key.length > 8 ? key.slice(-4) : ''
          const removeLabel = t.removeKey.replace('{number}', number)
          const showLabel = visible ? t.aiApiKeyHide : t.aiApiKeyShow
          const removeButton = (
            <button
              className="opt-key-remove"
              type="button"
              aria-label={removeLabel}
              title={removeLabel}
              onClick={() => (key ? setRemoving(index) : remove(index))}
            >
              {key ? <Trash size={15} /> : <X size={14} weight="bold" />}
            </button>
          )
          const inputId = index === 0 ? 'opt-ai-api-key' : 'opt-ai-api-key-' + number
          return (
            <div key={id} role="group" aria-label={label} className="opt-key-row">
              <div className="opt-key-field">
                {multiple && (
                  <span aria-hidden className="opt-key-index">
                    {number.padStart(2, '0')}
                  </span>
                )}
                <div className="opt-key-input" data-masked={!!suffix}>
                  <IosInput
                    id={inputId}
                    name={inputId}
                    mono
                    aria-label={multiple ? label : t.aiApiKey}
                    aria-description={suffix ? t.revealSuffix.replace('{suffix}', suffix) : undefined}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    type={visible ? 'text' : 'password'}
                    value={value}
                    placeholder={t.keyPlaceholder}
                    onChange={(event) => edit(index, event.target.value)}
                    onPaste={(event) => {
                      const text = event.clipboardData.getData('text/plain').trim()
                      if (!/[,，\r\n]/.test(text)) return
                      event.preventDefault()
                      const next = addPastedKeys(rows, index, text, nextId)
                      if (next === rows) return pushToast('error', t.duplicateKey)
                      setRevealed(undefined)
                      apply(next)
                      event.currentTarget.blur()
                    }}
                    onKeyDown={(event) => {
                      if (event.nativeEvent.isComposing) return
                      if (event.key === 'Escape' && multiple && !key) {
                        event.preventDefault()
                        remove(index)
                      } else if (event.key === 'Enter') {
                        event.preventDefault()
                        event.currentTarget.blur()
                      }
                    }}
                  />
                  {suffix && (
                    <span aria-hidden className="opt-key-mask tw-opt-mono">
                      <span>•••• </span>•••• <b>{suffix}</b>
                    </span>
                  )}
                  <div className="opt-key-actions">
                    <button
                      type="button"
                      title={showLabel}
                      aria-label={showLabel}
                      aria-pressed={visible}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setRevealed(visible ? undefined : id)}
                    >
                      {visible ? <EyeSlash size={15} /> : <Eye size={15} />}
                    </button>
                    <button
                      type="button"
                      disabled={!key}
                      title={t.copyKey}
                      aria-label={t.copyKey}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => void copy(key)}
                    >
                      <Copy size={14} />
                    </button>
                    {!multiple && key && removeButton}
                  </div>
                </div>
              </div>
              <AiConnectionTest
                provider={ai.provider}
                baseUrl={ai.baseUrl}
                model={ai.model}
                apiKey={key}
                onChooseModel={ai.provider === 'gemini' ? () => setModelRow(index) : undefined}
                labels={t.connection}
                compact={multiple}
              />
              {multiple && removeButton}
            </div>
          )
        })}
      </div>
      {multiple && (
        <div className="opt-key-note">
          <ShieldCheck size={16} weight="duotone" aria-hidden />
          {t.connection.hint}
        </div>
      )}
      {modelRow !== undefined && (
        <GeminiModelPicker
          apiKey={rows[modelRow].value}
          model={ai.model}
          t={t}
          onDismiss={() => setModelRow(undefined)}
          onSelect={(model) => {
            setModelRow(undefined)
            onModelChange(model)
            requestAnimationFrame(() => {
              container.current?.querySelectorAll<HTMLButtonElement>('.opt-ai-test-action button')[modelRow]?.focus()
            })
          }}
        />
      )}
      {removing !== undefined && (
        <Modal className="opt-confirm text-center" titleId="opt-remove-key" onDismiss={() => setRemoving(undefined)}>
          <h2 id="opt-remove-key" className="shrink-0 px-5 pt-5 text-[16px] font-semibold">
            {t.removeKeyTitle.replace('{number}', String(removing + 1))}
          </h2>
          <p className="min-h-0 overflow-auto px-5 pt-1.5 text-pretty text-[13px] text-[var(--ios-label-secondary)]">
            {t.removeKeyBody}
          </p>
          <div className="grid shrink-0 grid-cols-2 gap-2 p-4">
            <IosButton size="md" onClick={() => setRemoving(undefined)}>
              {t.cancel}
            </IosButton>
            <IosButton size="md" variant="destructive" onClick={() => remove(removing)}>
              {t.delete}
            </IosButton>
          </div>
        </Modal>
      )}
    </div>
  )
}
