import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const releases = join(root, 'releases')
await mkdir(releases, { recursive: true })
const temp = await mkdtemp(join(releases, '.build-'))
const stage = join(temp, 'extension')
const zip = join(temp, 'store.zip')

try {
  // Use a fresh archive every time so removed chunks cannot survive a rebuild.
  await cp(join(root, 'dist'), stage, { recursive: true })
  const read = (file) => readFile(join(stage, file), 'utf8')
  const manifest = JSON.parse(await read('manifest.json'))
  assert.equal(manifest.version, JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version)
  const notice = (await read('PROPRIETARY-NOTICE.txt')).split('\nMIT License')[0].trim()
  assert.ok(notice.includes('TabWeave') && notice.includes('MIT'))
  const files = []
  for (const entry of await readdir(stage, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.')) continue
    const file = join(entry.parentPath, entry.name).slice(stage.length + 1)
    if (file === 'icons.svg' || file === 'icons/icon.png') continue // unused artwork
    assert.match(file, /\.(js|css|html|svg|png|json|txt|md)$/)
    if (/\.(js|css|html|svg)$/.test(file)) {
      const source = await read(file)
      assert.doesNotMatch(source, /sourceMappingURL=|\beval\(|new Function\(/, file)
      // The Chrome Web Store permits minification and prohibits obfuscation.
      const header = /\.(html|svg)$/.test(file) ? `<!-- ${notice} -->` : `/*! ${notice} */`
      await writeFile(join(stage, file), header + '\n' + source)
    }
    files.push(file)
  }
  for (const file of [
    manifest.background.service_worker, manifest.side_panel.default_path, manifest.options_page,
    'command-content.js', 'newtab.html', 'licenses/dependencies.md', 'licenses/webxtract.txt',
    ...Object.values(manifest.icons),
  ]) assert.ok(files.includes(file), `Missing ${file}`)
  execFileSync('zip', ['-Xq', zip, ...files.sort()], { cwd: stage })
  execFileSync('unzip', ['-tq', zip])
  const output = join(releases, `tabweave-${manifest.version}.zip`)
  await rename(zip, output)
  console.log(`Packaged ${files.length} files in ${output}`)
} finally {
  await rm(temp, { recursive: true, force: true })
}
