// npm run test:mail-guide — the 45 pages of the guide against the texts they were given (step 11): word for word, nothing without its picture, and what is said to machines is said of the same pages.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseDoc } from './doc.mjs'
import { loadGuide, PICTURE } from './guide-load.mjs'
import { llms, llmsFull, twin } from './guide-texts.mjs'

const dir = join(import.meta.dirname, '..'), root = join(dir, '..', '..', '..'), s = loadGuide(dir), read = (d, f) => readFileSync(join(d, f), 'utf8')
let n = 0
const test = (name, run) => { run(); console.log(`ok   ${++n} ${name}`) }
const fileOf = (p) => (p === '/' ? '_data/page.md' : `_pages/${p}/page.md`)

/** The pages whose text is not the one that was given. */
export const changed = (d) => Object.entries(JSON.parse(read(d, '_data/guide/texts.json'))).filter(([p, sum]) => createHash('sha256').update(readFileSync(join(d, fileOf(p)))).digest('hex') !== sum).map(([p]) => p)

test('45 pages: every text is the one that was given, and one changed word is noticed', () => {
  assert.equal(s.pages.length, 45); assert.deepEqual(Object.keys(JSON.parse(read(dir, '_data/guide/texts.json'))), s.pages.map((p) => p.path || '/')); assert.deepEqual(changed(dir), [])
  const d = mkdtempSync(join(tmpdir(), 'guide-'))
  try {
    for (const f of ['_data', '_pages']) cpSync(join(dir, f), join(d, f), { recursive: true })
    const f = join(d, fileOf('use-cases/hotel-check-in')), t = readFileSync(f, 'utf8'); writeFileSync(f, t.replace(/\bhotel\b/, 'hostel')); assert.notEqual(readFileSync(f, 'utf8'), t); assert.deepEqual(changed(d), ['use-cases/hotel-check-in'])
  } finally { rmSync(d, { recursive: true }) }
})
test('title and description of a page are those of its head; one widget draws it; a page of the menu has a folder and a folder has its place in the menu', () => {
  for (const p of s.pages) { const w = JSON.parse(read(dir, `${p.path ? `_pages/${p.path}` : '_data'}/en.json`)); assert.deepEqual([w.title, w.description, w.body.map((b) => b.kind)], [p.meta.title, p.meta.description, ['widget-static-mail-guide']], p.path) }
  const laid = readdirSync(join(dir, '_pages'), { recursive: true }).map(String).filter((f) => f.endsWith('page.md')).map((f) => f.replaceAll('\\', '/').slice(0, -8)).sort(); assert.deepEqual(laid, s.pages.filter((p) => p.path).map((p) => p.path).sort())
})
test('a page checked out on Windows, with CRLF, has the same parts; a page without a head is refused', () => {
  const t = '---\ntitle: One\n---\n## Two\n\nWords\nof a line\n\n- a\n- b\n'; assert.deepEqual(parseDoc(t.replaceAll('\n', '\r\n')), parseDoc(t)); assert.throws(() => parseDoc('## Two\r\n'), /the head/)
})
test('every picture is there, every link inside leads to a page', () => {
  const file = (a) => assert.ok(existsSync(join(root, 'public', a)), a), used = new Set()
  file(PICTURE.logo)
  for (const p of s.pages) {
    file(PICTURE.cover(p.coverName)); file(PICTURE.snippet(p.coverName)); assert.ok(p.coverAlt.length > 39, p.path)
    for (const b of p.parts) { if (b.kind === 'screens') for (const x of b.names) { assert.ok(s.screens[x], x); file(PICTURE.screen(x)); used.add(x) } for (const t of [b.text, ...(b.items ?? []), ...(b.rows ?? []).flat()]) for (const m of (t ?? '').matchAll(/\]\((\/[^)]*)\)/g)) assert.ok(s.by.has(m[1].slice(1)), `${p.path}: ${m[1]}`) }
  }
  assert.equal(used.size, 79)
})
test('no address of a foreign computer, no id of Google and no word about the state of the work in the data', () => {
  const all = [...s.pages.map((p) => twin(s, p)), llms(s), llmsFull(s), ...['site', 'tree', 'covers', 'screens', 'foot'].map((f) => read(dir, `_data/guide/${f}.json`))].join('\n')
  assert.doesNotMatch(all, /\bG-[A-Z0-9]{8,}|localhost|127\.0\.0\.1|coming soon|under construction|work in progress|not (?:yet )?(?:built|implemented|proven)/i); assert.equal(s.canonical, 'https://mail.fractera.ai')
})
test('the twin and the two texts for agents name all 45 pages and all 79 pictures by their open address', () => {
  const short = llms(s), long = llmsFull(s)
  for (const p of s.pages) { assert.ok(twin(s, p).startsWith(`# ${p.meta.h1}\n\nPage: ${s.url(p.path)}\n`)); assert.ok(long.includes(`\nPage: ${s.url(p.path)}\n`), p.path); if (p.path) assert.ok(short.includes(`(${s.url(p.path)})`), p.path) }
  for (const x of Object.keys(s.screens)) assert.ok(long.includes(`${s.url()}images/guide/screens/${x}.png`), x)
})
console.log('===TEST_MAIL_GUIDE_OK===')
