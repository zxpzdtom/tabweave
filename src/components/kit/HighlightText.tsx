import type React from 'react'
import { useMemo } from 'react'

export interface HighlightTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  text: string
  highlight: string | string[]
  regexPattern?: RegExp | null
}

/**
 * Adapted from @kit/highlight-text with understated Apple Notes / Safari find highlight styling.
 */
export default function HighlightText({
  text,
  highlight,
  regexPattern = null,
  className = '',
  ...spanProps
}: HighlightTextProps) {
  const segments = useMemo(() => {
    if (regexPattern) {
      const flags = regexPattern.flags.includes('g') ? regexPattern.flags : `${regexPattern.flags}g`
      const globalRe = new RegExp(regexPattern.source, flags)
      const out: Array<{ text: string; matched: boolean }> = []
      let lastIndex = 0
      let guard = 0
      let match: RegExpExecArray | null
      while ((match = globalRe.exec(text)) !== null && guard < 32) {
        guard += 1
        if (match[0].length === 0) {
          globalRe.lastIndex += 1
          continue
        }
        if (match.index > lastIndex) out.push({ text: text.slice(lastIndex, match.index), matched: false })
        out.push({ text: match[0], matched: true })
        lastIndex = match.index + match[0].length
      }
      if (lastIndex < text.length) out.push({ text: text.slice(lastIndex), matched: false })
      return out.length ? out : [{ text, matched: false }]
    }

    const raw = Array.isArray(highlight) ? highlight : highlight.trim().split(/\s+/)
    const terms = [...new Set(raw.map((t) => t.trim()).filter(Boolean))].sort((a, b) => b.length - a.length)
    if (!terms.length) return [{ text, matched: false }]

    const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi')
    return text
      .split(regex)
      .filter(Boolean)
      .map((part) => ({
        text: part,
        matched: terms.some((t) => t.toLowerCase() === part.toLowerCase()),
      }))
  }, [text, highlight, regexPattern])

  return (
    <span className={className} {...spanProps}>
      {segments.map((seg, idx) =>
        seg.matched ? (
          <mark
            key={`h-${idx}`}
            className="rounded-[4px] bg-[var(--ios-highlight-bg)] px-[2px] font-medium text-[var(--ios-label)] [box-decoration-break:clone]"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={`t-${idx}`}>{seg.text}</span>
        ),
      )}
    </span>
  )
}
