import { useId, useRef, useState } from 'react'
import { CaretRight, Check, Globe, Plus, X } from '@phosphor-icons/react'
import { IosButton, IosSearchField } from '../components/options-ui'
import type { TabSnapshot } from '../lib/types'
import { Modal } from './Modal'
import type { Settings } from './useSettings'

type Labels = Settings['t']

export function TabIcon({ url }: { url: string }) {
  const [failed, setFailed] = useState('')
  if (typeof chrome === 'undefined' || !chrome.runtime?.id || failed === url || !/^https?:/i.test(url))
    return <Globe size={16} aria-hidden />
  // Resolve from Chrome's local favicon cache, including for discarded tabs.
  const icon = new URL(chrome.runtime.getURL('/_favicon/'))
  icon.searchParams.set('pageUrl', url)
  icon.searchParams.set('size', '32')
  return <img loading="lazy" alt="" src={icon.href} onError={() => setFailed(url)} />
}

export function TabLabel({ url, title, detail }: { url: string; title: string; detail: string }) {
  return (
    <>
      <span className="opt-tab-icon">
        <TabIcon url={url} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13px] font-medium text-[var(--ios-label)]">{title || detail}</span>
        {title && title !== detail && (
          <span className="block truncate text-[11.5px] text-[var(--ios-label-secondary)]">{detail}</span>
        )}
      </span>
    </>
  )
}

export function TabSearch({
  t,
  value,
  onChange,
  focus,
}: {
  t: Labels
  value: string
  onChange: (value: string) => void
  focus?: boolean
}) {
  const id = useId()
  const ref = useRef<HTMLInputElement>(null)
  return (
    <IosSearchField
      id={id}
      inputRef={ref}
      label={t.searchTabs}
      clearLabel={t.clearSearch}
      value={value}
      initialFocus={focus}
      onChange={onChange}
    />
  )
}

export function OpenTabs({
  t,
  tabs,
  describe,
  choose,
  action,
  tools,
  empty,
  dialog,
}: {
  t: Labels
  tabs: TabSnapshot[]
  describe: (tab: TabSnapshot) => { detail: string; added?: boolean; covered?: boolean }
  choose: (tab: TabSnapshot) => void
  action: string
  tools?: React.ReactNode
  empty: string
  dialog?: boolean
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const rows = tabs.map((tab) => ({ tab, ...describe(tab) })).filter(({ detail }) => detail)
  const matches = rows.filter(
    ({ tab, detail }) => !needle || (tab.title + ' ' + tab.url + ' ' + detail).toLowerCase().includes(needle),
  )
  const search = dialog || rows.length > 4 || query.length > 0
  return (
    <div className="opt-tab-browser">
      <div className="opt-tab-tools">
        {tools}
        {search && <TabSearch t={t} value={query} onChange={setQuery} focus={dialog} />}
      </div>
      <div className="opt-tab-results" key={needle}>
        {!matches.length && (
          <p role="status" className="px-3 py-4 text-center text-xs text-[var(--ios-label-secondary)]">
            {needle ? t.noTabsFound : empty}
          </p>
        )}
        {matches.map(({ tab, detail, added, covered }) => (
          <button
            type="button"
            key={tab.id}
            className="opt-tab-choice"
            title={detail}
            disabled={added || covered}
            onClick={() => choose(tab)}
          >
            <TabLabel title={tab.title} url={tab.url} detail={detail} />
            <span className="opt-tab-action">
              {added || covered ? (
                <Check weight="bold" size={13} />
              ) : dialog ? (
                <CaretRight weight="bold" size={12} />
              ) : (
                <Plus weight="bold" size={13} />
              )}
              {covered ? t.siteProtected : added ? t.protectionAdded : action}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function TabPicker({
  t,
  title,
  hint,
  dismiss,
  ...list
}: Omit<React.ComponentProps<typeof OpenTabs>, 'tools' | 'dialog' | 'empty'> & {
  title: string
  hint: string
  dismiss: () => void
}) {
  const id = useId()
  return (
    <Modal titleId={id} onDismiss={dismiss} className="opt-tab-dialog">
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3.5 pb-2">
        <h2 id={id} className="text-[15px] font-semibold">
          {title}
        </h2>
        <IosButton iconOnly aria-label={t.close} onClick={dismiss}>
          <X size={15} />
        </IosButton>
      </header>
      <p className="px-4 pb-3 text-xs leading-5 text-[var(--ios-label-secondary)]">{hint}</p>
      <OpenTabs t={t} dialog empty={t.noTabsAvailable} {...list} />
    </Modal>
  )
}
