import type { TabSnapshot } from './types'

export interface BookmarkFolderSummary {
  id: string
  title: string
  path: string
  urlCount: number
}

export interface BookmarkMetadata {
  collection?: string
  tags?: string[]
  note?: string
  updatedAt?: number
}

export interface BookmarkItem {
  id: string
  title: string
  url: string
  domain: string
  folderId?: string
  folderTitle: string
  path: string
  dateAdded?: number
  metadata: BookmarkMetadata
  duplicateOf?: string
}

export interface BookmarkLibrary {
  bookmarks: BookmarkItem[]
  folders: BookmarkFolderSummary[]
  collections: string[]
  tags: string[]
  duplicateCount: number
}

export interface BookmarkSaveResult {
  folderId: string
  folderTitle: string
  saved: number
  skipped: number
}

export interface BookmarkRestoreResult {
  folderTitle: string
  opened: number
}

export interface BookmarkDeduplicateResult {
  checked: number
  removed: number
}

const ROOT_FOLDER_TITLE = 'TabWeave'
const METADATA_STORAGE_KEY = 'tabweave.bookmarkMetadata'

function bookmarksAvailable() {
  return typeof chrome !== 'undefined' && Boolean(chrome.bookmarks)
}

function getUsableUrl(url = '') {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (trimmed === 'about:blank' || trimmed.startsWith('chrome://newtab')) return ''
  return trimmed
}

function normalizeBookmarkUrl(url = '') {
  try {
    const parsed = new URL(url)
    parsed.hash = ''
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '')
      parsed.searchParams.sort()
      return parsed.toString().replace(/\/$/, '')
    }
  } catch {
    // Fall through to a trimmed string key for browser-internal URLs.
  }
  return url.trim()
}

function getNodeUrlCount(node: chrome.bookmarks.BookmarkTreeNode): number {
  if (node.url) return 1
  return (node.children ?? []).reduce((total, child) => total + getNodeUrlCount(child), 0)
}

function getDomain(url = '') {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function normalizeTag(tag: string) {
  return tag.trim().replace(/^#/, '').toLowerCase()
}

function normalizeMetadata(metadata?: BookmarkMetadata): BookmarkMetadata {
  return {
    collection: metadata?.collection?.trim() || undefined,
    tags: [...new Set((metadata?.tags ?? []).map(normalizeTag).filter(Boolean))],
    note: metadata?.note?.trim() || undefined,
    updatedAt: metadata?.updatedAt,
  }
}

async function getBookmarkMetadataMap(): Promise<Record<string, BookmarkMetadata>> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return {}
  const result = await chrome.storage.local.get(METADATA_STORAGE_KEY)
  const raw = result[METADATA_STORAGE_KEY]
  if (!raw || typeof raw !== 'object') return {}
  return raw as Record<string, BookmarkMetadata>
}

async function saveBookmarkMetadataMap(metadata: Record<string, BookmarkMetadata>) {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return
  await chrome.storage.local.set({ [METADATA_STORAGE_KEY]: metadata })
}

function collectFolders(
  node: chrome.bookmarks.BookmarkTreeNode,
  parentPath: string[],
  folders: BookmarkFolderSummary[],
) {
  if (node.url) return
  const title = node.title || ROOT_FOLDER_TITLE
  const path = node.id === '0' ? [] : [...parentPath, title]
  const urlCount = getNodeUrlCount(node)
  if (node.id !== '0' && urlCount > 0) {
    folders.push({
      id: node.id,
      title,
      path: path.join(' / '),
      urlCount,
    })
  }
  for (const child of node.children ?? []) collectFolders(child, path, folders)
}

function collectBookmarkUrls(node: chrome.bookmarks.BookmarkTreeNode, urls: chrome.bookmarks.BookmarkTreeNode[] = []) {
  if (node.url) urls.push(node)
  for (const child of node.children ?? []) collectBookmarkUrls(child, urls)
  return urls
}

function collectBookmarksForLibrary(
  node: chrome.bookmarks.BookmarkTreeNode,
  parentPath: string[],
  metadataById: Record<string, BookmarkMetadata>,
  bookmarks: BookmarkItem[],
) {
  if (node.url) {
    const folderTitle = parentPath[parentPath.length - 1] || ROOT_FOLDER_TITLE
    bookmarks.push({
      id: node.id,
      title: node.title || node.url,
      url: node.url,
      domain: getDomain(node.url),
      folderId: node.parentId,
      folderTitle,
      path: parentPath.join(' / '),
      dateAdded: node.dateAdded,
      metadata: normalizeMetadata(metadataById[node.id]),
    })
    return
  }

  const title = node.id === '0' ? '' : node.title || ROOT_FOLDER_TITLE
  const path = title ? [...parentPath, title] : parentPath
  for (const child of node.children ?? []) collectBookmarksForLibrary(child, path, metadataById, bookmarks)
}

async function findRootFolder() {
  const [tree] = await chrome.bookmarks.getTree()
  const queue = [...(tree.children ?? [])]
  while (queue.length > 0) {
    const node = queue.shift()
    if (!node) continue
    if (!node.url && node.title === ROOT_FOLDER_TITLE) return node
    queue.push(...(node.children ?? []))
  }
  return undefined
}

async function getOrCreateRootFolder() {
  const existing = await findRootFolder()
  if (existing) return existing
  return chrome.bookmarks.create({ title: ROOT_FOLDER_TITLE })
}

function getUniqueTabs(tabs: TabSnapshot[]) {
  const seen = new Set<string>()
  const unique: TabSnapshot[] = []
  let skipped = 0

  for (const tab of tabs) {
    const url = getUsableUrl(tab.url)
    if (!url) {
      skipped += 1
      continue
    }
    const key = normalizeBookmarkUrl(url)
    if (seen.has(key)) {
      skipped += 1
      continue
    }
    seen.add(key)
    unique.push({ ...tab, url })
  }

  return { unique, skipped }
}

export async function saveTabsAsBookmarkFolder(title: string, tabs: TabSnapshot[]): Promise<BookmarkSaveResult> {
  if (!bookmarksAvailable()) throw new Error('Chrome bookmarks API is not available')
  const { unique, skipped } = getUniqueTabs(tabs)
  const root = await getOrCreateRootFolder()
  const folderTitle = title.trim() || 'Untitled'
  const folder = await chrome.bookmarks.create({ parentId: root.id, title: folderTitle })

  for (const tab of unique) {
    await chrome.bookmarks.create({
      parentId: folder.id,
      title: tab.title || tab.url,
      url: tab.url,
    })
  }

  return { folderId: folder.id, folderTitle, saved: unique.length, skipped }
}

export async function getBookmarkFolders(): Promise<BookmarkFolderSummary[]> {
  if (!bookmarksAvailable()) return []
  const tree = await chrome.bookmarks.getTree()
  const folders: BookmarkFolderSummary[] = []
  for (const root of tree) collectFolders(root, [], folders)
  return folders.sort((a, b) => b.urlCount - a.urlCount || a.path.localeCompare(b.path))
}

export async function getBookmarkLibrary(): Promise<BookmarkLibrary> {
  if (!bookmarksAvailable()) {
    return { bookmarks: [], folders: [], collections: [], tags: [], duplicateCount: 0 }
  }
  const [tree, metadataById] = await Promise.all([chrome.bookmarks.getTree(), getBookmarkMetadataMap()])
  const folders: BookmarkFolderSummary[] = []
  const bookmarks: BookmarkItem[] = []
  for (const root of tree) {
    collectFolders(root, [], folders)
    collectBookmarksForLibrary(root, [], metadataById, bookmarks)
  }

  const firstByUrl = new Map<string, string>()
  let duplicateCount = 0
  for (const bookmark of bookmarks) {
    const key = normalizeBookmarkUrl(bookmark.url)
    const firstId = firstByUrl.get(key)
    if (firstId) {
      bookmark.duplicateOf = firstId
      duplicateCount += 1
    } else if (key) {
      firstByUrl.set(key, bookmark.id)
    }
  }

  const collections = [...new Set(bookmarks.flatMap((bookmark) => bookmark.metadata.collection ? [bookmark.metadata.collection] : []))]
    .sort((a, b) => a.localeCompare(b))
  const tags = [...new Set(bookmarks.flatMap((bookmark) => bookmark.metadata.tags ?? []))]
    .sort((a, b) => a.localeCompare(b))

  return {
    bookmarks: bookmarks.sort((a, b) => (b.dateAdded ?? 0) - (a.dateAdded ?? 0)),
    folders: folders.sort((a, b) => b.urlCount - a.urlCount || a.path.localeCompare(b.path)),
    collections,
    tags,
    duplicateCount,
  }
}

export async function updateBookmarkMetadata(id: string, metadata: BookmarkMetadata): Promise<void> {
  const metadataById = await getBookmarkMetadataMap()
  metadataById[id] = normalizeMetadata({ ...metadata, updatedAt: Date.now() })
  await saveBookmarkMetadataMap(metadataById)
}

export async function updateBookmarkTitle(id: string, title: string): Promise<void> {
  if (!bookmarksAvailable()) throw new Error('Chrome bookmarks API is not available')
  const trimmed = title.trim()
  if (!trimmed) return
  await chrome.bookmarks.update(id, { title: trimmed })
}

export async function deleteBookmark(id: string): Promise<void> {
  if (!bookmarksAvailable()) throw new Error('Chrome bookmarks API is not available')
  await chrome.bookmarks.remove(id)
  const metadataById = await getBookmarkMetadataMap()
  delete metadataById[id]
  await saveBookmarkMetadataMap(metadataById)
}

export async function restoreBookmarkFolder(folderId: string): Promise<BookmarkRestoreResult> {
  if (!bookmarksAvailable()) throw new Error('Chrome bookmarks API is not available')
  const [folder] = await chrome.bookmarks.getSubTree(folderId)
  if (!folder) throw new Error('Bookmark folder not found')
  const bookmarks = collectBookmarkUrls(folder)
  const urls = bookmarks.flatMap((bookmark) => bookmark.url ? [bookmark.url] : [])
  if (urls.length === 0) return { folderTitle: folder.title || 'Bookmarks', opened: 0 }

  const createdWindow = await chrome.windows.create({ url: urls[0], focused: true })
  if (!createdWindow || typeof createdWindow.id !== 'number') throw new Error('Could not create a browser window')
  const firstTabId = createdWindow.tabs?.find((tab) => typeof tab.id === 'number')?.id
  const createdTabs = await Promise.all(
    urls.slice(1).map((url) => chrome.tabs.create({ windowId: createdWindow.id, url, active: false })),
  )
  const tabIds = [firstTabId, ...createdTabs.map((tab) => tab.id)].filter((id): id is number => typeof id === 'number')
  if (tabIds.length > 0) {
    const groupId = await chrome.tabs.group({ tabIds: tabIds as [number, ...number[]] })
    await chrome.tabGroups.update(groupId, { title: folder.title || 'Bookmarks', color: 'blue', collapsed: false })
  }

  return { folderTitle: folder.title || 'Bookmarks', opened: urls.length }
}

export async function deduplicateBookmarks(): Promise<BookmarkDeduplicateResult> {
  if (!bookmarksAvailable()) throw new Error('Chrome bookmarks API is not available')
  const [tree] = await chrome.bookmarks.getTree()
  const bookmarks = collectBookmarkUrls(tree)
  const seen = new Set<string>()
  let checked = 0
  let removed = 0

  for (const bookmark of bookmarks) {
    if (!bookmark.url) continue
    checked += 1
    const key = normalizeBookmarkUrl(bookmark.url)
    if (!key || !seen.has(key)) {
      if (key) seen.add(key)
      continue
    }
    await chrome.bookmarks.remove(bookmark.id)
    removed += 1
  }

  return { checked, removed }
}
