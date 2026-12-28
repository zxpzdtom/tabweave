import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'

// Load the extension's TypeScript directly using the project's normal build tools.
const vite = await createServer({
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(async () => {
  delete globalThis.chrome
  await vite.close()
})

const { draftChanges, changedSections } = await vite.ssrLoadModule('/src/options/draft.ts')
const { commitOptions, mergeRuleChanges, groupEffects } = await vite.ssrLoadModule('/src/lib/options-changes.ts')
const { getRules, saveRules, getPreferences, getAiGroupingSettings, consumeAiGroupingApiKey } =
  await vite.ssrLoadModule('/src/lib/storage.ts')
const { getRuleMinimumTabs, ungroupFallbackGroupsBelowThreshold, getConditionValue, testPattern } =
  await vite.ssrLoadModule('/src/lib/grouping.ts')
const { DEFAULT_RULES, STORAGE_KEYS, DEFAULT_GEMINI_AI_GROUPING_MODEL } =
  await vite.ssrLoadModule('/src/lib/constants.ts')
const { readKeyRows, addPastedKeys, serializeKeyRows } = await vite.ssrLoadModule('/src/options/keyList.ts')
const { testAiConnection, listGeminiModels } = await vite.ssrLoadModule('/src/lib/ai/connection-test.ts')
const { articleOrigin, contextForTab, isArticleCandidate, PAGE_CONTEXT_ORIGINS, promptUrl, sitePattern } =
  await vite.ssrLoadModule('/src/lib/ai/context.ts')
const { collectPageSamples } = await vite.ssrLoadModule('/src/lib/ai/plan-request.ts')
const { generateAiGroupingPlan, normalizeAiGroupingPlan, applyAiGroupingPlan } =
  await vite.ssrLoadModule('/src/lib/ai/grouping.ts')
const { matchesWhitelist, hibernateTabs } = await vite.ssrLoadModule('/src/lib/hibernation.ts')
const { protectionFromLine, sameProtection, sleepValue, webAddress, windowTabs, tabPattern, tabValue, appendPattern } =
  await vite.ssrLoadModule('/src/options/tabChoices.ts')
const { emptySample, getRulePreview, previewAddress } = await vite.ssrLoadModule('/src/options/rulePreview.ts')
const { parseConfig } = await vite.ssrLoadModule('/src/options/config.ts')

const { inferRuleIcon, resolveRuleIcon } = await vite.ssrLoadModule('/src/lib/rule-icons.ts')
const { filterRuleIcons, RULE_ICON_KEYS, CATEGORY_KEYS } = await vite.ssrLoadModule('/src/lib/rule-icon-catalog.ts')

function area() {
  const values = {}
  return {
    async get(key) {
      return { [key]: structuredClone(values[key]) }
    },
    async set(items) {
      Object.assign(values, structuredClone(items))
    },
  }
}
beforeEach(() => {
  globalThis.chrome = { storage: { local: area(), sync: area() } }
})

const [first, second] = DEFAULT_RULES
const custom = { ...second, id: 'custom', name: 'custom' }

test('an empty override uses the same minimum as the grouping engine', () => {
  assert.equal(getRuleMinimumTabs(first, 6), 6)
  assert.equal(getRuleMinimumTabs(custom, 6), 1)
  assert.equal(getRuleMinimumTabs({ ...custom, minTabs: 4 }, 6), 4)
})

test('open-tab preview picks the requested title, domain or URL', () => {
  const tab = { title: 'Work', url: 'https://www.example.org/docs' }
  assert.equal(getConditionValue({ target: 'title' }, tab), 'Work')
  assert.equal(getConditionValue({ target: 'domain' }, tab), 'example.org')
  assert.equal(getConditionValue({ target: 'url' }, tab), tab.url)
})

test('changing threshold keeps eligible groups and releases only undersized groups per window', async () => {
  const tabs = [1, 1, 1, 2, 2].map((windowId, i) => ({
    windowId,
    id: i + 1,
    groupId: windowId,
    url: 'https://github.com/repo',
  }))
  const ungrouped = []
  chrome.tabs = {
    query: async ({ windowId }) => tabs.filter((tab) => tab.windowId === windowId),
    ungroup: async (ids) => ungrouped.push(...ids),
  }
  chrome.tabGroups = { query: async ({ windowId }) => [{ id: windowId, title: second.groupTitle }] }
  await ungroupFallbackGroupsBelowThreshold([second], tabs, 3)
  assert.deepEqual(ungrouped, [4, 5])
})

test('import accepts existing exports and rejects invalid or ambiguous rows before saving', () => {
  const parse = (rules, preferences) => parseConfig(JSON.stringify({ rules, preferences }))
  assert.equal(parse(DEFAULT_RULES).rules.length, DEFAULT_RULES.length)
  assert.throws(() => parse([first, first]))
  assert.throws(() => parse([custom], { syncRules: 'no' }))
  for (const patch of [{ color: 'invalid' }, { mode: '???' }, { target: 'unknown' }, { id: '' }, { minTabs: -1 }]) {
    assert.throws(() => parse([{ ...custom, ...patch }]))
  }
  const condition = { id: '1', pattern: 'x', mode: 'contains', target: 'url' }
  assert.throws(() => parse([{ ...custom, conditions: [condition, condition] }]))
})

test('edited built-ins survive saving and reloading', async () => {
  const rules = (await getRules()).filter((rule) => ['video-default', 'chrome-management-default'].includes(rule.id))
  assert.equal(rules.length, 2)
  for (const rule of rules) {
    rule.name = 'my rule'
    rule.conditions[0].pattern = 'local.test'
  }
  await saveRules(rules)
  assert.deepEqual(await getRules(), rules)
})

test('independent edits, deletion and reorder from different tabs survive a rebase', () => {
  const base = { ...first, minTabs: 3 }
  const current = [{ ...base, name: 'another edit' }, custom, second]
  const merged = mergeRuleChanges(current, { before: [base, second], after: [second, first] })
  assert.deepEqual(
    merged.map((r) => r.id),
    [second.id, custom.id, first.id],
  )
  assert.equal(merged[2].name, 'another edit')
  assert.equal(merged[2].minTabs, undefined)
  assert.deepEqual(mergeRuleChanges([custom], { before: [first], after: [{ ...first, name: 'stale' }] }), [custom])
})

test('sync migration, import, and reset run in order and preserve unrelated preferences', async () => {
  const before = await getRules()
  await Promise.all([
    commitOptions({ preferences: { syncRules: true, themeMode: 'dark' } }),
    commitOptions({ rules: { before, after: [custom], replace: true } }),
  ])
  const synced = await chrome.storage.sync.get(STORAGE_KEYS.rules)
  assert.deepEqual(
    synced[STORAGE_KEYS.rules].map((rule) => rule.id),
    [custom.id],
  )
  await commitOptions({ preferences: { syncRules: false }, rules: { before: [custom], after: before, replace: true } })
  assert.deepEqual(await getRules(), before)
  assert.equal((await getPreferences()).themeMode, 'dark')
})

test('provider changes merge independent model and key edits and keep credentials local', async () => {
  await commitOptions({ ai: { apiKeys: { openai: 'example' }, models: { openai: 'model-a' } } })
  await commitOptions({ ai: { provider: 'gemini', apiKeys: { gemini: 'example2' } } })
  await commitOptions({ ai: { models: { openai: 'model-b' } } })
  const ai = await getAiGroupingSettings()
  assert.equal(ai.provider, 'gemini')
  assert.equal(ai.apiKey, 'example2')
  assert.equal(ai.apiKeys.openai, 'example')
  assert.equal(ai.models.openai, 'model-b')
  assert.equal(
    (await chrome.storage.sync.get(STORAGE_KEYS.aiGroupingSettings))[STORAGE_KEYS.aiGroupingSettings],
    undefined,
  )
})

test('a new rule can be dragged before its first save without being pinned to the top', () => {
  const before = [first, second]
  const after = [second, custom, first]
  assert.deepEqual(mergeRuleChanges(before, { before, after }), after)
  assert.deepEqual(mergeRuleChanges(after, { before, after }), after)
})

test('reset works even if the old rules cannot be read', async () => {
  await chrome.storage.local.set({ [STORAGE_KEYS.rules]: [null] })
  await commitOptions({ rules: { before: [], after: [custom], replace: true } })
  assert.equal((await getRules())[0].id, custom.id)
})

const blank = { ...custom, name: '新规则', groupTitle: '', pattern: 'example.com' }

test('automatic icons preserve the ten built-in categories and their copies without relying on IDs', () => {
  const expected = ['chrome', 'github', 'docs', 'ai', 'design', 'notes', 'mail', 'video', 'images', 'local']
  assert.deepEqual(
    DEFAULT_RULES.map((rule) => resolveRuleIcon(rule).key),
    expected,
  )
  const copies = DEFAULT_RULES.map((rule) => ({ ...rule, id: rule.id + '-copy', name: rule.name + ' 副本' }))
  assert.deepEqual(
    copies.map((rule) => resolveRuleIcon(rule).key),
    expected,
  )
})

test('automatic icons follow names, groups and all conditions, including escaped domains', () => {
  assert.equal(inferRuleIcon(blank), 'browser')
  assert.equal(inferRuleIcon({ ...blank, name: '闲鱼和淘宝' }), 'shopping')
  assert.equal(inferRuleIcon({ ...blank, name: 'Gmail' }), 'mail')
  assert.equal(inferRuleIcon({ ...blank, name: 'Daily tasks' }), 'browser')
  assert.equal(inferRuleIcon({ ...blank, groupTitle: '音乐' }), 'music')
  assert.equal(inferRuleIcon({ ...blank, pattern: 'https://www.FIGMA.com/design/' }), 'figma')
  assert.equal(
    inferRuleIcon({
      ...blank,
      groupTitle: 'Work',
      conditions: [
        { id: '1', target: 'title', mode: 'contains', pattern: 'Example' },
        { id: '2', target: 'domain', mode: 'regex', pattern: '^github\\.com$' },
      ],
    }),
    'github',
  )
  assert.equal(
    inferRuleIcon({
      ...blank,
      pattern: 'example',
      conditions: [{ id: '1', target: 'title', mode: 'contains', pattern: '音乐收藏' }],
    }),
    'music',
  )
})

test('the six icon categories cover all 120 keys and preserve existing saved selections', () => {
  assert.equal(CATEGORY_KEYS.length, 6)
  assert.equal(RULE_ICON_KEYS.length, 120)
  assert.deepEqual(
    CATEGORY_KEYS.flatMap((category) => filterRuleIcons('', category)),
    RULE_ICON_KEYS,
  )
  const legacy = [
    'browser',
    'folder',
    'work',
    'star',
    'heart',
    'tag',
    'docs',
    'notes',
    'mail',
    'calendar',
    'chat',
    'cloud',
    'code',
    'local',
    'ai',
    'design',
    'images',
    'search',
    'shopping',
    'video',
    'music',
    'games',
    'finance',
    'news',
    'github',
    'gitlab',
    'figma',
    'notion',
    'chrome',
    'openai',
    'wechat',
    'telegram',
    'slack',
    'youtube',
    'spotify',
    'drive',
  ]
  for (const icon of legacy) assert.ok(RULE_ICON_KEYS.includes(icon))
  for (const icon of RULE_ICON_KEYS) {
    const [rule] = parseConfig(JSON.stringify({ rules: [{ ...custom, icon }] })).rules
    assert.equal(rule.icon, icon)
    assert.equal(resolveRuleIcon(rule).key, icon)
  }
})

test('icon search supports names, domains, aliases and categories, with exact names first', () => {
  for (const [query, expected] of [
    ['  XHS ', 'xiaohongshu'],
    ['小红书', 'xiaohongshu'],
    ['B站', 'bilibili'],
    ['goofish.com', 'xianyu'],
    ['ChatGPT', 'openai'],
    ['Google Drive', 'drive'],
    ['谷歌', 'google'],
    ['WiFi', 'wifi'],
    ['X', 'twitter'],
    ['https://www.github.com/org/repo', 'github'],
    ['搜索', 'search'],
    ['购物', 'shopping'],
  ]) {
    assert.equal(filterRuleIcons(query)[0], expected, query)
  }
  assert.deepEqual(filterRuleIcons('购物', 'life'), ['shopping'])
  assert.deepEqual(filterRuleIcons('购物', 'tech'), [])
  assert.deepEqual(filterRuleIcons('unmatched-query'), [])
})

test('specific sites and topics are recognized without masking related Google or Baidu services', () => {
  for (const [pattern, expected] of [
    ['https://www.goofish.com/', 'xianyu'],
    ['淘宝店铺', 'taobao'],
    ['XHS', 'xiaohongshu'],
    ['b23.tv', 'bilibili'],
    ['www.bilibili.com', 'bilibili'],
    ['哔哩哔哩与抖音', 'video'],
    ['^www\\.google\\.com$', 'google'],
    ['drive.google.com', 'drive'],
    ['mail.google.com', 'mail'],
    ['docs.google.com', 'docs'],
    ['calendar.google.com', 'calendar'],
    ['maps.google.com', 'maps'],
    ['pan.baidu.com', 'cloud'],
    ['baidu.com', 'baidu'],
    ['数据库', 'database'],
    ['docker.com', 'container'],
    ['旅行计划', 'travel'],
    ['物流追踪', 'delivery'],
    ['课程学习', 'study'],
    ['www.zhihu.com', 'zhihu'],
  ]) {
    assert.equal(inferRuleIcon({ ...blank, pattern }), expected, pattern)
    assert.equal(inferRuleIcon({ ...blank, name: pattern }), expected, pattern)
  }
})

test('manual icon overrides auto until removed, survives sync and export, and does not overwrite another field', async () => {
  const chosen = { ...custom, icon: 'heart' }
  assert.equal(resolveRuleIcon(chosen).key, 'heart')
  const exported = JSON.stringify({ rules: [chosen] })
  const imported = parseConfig(exported).rules
  await commitOptions({ preferences: { syncRules: true }, rules: { before: [], after: imported, replace: true } })
  const [stored] = await getRules()
  assert.equal(stored.icon, 'heart')
  const current = { ...stored, name: 'renamed' }
  const auto = JSON.parse(JSON.stringify({ ...stored, icon: undefined }))
  const [reset] = mergeRuleChanges([current], { before: [stored], after: [auto] })
  assert.equal(reset.name, 'renamed')
  assert.ok(!Object.hasOwn(reset, 'icon'))
  assert.equal(resolveRuleIcon(reset).key, 'github')
  assert.equal(mergeRuleChanges([stored], { before: [custom], after: [{ ...custom, color: 'pink' }] })[0].icon, 'heart')
})

test('unsupported icon names fall back to automatic without breaking an imported rule', () => {
  for (const icon of ['future-icon', 'constructor', '__proto__', null, 42]) {
    const [rule] = parseConfig(JSON.stringify({ rules: [{ ...custom, icon }] })).rules
    assert.equal(rule.icon, undefined)
    assert.equal(resolveRuleIcon(rule).key, 'github')
  }
})

test('unrecognized rules use a local initial only when a meaningful label or domain is available', () => {
  assert.equal(resolveRuleIcon(blank).initial, undefined)
  assert.equal(resolveRuleIcon({ ...blank, name: '花园' }).initial, '花')
  assert.equal(resolveRuleIcon({ ...blank, name: 'New rule', pattern: 'https://www.zebra.example/' }).initial, 'Z')
  assert.equal(resolveRuleIcon({ ...blank, groupTitle: 'Atlas' }).initial, 'A')
  assert.equal(resolveRuleIcon({ ...blank, name: '花园', icon: 'browser' }).initial, undefined)
})

test('legacy keys open as distinct ordered rows, with blank drafts excluded from storage', () => {
  const legacy = readKeyRows(' first, second, ,first\nthird\r\n')
  assert.deepEqual(
    legacy.rows.map((row) => row.value),
    ['first', 'second', 'third'],
  )
  assert.equal(serializeKeyRows([...legacy.rows, { id: legacy.nextId, value: '  ' }]), 'first\nsecond\nthird')
  const empty = readKeyRows('')
  assert.equal(empty.rows.length, 1)
  assert.equal(serializeKeyRows(empty.rows), '')
})

test('batch paste keeps existing keys, deduplicates and assigns stable row identities', () => {
  const { rows, nextId } = readKeyRows('one\ntwo\nthree')
  const retained = rows.filter((row) => row.value !== 'two')
  const pasted = addPastedKeys(retained, 0, ' three\nfour\nfour，five ', nextId)
  assert.equal(serializeKeyRows(pasted), 'one\nthree\nfour\nfive')
  assert.deepEqual(
    pasted.map((row) => row.id),
    [0, 2, 3, 4],
  )
  assert.equal(addPastedKeys(retained, 1, 'one,three', nextId), retained)
  const blank = readKeyRows('')
  assert.equal(serializeKeyRows(addPastedKeys(blank.rows, 0, 'a\r\nb\nc', blank.nextId)), 'a\nb\nc')
})

test('edited key lists still rotate in order and clearing the final key stays local to the provider', async () => {
  const apiKey = serializeKeyRows(readKeyRows('one, two,three').rows)
  await commitOptions({ ai: { provider: 'gemini', apiKeys: { gemini: apiKey, openai: 'separate' } } })
  const ai = await getAiGroupingSettings()
  const used = []
  for (let i = 0; i < 4; i++) used.push(await consumeAiGroupingApiKey(ai))
  assert.deepEqual(used, ['one', 'two', 'three', 'one'])
  await commitOptions({ ai: { apiKeys: { gemini: '' } } })
  const cleared = await getAiGroupingSettings()
  assert.equal(cleared.apiKey, '')
  assert.equal(cleared.apiKeys.openai, 'separate')
  assert.equal(await consumeAiGroupingApiKey(cleared), '')
  assert.equal(
    (await chrome.storage.sync.get(STORAGE_KEYS.aiGroupingSettings))[STORAGE_KEYS.aiGroupingSettings],
    undefined,
  )
})

const testConfig = { provider: 'gemini', apiKey: 'test-key', model: ' test-model ', baseUrl: '' }
const checkConnection = (patch = {}, signal = new AbortController().signal) =>
  testAiConnection({ ...testConfig, ...patch }, signal)

test('replace only the old Google default, including legacy single-model and inactive provider settings', async () => {
  const old = 'gemini-2.5-flash'
  const current = DEFAULT_GEMINI_AI_GROUPING_MODEL
  assert.equal(current, 'gemini-3.5-flash-lite')
  const read = async (value) => {
    await chrome.storage.local.set({ [STORAGE_KEYS.aiGroupingSettings]: value })
    return getAiGroupingSettings()
  }
  for (const saved of [{}, { model: old }, { models: { gemini: old } }]) {
    const ai = await read({ provider: 'gemini', apiKey: 'first,second', ...saved })
    assert.equal(ai.model, current)
    assert.equal(ai.models.gemini, current)
    assert.equal(ai.apiKey, 'first,second')
  }
  const inactive = await read({ provider: 'compatible', model: old, models: { gemini: old } })
  assert.equal(inactive.model, old)
  assert.equal(inactive.models.gemini, current)
  const custom = await read({ provider: 'gemini', model: old, models: { gemini: old + '-lite' } })
  assert.equal(custom.model, old + '-lite')
})

test('Gemini testing and AI grouping use the same bare model ID and endpoint without sampling overrides', async (t) => {
  chrome.windows = { getLastFocused: async () => ({ id: 7 }) }
  chrome.tabs = {
    query: async () => [
      { id: 12, windowId: 7, url: 'https://example.org/', title: 'Private tab' },
      { id: 14, windowId: 7, url: 'https://docs.example.org/' },
    ],
  }
  chrome.tabGroups = { query: async () => [] }
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: '{"groups":[],"ungroupedTabIds":[12]}' } }] }),
  )
  const model = 'models/' + DEFAULT_GEMINI_AI_GROUPING_MODEL
  const settings = { ...(await getAiGroupingSettings()), ...testConfig, model, enabled: true, readPageContext: false }
  assert.equal((await checkConnection({ model })).ok, true)
  assert.equal((await generateAiGroupingPlan(settings)).checked, 2)
  assert.equal(request.mock.callCount(), 2)
  for (const [index, call] of request.mock.calls.entries()) {
    const [url, init] = call.arguments
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions')
    const body = JSON.parse(init.body)
    assert.equal(body.model, DEFAULT_GEMINI_AI_GROUPING_MODEL)
    assert.equal(body.temperature, undefined)
    assert.equal(body.messages[0].content.includes('Private tab'), index === 1)
  }
  await checkConnection({ provider: 'compatible', baseUrl: 'https://example.org', model })
  assert.equal(JSON.parse(request.mock.calls.at(-1).arguments[1].body).model, model)
  request.mock.mockImplementation(async () => Response.json({ error: { message: 'private body' } }, { status: 404 }))
  await chrome.storage.sync.set({ [STORAGE_KEYS.preferences]: { languageMode: 'zh' } })
  await assert.rejects(generateAiGroupingPlan(settings), (error) => {
    assert.match(error.message, /HTTP 404.*AI 分组.*测试连接/)
    assert.doesNotMatch(error.message, /private body/)
    return true
  })
  assert.equal(request.mock.callCount(), 4)
})

test('Gemini model discovery uses one explicit key, excludes specialized models, and does not rotate keys', async (t) => {
  const cursor = STORAGE_KEYS.aiGroupingApiKeyCursor + '.gemini'
  await chrome.storage.local.set({ [cursor]: 1 })
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      data: [
        { id: 'models/gemini-3.6-flash' },
        { id: 'gemini-3.6-flash' },
        { id: 'gemini-2.5-flash' },
        { id: 'gemini-3.5-flash-lite' },
        { id: 'gemini-4-live' },
        { id: 'gemini-3.8-flash-tts' },
        { id: 'gemini-2.5-flash-image' },
        { id: 'gemini-embedding-001' },
        { id: 'gemini-<invalid>' },
        null,
      ],
    }),
  )
  const signal = new AbortController().signal
  assert.equal((await listGeminiModels('one\ntwo', signal)).issue, 'missingKey')
  assert.equal((await listGeminiModels('one', AbortSignal.abort())).issue, 'cancelled')
  const result = await listGeminiModels(' second-key ', signal)
  assert.deepEqual(result, { ok: true, models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'] })
  assert.equal(request.mock.callCount(), 1)
  const [url, init] = request.mock.calls[0].arguments
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/openai/models')
  assert.equal(init.headers.authorization, 'Bearer second-key')
  assert.equal(init.body, undefined)
  assert.equal(init.redirect, 'error')
  assert.equal(init.credentials, 'omit')
  assert.equal((await chrome.storage.local.get(cursor))[cursor], 1)
})

test('a Gemini 404 does not silently retry and catalog failures never expose provider responses', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json([{ error: { message: 'private key echoed' } }], { status: 404 }),
  )
  assert.deepEqual(await checkConnection(), { ok: false, issue: 'notFound', status: 404 })
  assert.equal(request.mock.callCount(), 1)
  const controller = new AbortController()
  assert.deepEqual(await listGeminiModels('key', controller.signal), { ok: false, issue: 'notFound', status: 404 })
  request.mock.mockImplementation(async () => new Response('<html>unexpected</html>'))
  assert.equal((await listGeminiModels('key', controller.signal)).issue, 'invalidReply')
  request.mock.mockImplementation(async () => {
    controller.abort()
    return Response.json({ data: [{ id: 'gemini-test' }] })
  })
  assert.equal((await listGeminiModels('key', controller.signal)).issue, 'cancelled')
})

test('connection tests send only a fixed prompt and the chosen key without changing key rotation', async (t) => {
  const cursor = STORAGE_KEYS.aiGroupingApiKeyCursor + '.gemini'
  await chrome.storage.local.set({ [cursor]: 2 })
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: [{ type: 'text', text: 'OK' }] } }] }),
  )
  for (const [provider, endpoint] of [
    ['gemini', 'https://generativelanguage.googleapis.com/v1beta/openai'],
    ['openai', 'https://api.openai.com/v1'],
    ['openrouter', 'https://openrouter.ai/api/v1'],
    ['compatible', 'https://example.org/v1'],
  ]) {
    const result = await checkConnection({
      provider,
      baseUrl: 'https://example.org/v1/',
      customPrompt: 'private',
      apiKeys: { gemini: 'other-key' },
    })
    assert.equal(result.ok, true)
    assert.ok(result.elapsedMs >= 0)
    const [url, init] = request.mock.calls.at(-1).arguments
    assert.equal(url, endpoint + '/chat/completions')
    assert.equal(init.method, 'POST')
    assert.equal(init.headers.authorization, 'Bearer test-key')
    assert.equal(init.redirect, 'error')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.headers['X-OpenRouter-Title'], provider === 'openrouter' ? 'TabWeave' : undefined)
    assert.deepEqual(JSON.parse(init.body), {
      model: 'test-model',
      messages: [{ role: 'user', content: 'Reply with only the word OK.' }],
      [provider === 'openai' ? 'max_completion_tokens' : 'max_tokens']: 256,
    })
  }
  assert.equal(request.mock.callCount(), 4)
  assert.equal((await chrome.storage.local.get(cursor))[cursor], 2)
})

test('invalid inputs and denied custom host permissions never send a request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('unexpected request')
  })
  const request = t.mock.fn(async () => false)
  chrome.runtime = { id: 'extension' }
  chrome.permissions = { request }
  for (const baseUrl of [
    '',
    'invalid',
    'file:///tmp',
    'https://name:pin@example.org/v1',
    'https://example.org/v1?key=1',
    'https://example.org/v1#fragment',
    'http://example.org/v1',
    'http://localhost.example.org/',
    'http://192.168.1.1:11434/v1',
  ]) {
    assert.equal((await checkConnection({ provider: 'compatible', baseUrl })).issue, 'invalidUrl')
    await assert.rejects(generateAiGroupingPlan({ ...testConfig, provider: 'compatible', enabled: true, baseUrl }), /HTTPS/)
  }
  assert.equal((await checkConnection({ apiKey: ' ' })).issue, 'missingKey')
  assert.equal((await checkConnection({ apiKey: 'one,two' })).issue, 'missingKey')
  assert.equal((await checkConnection({ model: ' ' })).issue, 'missingModel')
  const config = { provider: 'compatible', baseUrl: 'http://127.0.0.1:8080/v1' }
  assert.equal((await checkConnection(config)).issue, 'permission')
  assert.equal(request.mock.callCount(), 1)
  assert.deepEqual(request.mock.calls[0].arguments[0], { origins: ['http://127.0.0.1/*'] })
  const controller = new AbortController()
  chrome.permissions.request = async () => {
    controller.abort()
    return true
  }
  assert.equal((await checkConnection(config, controller.signal)).issue, 'cancelled')
  assert.equal(fetch.mock.callCount(), 0)
})

test('custom AI requests allow loopback HTTP and preserve the configured port', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: 'OK' } }] }),
  )
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const baseUrl = 'http://' + host + ':11434/v1'
    assert.equal((await checkConnection({ provider: 'compatible', baseUrl })).ok, true)
    assert.equal(request.mock.calls.at(-1).arguments[0], baseUrl + '/chat/completions')
  }
})

test('grouping failures never display provider messages, credentials or malformed model content', async (t) => {
  chrome.windows = { getLastFocused: async () => ({ id: 7 }) }
  chrome.tabs = { query: async () => [1, 2].map(id => ({ id, windowId: 7, url: 'https://example.org/' + id })) }
  chrome.tabGroups = { query: async () => [] }
  const settings = { ...(await getAiGroupingSettings()), ...testConfig, enabled: true, baseUrl: 'https://example.org/v1' }
  const secret = 'test-key private-body'
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: secret, code: secret } }, { status: 401 }),
  )
  for (const provider of ['compatible', 'openai', 'gemini', 'openrouter']) {
    await assert.rejects(generateAiGroupingPlan({ ...settings, provider }), error => {
      assert.match(error.message, /HTTP 401/)
      assert.doesNotMatch(error.message, /test-key|private-body/)
      return true
    })
  }
  for (const reply of [
    new Response(secret, { status: 403, statusText: secret }),
    new Response(secret),
    Response.json({ choices: [{ message: { content: '{' + secret + '}' } }] }),
  ]) {
    request.mock.mockImplementation(async () => reply)
    await assert.rejects(generateAiGroupingPlan(settings), error => {
      assert.doesNotMatch(error.message, /test-key|private-body/)
      return true
    })
  }
})

test('connection errors omit provider content and reject invalid or empty model responses', async (t) => {
  let reply
  t.mock.method(globalThis, 'fetch', async () => reply)
  for (const [status, issue, code] of [
    [401, 'auth'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [400, 'rejected'],
    [429, 'rateLimit'],
    [429, 'billing', 'insufficient_quota'],
    [502, 'service'],
    [504, 'timeout'],
  ]) {
    reply = Response.json({ error: { message: 'secret test-key', code } }, { status })
    assert.deepEqual(await checkConnection(), { ok: false, status, issue })
  }
  reply = Response.json([{ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }], { status: 400 })
  assert.deepEqual(await checkConnection(), { ok: false, status: 400, issue: 'auth' })
  for (const body of ['<html>OK</html>', '{}', '{"choices":[{"message":{"content":"  "}}]}']) {
    reply = new Response(body)
    assert.equal((await checkConnection()).issue, 'invalidReply')
  }
})

test('connection checks distinguish network failures, timeout and cancellation', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('private server details')
  })
  assert.equal((await checkConnection()).issue, 'network')
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort())
  assert.equal((await checkConnection()).issue, 'timeout')
  assert.equal((await checkConnection({}, AbortSignal.abort())).issue, 'cancelled')
})

test('built-in checks never download or call a provider and always close the model session', async (t) => {
  const local = { provider: 'chromeBuiltIn', model: '', apiKey: '' }
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('unexpected request')
  })
  const destroy = t.mock.fn()
  const prompt = t.mock.fn(async () => 'OK')
  const create = t.mock.fn(async () => ({ prompt, destroy }))
  t.after(() => {
    delete globalThis.LanguageModel
  })
  for (const [availability, issue] of [
    ['unavailable', 'localUnavailable'],
    ['downloadable', 'localDownload'],
    ['downloading', 'localDownloading'],
  ]) {
    globalThis.LanguageModel = { availability: async () => availability, create }
    assert.equal((await checkConnection(local)).issue, issue)
  }
  assert.equal(create.mock.callCount(), 0)
  globalThis.LanguageModel.availability = async () => 'available'
  assert.equal((await checkConnection(local)).ok, true)
  assert.equal(prompt.mock.calls[0].arguments[0], 'Reply with only the word OK.')
  prompt.mock.mockImplementation(async () => {
    throw new Error('local failure')
  })
  assert.equal((await checkConnection(local)).issue, 'localFailed')
  assert.equal(destroy.mock.callCount(), 2)
  assert.equal(fetch.mock.callCount(), 0)
})

test('an old per-site opt-in does not enable reading all eligible pages', async () => {
  const defaults = await getAiGroupingSettings()
  assert.equal(defaults.model, 'gpt-6-luna')
  assert.equal(defaults.groupMinTabs, 2)
  assert.equal((await getPreferences()).groupMinTabs, 3)
  assert.deepEqual(await collectPageSamples({ ...defaults, enabled: true }), [])
  const origin = 'https://news.example.com'
  await chrome.storage.local.set({
    [STORAGE_KEYS.aiGroupingSettings]: {
      model: 'gpt-4.1-mini',
      sendPageContext: true,
      articleOrigins: [origin, origin, 'https://*.example.org', null],
      groupMinTabs: 1,
    },
  })
  const settings = await getAiGroupingSettings()
  assert.equal(settings.model, 'gpt-4.1-mini')
  assert.equal(settings.readPageContext, false)
  assert.equal(settings.groupMinTabs, 2)
  const tab = { id: 7, url: origin + '/post?a=b', groupId: -1 }
  assert.equal(isArticleCandidate(tab, settings), false)
  await commitOptions({ ai: { readPageContext: true } })
  const enabled = await getAiGroupingSettings()
  assert.equal(isArticleCandidate(tab, enabled), true)
  assert.equal(isArticleCandidate({ ...tab, url: 'https://another.example.org/news' }, enabled), true)
  for (const extra of [
    { discarded: true },
    { incognito: true },
    { frozen: true },
    { groupId: 0 },
    { status: 'loading' },
  ]) {
    assert.equal(isArticleCandidate({ ...tab, ...extra }, enabled), false)
  }
  for (const url of [
    'chrome://settings',
    'file:///tmp/article',
    'http://127.0.0.1/doc',
    'https://mail.example.org/',
    origin + '/admin',
    origin + '/login',
    'https://chromewebstore.google.com/item',
  ]) {
    assert.equal(articleOrigin(url), undefined)
  }
  assert.equal(promptUrl('https://user:secret@example.org/blog?secret=1#more'), 'https://example.org/blog')
  assert.equal(sitePattern(origin + ':8080/news'), origin + '/*')
  const sample = {
    tabId: 7,
    url: tab.url,
    context: { description: 'Contact name@example.org', headings: ['1', '2', '3', '4'], excerpt: '长'.repeat(500) },
  }
  const context = contextForTab(tab, enabled, sample)
  assert.equal(context.excerpt.length, 320)
  assert.deepEqual(context.headings, ['1', '2', '3'])
  assert.doesNotMatch(context.description, /name@/)
  assert.equal(contextForTab({ ...tab, url: origin + '/new' }, enabled, sample), undefined)
  assert.equal(contextForTab(tab, settings, sample), undefined)
})

test('all-site access reads multiple eligible sites and skips restricted and discarded tabs', async () => {
  const settings = {
    ...(await getAiGroupingSettings()),
    enabled: true,
    readPageContext: true,
  }
  chrome.windows = { getLastFocused: async () => ({ id: 1 }) }
  chrome.tabs = {
    query: async () => [
      { id: 1, url: 'https://example.com/hello' },
      { id: 2, url: 'https://example.com/settings' },
      { id: 3, url: 'https://example.com/other', discarded: true },
      { id: 4, url: 'https://not.example.com/blog' },
    ],
  }
  const origins = []
  let allowed = false
  chrome.permissions = {
    contains: async (request) => {
      origins.push(request.origins)
      return allowed
    },
  }
  const reads = []
  chrome.scripting = {
    executeScript: async ({ target }) => {
      reads.push(target.tabId)
      return [{ result: { description: 'A description', headings: [] } }]
    },
  }
  assert.deepEqual(await collectPageSamples(settings), [])
  assert.deepEqual(origins, [PAGE_CONTEXT_ORIGINS])
  assert.deepEqual(reads, [])
  allowed = true
  assert.deepEqual((await collectPageSamples(settings)).map((sample) => sample.tabId), [1, 4])
  assert.deepEqual(reads, [1, 4])
})

test('26-tab OpenAI request uses sanitized samples, short IDs, strict output and an independent AI minimum', async (t) => {
  const settings = {
    ...(await getAiGroupingSettings()),
    enabled: true,
    apiKey: 'demo',
    readPageContext: true,
    includeGroupedTabs: true,
  }
  const tabs = Array.from({ length: 26 }, (_, i) => ({
    id: 9000000 + i,
    windowId: 78122,
    groupId: i < 6 ? 17 : -1,
    title: 'Article ' + i,
    url:
      (i === 6 ? 'https://docs.example.org' : 'https://site' + i + '.example.org') + '/guide?private=never-send#token',
  }))
  chrome.windows = { getLastFocused: async () => ({ id: 78122 }) }
  chrome.tabs = { query: async () => tabs }
  chrome.tabGroups = { query: async () => [{ id: 17, title: 'Development' }] }
  chrome.permissions = { contains: async () => true }
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      id: 'chatcmpl-demo',
      object: 'chat.completion',
      created: 12345,
      model: settings.model,
      choices: [
        {
          index: 0,
          finish_reason: 'stop',
          message: {
            role: 'assistant',
            content: JSON.stringify({
              groups: [{ title: 'Research', color: 'blue', tabIds: [7, 8, 7, 99], reason: 'Related docs' }],
              ungroupedTabIds: [],
            }),
          },
        },
      ],
    }),
  )
  const result = await generateAiGroupingPlan(settings, [
    { tabId: tabs[6].id, url: tabs[6].url, context: { excerpt: 'article content', description: 'useful title' } },
    { tabId: tabs[7].id, url: tabs[7].url, context: { excerpt: 'second domain excerpt' } },
    { tabId: tabs[8].id, url: 'https://elsewhere.example.org/', context: { excerpt: 'STALE EXCERPT' } },
  ])
  assert.equal(result.checked, 26)
  assert.equal(result.excerpts, 2)
  assert.equal(result.contexts, 2)
  assert.deepEqual(result.plan.groups[0].tabIds, [9000006, 9000007])
  assert.equal(result.plan.ungroupedTabIds.length, 24)
  const [url, init] = request.mock.calls[0].arguments
  assert.equal(url, 'https://api.openai.com/v1/chat/completions')
  assert.equal(init.redirect, 'error')
  const body = JSON.parse(init.body)
  assert.equal(body.model, 'gpt-6-luna')
  assert.equal(body.reasoning_effort, 'none')
  assert.equal(body.temperature, undefined)
  const schema = body.response_format.json_schema
  assert.equal(schema.strict, true)
  assert.deepEqual(schema.schema.properties.groups.items.required, ['title', 'color', 'tabIds', 'reason'])
  const prompt = body.messages.at(-1).content
  assert.match(prompt, /article content/)
  assert.match(prompt, /second domain excerpt/)
  assert.doesNotMatch(prompt, /STALE EXCERPT|never-send|#token|9000006|78122/)
  assert.match(prompt, /at least 2 distinct/)
  chrome.permissions.contains = async () => false
  const excluded = await generateAiGroupingPlan({ ...settings, includeGroupedTabs: false, sendUrls: false }, [
    { tabId: tabs[6].id, url: tabs[6].url, context: { excerpt: 'REVOKED EXCERPT' } },
  ])
  assert.equal(excluded.checked, 20)
  assert.equal(excluded.contexts, 0)
  assert.doesNotMatch(JSON.parse(request.mock.calls.at(-1).arguments[1].body).messages.at(-1).content, /\/guide|REVOKED EXCERPT/)
})

test('AI separates windows before counting tabs, discards invented IDs and skips model/key rotation for too few tabs', async (t) => {
  const tabs = [1, 1, 2].map((windowId, index) => ({ id: index + 1, windowId, url: 'https://site.test/' + index }))
  const plan = { groups: [{ title: 'work', color: 'green', tabIds: [3, 2, 2, 1, 88] }], ungroupedTabIds: [] }
  const normalized = normalizeAiGroupingPlan(plan, tabs, 2)
  assert.deepEqual(
    normalized.groups.map((g) => g.tabIds),
    [[2, 1]],
  )
  assert.deepEqual(normalized.ungroupedTabIds, [3])
  assert.equal(normalizeAiGroupingPlan(plan, tabs, 3).groups.length, 0)
  const request = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('unexpected network request')
  })
  const settings = {
    ...(await getAiGroupingSettings()),
    enabled: true,
    apiKey: 'A\nB',
    scope: 'allWindows',
    groupMinTabs: 3,
  }
  chrome.windows = { getAll: async () => [{ tabs: tabs.slice(0, 2) }, { tabs: tabs.slice(2) }] }
  chrome.tabGroups = { query: async () => [] }
  const result = await generateAiGroupingPlan(settings)
  assert.equal(result.skipped, true)
  assert.equal(request.mock.callCount(), 0)
  assert.deepEqual(result.plan.ungroupedTabIds, [1, 2, 3])
  assert.equal(await consumeAiGroupingApiKey(settings), 'A')
  chrome.tabs = {
    get: async (id) => {
      if (id === 2) throw Error('closed')
      return tabs[0]
    },
  }
  assert.equal(await applyAiGroupingPlan(normalized, { saveRules: true }), 0)
})

test('sleep protection keeps legacy syntax and normalizes manual website names without saving URL parameters', () => {
  assert.deepEqual(protectionFromLine('  DoMaIn:  News.Example.org  '), { field: 'domain', value: 'News.Example.org' })
  assert.deepEqual(protectionFromLine('url:https://localhost:8080/page'), {
    field: 'url',
    value: 'https://localhost:8080/page',
  })
  assert.deepEqual(protectionFromLine('Project: Version 2'), { field: 'keyword', value: 'Project: Version 2' })
  assert.deepEqual(protectionFromLine('regex:'), { field: 'keyword', value: 'regex:' })
  assert.equal(sameProtection(protectionFromLine('domain:example.org'), protectionFromLine('Domain:EXAMPLE.ORG')), true)
  assert.equal(sameProtection(protectionFromLine('url:example.org'), protectionFromLine('domain:example.org')), false)
  assert.equal(sameProtection(protectionFromLine('regex:\\D'), protectionFromLine('regex:\\d')), false)
  assert.equal(sleepValue('domain', 'https://www.Example.org/a?q=private#part'), 'example.org')
  assert.equal(sleepValue('domain', 'www.example.org:8383/a'), 'example.org')
  assert.equal(sleepValue('domain', 'not a site'), '')
  assert.equal(sleepValue('domain', 'chrome://settings'), '')
  assert.equal(sleepValue('title', 'Daily meeting\ntitle:Upload'), '')
  assert.equal(webAddress('https://user:pass@example.org/private'), undefined)
  assert.equal(webAddress('http://localhost:3030/tasks?q=secret#token'), 'http://localhost:3030/tasks')
})

test('quick-added sites and pages plus existing title and regex entries protect the expected idle tabs', async () => {
  const tabs = [
    'https://www.example.org/path',
    'https://other.test/checkout?step=2',
    'https://other.test/feed',
    'https://work.test/room',
    'https://work.test/upload',
    'https://news.test/read',
  ].map((url, id) => ({
    id: id + 1,
    url,
    title: id === 3 ? 'Daily Meeting' : id === 5 ? 'Reports' : 'Untitled',
    lastAccessed: 1,
  }))
  const lines = [
    'domain:' + sleepValue('domain', tabs[0].url),
    'url:' + webAddress(tabs[1].url),
    'title:meeting',
    'regex:upload|video',
    'reports',
  ]
  for (const index of [0, 1, 3, 4, 5]) assert.ok(matchesWhitelist(tabs[index], lines.join('\n')))
  assert.equal(matchesWhitelist(tabs[2], lines.join('\n')), false)
  assert.equal(matchesWhitelist(tabs[0], 'regex:[broken'), false)
  const discarded = []
  chrome.tabs = {
    discard: async (id) => {
      discarded.push(id)
      return { discarded: true }
    },
  }
  await hibernateTabs(tabs, { ...(await getPreferences()), hibernateWhitelist: lines.join('\n') })
  assert.deepEqual(discarded, [3])
})

test('tab picker includes grouped tabs, ignores the settings tab and removes duplicate addresses', () => {
  const current = 'chrome-extension://demo/options.html'
  const first = { id: 7, url: 'https://example.org/' }
  const grouped = { id: 8, url: 'https://example.org/guide' }
  const snapshot = {
    ungroupedTabs: [{ url: current + '#rules' }, first, { url: '' }],
    groups: [{ tabs: [grouped, { ...first, id: 9 }] }],
  }
  assert.deepEqual(windowTabs(snapshot, current), [first, grouped])
  assert.deepEqual(windowTabs(null), [])
})

test('rule choices append literal values once, escape regex, and keep query strings only for exact URLs', () => {
  const tab = { title: 'Notes (draft) + 1', url: 'https://www.example.org/path/a+b.html?session=abc#hello' }
  const url = { target: 'url', mode: 'contains' }
  assert.equal(tabPattern(url, tab), 'https://www.example.org/path/a+b.html')
  assert.equal(tabPattern({ ...url, mode: 'equals' }, tab), tab.url)
  assert.equal(tabPattern({ ...url, target: 'domain' }, tab), 'example.org')
  assert.equal(tabPattern(url, { url: 'https://user:pass@example.org/test' }), '')
  for (const target of ['title', 'url', 'domain']) {
    const condition = { target, mode: 'regex' }
    const literal = tabValue(condition, tab)
    const pattern = tabPattern(condition, tab)
    assert.equal(testPattern(literal, pattern, 'regex'), true)
    assert.equal(testPattern(literal.replace(/[.(]/, 'x'), pattern, 'regex'), false)
    assert.equal(appendPattern('other\n' + pattern, pattern, true), 'other\n' + pattern)
  }
  assert.equal(appendPattern('one\n', 'two', false), 'one\ntwo')
  assert.equal(appendPattern('Example.org', 'example.org', false), 'Example.org')
  assert.equal(appendPattern('', '', false), '')
})

test('preview keeps typed addresses and titles separate and skips missing fields', () => {
  const conditions = [
    { target: 'title', mode: 'contains', pattern: 'example.org' },
    { target: 'url', mode: 'contains', pattern: 'review' },
  ]
  const url = 'https://example.org/review'
  const title = 'Review'
  assert.equal(getRulePreview(conditions, emptySample).hasInput, false)
  assert.equal(getRulePreview(conditions, { ...emptySample, title }).match, undefined)
  assert.equal(getRulePreview(conditions, { ...emptySample, url }).match.index, 1)
  assert.equal(getRulePreview(conditions, { url, title: 'Example.org' }).match.index, 0)
  const titleOnly = [{ target: 'title', mode: 'regex', pattern: '.*' }]
  assert.equal(getRulePreview(titleOnly, { ...emptySample, url }).match, undefined)
  assert.equal(getRulePreview(titleOnly, { ...emptySample, url }).hasInput, false)
})

test('previewing a Chrome tab tests its actual URL and shows the matching part', () => {
  const rules = [{ target: 'url', mode: 'regex', pattern: '^chrome-extension://|^chrome://(?!newtab/?$)' }]
  const tab = { id: 2, title: '扩展程序', url: 'chrome://extensions/' }
  const result = getRulePreview(rules, tab)
  assert.equal(result.byAddress, true)
  assert.equal(result.byTitle, false)
  assert.deepEqual(result.match, { index: 0, target: 'url', fragment: 'chrome://' })
  assert.equal(getRulePreview(rules, { ...tab, url: 'chrome://newtab/' }).match, undefined)
  const multi = [{ target: 'title', mode: 'regex', pattern: '[\n(first)\n(two)\\1' }]
  assert.equal(getRulePreview(multi, { ...tab, title: 'twoTwo day' }).match.fragment, 'twoTwo')
})

test('preview extracts domains without rewriting the address used for URL matching', () => {
  const rules = [
    { target: 'url', mode: 'equals', pattern: 'https://example.org' },
    { target: 'domain', mode: 'equals', pattern: 'example.org' },
  ]
  for (const url of ['example.org', 'www.example.org:8181/view', 'https://www.example.org/a?x=2#test']) {
    const preview = getRulePreview(rules, { ...emptySample, url })
    assert.equal(preview.domain, 'example.org')
    assert.equal(preview.match.index, 1)
  }
  for (const url of ['file:///tmp/index.html', '/checkout', 'an invalid address']) {
    assert.equal(getRulePreview(rules, { ...emptySample, url }).domain, '')
  }
  assert.equal(getRulePreview(rules, { ...emptySample, url: 'localhost:3000/page' }).domain, 'localhost')
})

test('preview lists show addresses without credentials or parameters but exact URL tests use the full address', () => {
  assert.equal(previewAddress('https://demo:pass@example.org/path?private=1#token'), 'https://example.org/path')
  assert.equal(previewAddress('chrome://extensions/'), 'chrome://extensions/')
  assert.equal(previewAddress('file:///tmp/report.html'), 'file:///tmp/report.html')
  assert.equal(previewAddress('data:text/plain,private'), 'data:')
  const url = 'https://example.org/path?tab=2#intro'
  const rules = [{ target: 'url', mode: 'equals', pattern: url }]
  assert.equal(getRulePreview(rules, { id: 1, title: 'Report', url }).match.target, 'url')
  assert.equal(getRulePreview(rules, { ...emptySample, url: previewAddress(url) }).match, undefined)
})

async function optionsSnapshot() {
  return { preferences: await getPreferences(), rules: await getRules(), ai: await getAiGroupingSettings() }
}

test('reverting edits including optional fields, empty credentials and timestamps leaves no manual save', async () => {
  const base = await optionsSnapshot()
  const draft = structuredClone(base)
  draft.rules[0].updatedAt += 100
  draft.rules[0].icon = undefined
  draft.rules[0].minTabs = undefined
  draft.ai.apiKeys.gemini = ''
  assert.deepEqual(draftChanges(base, draft), {})
  assert.deepEqual(draftChanges(base, draft, true), {})
  draft.rules[0].minTabs = 5
  assert.equal(draftChanges(base, draft).rules.after[0].minTabs, 5)
  assert.equal(draftChanges(draft, base).rules.after[0].minTabs, undefined)
})

test('immediate appearance writes leave pending thresholds, rules and AI settings out of storage', async () => {
  const base = await optionsSnapshot()
  const draft = structuredClone(base)
  draft.preferences.groupMinTabs = 9
  draft.rules[0].name = 'Pending rule'
  draft.ai.includeGroupedTabs = true
  const pending = draftChanges(base, draft)
  await Promise.all([
    commitOptions({ preferences: { themeMode: 'dark' } }),
    commitOptions({ preferences: { uiDensity: 'default' } }),
    commitOptions({ preferences: { languageMode: 'en' } }),
    commitOptions({ preferences: { themeMode: 'light' } }),
  ])
  const stored = await optionsSnapshot()
  assert.deepEqual(stored.preferences, { ...base.preferences, themeMode: 'light', uiDensity: 'default', languageMode: 'en' })
  assert.deepEqual(stored.rules, base.rules)
  assert.equal(stored.ai.includeGroupedTabs, base.ai.includeGroupedTabs)
  assert.deepEqual(changedSections(pending), new Set(['rules', 'automation', 'ai']))
  await commitOptions(pending)
  assert.deepEqual(await getPreferences(), { ...stored.preferences, groupMinTabs: 9 })
})

test('one draft spans all sections, only writes on commit, and does not copy credentials into sync', async () => {
  const base = await optionsSnapshot()
  const draft = structuredClone(base)
  draft.rules[0].name = 'Edited'
  draft.preferences.syncRules = true
  draft.preferences.groupMinTabs = 6
  draft.preferences.hibernateWhitelist = 'domain:example.org'
  draft.ai.provider = 'gemini'
  draft.ai.apiKeys.gemini = draft.ai.apiKey = 'example-key'
  const patch = draftChanges(base, draft)
  assert.deepEqual(changedSections(patch), new Set(['rules', 'ai', 'automation', 'hibernation', 'system']))
  assert.deepEqual(patch.ai, { provider: 'gemini', apiKeys: { gemini: 'example-key' } })
  assert.deepEqual(await optionsSnapshot(), base)
  await commitOptions(patch)
  const updated = await optionsSnapshot()
  assert.equal(updated.rules[0].name, 'Edited')
  assert.deepEqual(updated.preferences, draft.preferences)
  assert.equal(updated.ai.apiKey, 'example-key')
  assert.equal(updated.ai.model, DEFAULT_GEMINI_AI_GROUPING_MODEL)
  assert.equal(
    (await chrome.storage.sync.get(STORAGE_KEYS.aiGroupingSettings))[STORAGE_KEYS.aiGroupingSettings],
    undefined,
  )
})

test('a saved draft preserves independent rule, preference and key edits from another page', async () => {
  const base = await optionsSnapshot()
  const draft = structuredClone(base)
  draft.rules[0].name = 'my draft'
  draft.preferences.groupMinTabs = 7
  draft.ai.apiKeys.openai = ''
  draft.ai.includeGroupedTabs = true
  await commitOptions({
    ai: { apiKeys: { openai: 'other-page' } },
    preferences: { uiDensity: 'default' },
    rules: { before: base.rules, after: [{ ...base.rules[0], groupTitle: 'other title' }, ...base.rules.slice(1)] },
  })
  await commitOptions(draftChanges(base, draft))
  const saved = await optionsSnapshot()
  assert.equal(saved.rules[0].name, 'my draft')
  assert.equal(saved.rules[0].groupTitle, 'other title')
  assert.equal(saved.ai.apiKey, 'other-page')
  assert.equal(saved.ai.includeGroupedTabs, true)
  assert.equal(saved.preferences.groupMinTabs, 7)
  assert.equal(saved.preferences.uiDensity, 'default')
})

test('group actions follow only final deletions and priority edits, respecting other group owners', () => {
  const before = [first, second]
  const onlySecond = { before, after: [second] }
  const another = { ...custom, groupTitle: first.groupTitle, enabled: true }
  assert.deepEqual(groupEffects(onlySecond, before, [second]), {
    orphaned: new Set([first.groupTitle]),
    reordered: false,
  })
  assert.equal(groupEffects(onlySecond, [...before, another], [second, another]).orphaned.size, 0)
  assert.equal(groupEffects({ ...onlySecond, replace: true }, before, [second]).orphaned.size, 0)
  assert.equal(groupEffects({ before, after: [custom, ...before] }, before, [custom, ...before]).reordered, false)
  assert.equal(groupEffects({ before, after: [second, first] }, before, [second, first]).reordered, true)
})

test('an unavailable window after persistence reports a group warning without retrying the settings write', async () => {
  const before = await getRules()
  chrome.tabs = { query: async () => [] }
  chrome.tabGroups = {
    query: async () => {
      throw new Error('no active window')
    },
  }
  chrome.windows = { getLastFocused: async () => ({ id: 9 }), getAll: async () => [] }
  const after = before.slice(1)
  const result = await commitOptions({ rules: { before, after } })
  assert.equal(result.groupsFailed, true)
  assert.deepEqual(await getRules(), after)
})

test('immediate appearance changes preserve legacy dashboard and popup choices', async () => {
  const choices = { openInSidePanel: false, newTabDashboardEnabled: false, newTabShowSearch: false }
  await chrome.storage.sync.set({ [STORAGE_KEYS.preferences]: choices })
  await commitOptions({ preferences: { themeMode: 'dark' } })
  const stored = (await chrome.storage.sync.get(STORAGE_KEYS.preferences))[STORAGE_KEYS.preferences]
  for (const key of Object.keys(choices)) assert.equal(stored[key], false)
  assert.equal(stored.themeMode, 'dark')
})

for (const syncRules of [false, true]) {
  const destination = syncRules ? 'sync' : 'local'
  test(`failed migration to ${destination} keeps the active rules and can be retried`, async () => {
    await chrome.storage.sync.set({
      [STORAGE_KEYS.preferences]: { syncRules: !syncRules },
      [STORAGE_KEYS.rules]: [first],
    })
    await chrome.storage.local.set({ [STORAGE_KEYS.rules]: [second] })
    const original = await getRules()
    const changes = { preferences: { syncRules, groupMinTabs: 9 } }
    const target = chrome.storage[destination]
    const write = target.set
    target.set = async (items) => {
      if (STORAGE_KEYS.rules in items) throw new Error('quota exceeded')
      await write(items)
    }
    await assert.rejects(commitOptions(changes), /quota exceeded/)
    assert.equal((await getPreferences()).syncRules, !syncRules)
    assert.deepEqual(await getRules(), original)
    target.set = write
    await commitOptions(changes)
    assert.equal((await getPreferences()).syncRules, syncRules)
    assert.equal((await getPreferences()).groupMinTabs, 9)
    assert.deepEqual((await target.get(STORAGE_KEYS.rules))[STORAGE_KEYS.rules], original)
    assert.deepEqual(await getRules(), original)
  })
}
