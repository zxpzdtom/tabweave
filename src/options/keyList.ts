import { parseAiGroupingApiKeys } from '../lib/storage'

// IDs are local to this editor. They keep reveal and test states attached to the
// right row after removal without using any part of a secret as a React key.
export type KeyRow = { id: number; value: string }

export function readKeyRows(source: string, start = 0) {
  const keys = parseAiGroupingApiKeys(source)
  const rows = (keys.length ? keys : ['']).map((value, i) => ({ id: start + i, value }))
  return { source, rows, nextId: start + rows.length }
}

export function serializeKeyRows(rows: KeyRow[]) {
  // Both the grouping engine and older versions understand newline-delimited keys.
  return rows
    .map((row) => row.value.trim())
    .filter(Boolean)
    .join('\n')
}

export function addPastedKeys(rows: KeyRow[], index: number, text: string, nextId: number) {
  const existing = new Set(rows.map((row) => row.value.trim()))
  const keys = parseAiGroupingApiKeys(text.replaceAll('，', '\n')).filter((key) => !existing.has(key))
  if (!keys.length) return rows
  const next = [...rows]
  // A batch paste must never overwrite a saved key.
  if (!next[index].value.trim()) next[index] = { ...next[index], value: keys.shift()! }
  next.push(...keys.map((value, i) => ({ id: nextId + i, value })))
  return next
}
