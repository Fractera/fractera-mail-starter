// npm run test:mail-guide — the pages of the guide against the texts they were given (step 11): word for word, nothing without its picture, and what is said to machines is said of the same pages.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseDoc } from './doc.mjs'
import { figure, loadGuide, PICTURE } from './guide-load.mjs'
import { llms, llmsFull, twin } from './guide-texts.mjs'

const dir = join(import.meta.dirname, '..'), root = join(dir, '..', '..', '..'), s = loadGuide(dir), read = (d, f) => readFileSync(join(d, f), 'utf8')
let n = 0
const test = (name, run) => { run(); console.log(`ok   ${++n} ${name}`) }
const fileOf = (p) => (p === '/' ? '_data/page.md' : `_pages/${p}/page.md`)

/** The pages whose text is not the one that was given. */
export const changed = (d) => Object.entries(JSON.parse(read(d, '_data/guide/texts.json'))).filter(([p, sum]) => createHash('sha256').update(readFileSync(join(d, fileOf(p)))).digest('hex') !== sum).map(([p]) => p)

test('50 pages: every text is the one that was given, and one changed word is noticed', () => {
  assert.equal(s.pages.length, 50); assert.deepEqual(Object.keys(JSON.parse(read(dir, '_data/guide/texts.json'))), s.pages.map((p) => p.path || '/')); assert.deepEqual(changed(dir), [])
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
  const file = (a) => assert.ok(existsSync(join(root, 'public', a)), a), used = new Set(), bare = []
  file(PICTURE.logo)
  for (const p of s.pages) {
    if (p.coverName) { file(PICTURE.cover(p.coverName)); assert.ok(p.coverAlt.length > 39, p.path) } else bare.push(p.path)
    file(PICTURE.snippet(p.snippetFrom.snippetName))
    for (const b of p.parts) { if (b.kind === 'screens') for (const x of b.names) { assert.ok(s.screens[x], x); file(PICTURE.screen(x)); used.add(x) } for (const t of [b.text, ...(b.items ?? []), ...(b.rows ?? []).flat()]) for (const m of (t ?? '').matchAll(/\]\((\/[^)]*)\)/g)) assert.ok(s.by.has(m[1].slice(1).replace(/\/index\.md$/, '')), `${p.path}: ${m[1]}`) }
  }
  assert.equal(used.size, 96)
  // a cover is found by the address of its page: one that names no page is a cover lost, and the pages that wait for a drawing are named here
  assert.deepEqual(Object.keys(JSON.parse(read(dir, '_data/guide/covers.json'))).filter((k) => !s.by.has(k === '/' ? '' : k)), [])
  assert.deepEqual(bare, ['connect-gmail/folders-and-filters', 'use-cases/did-the-customer-pay', 'under-the-hood', 'under-the-hood/app-structure', 'under-the-hood/the-skill'])
})
test('no address of a foreign computer, no id of Google and no word about the state of the work in the data', () => {
  const all = [...s.pages.map((p) => twin(s, p)), llms(s), llmsFull(s), ...['site', 'tree', 'covers', 'screens', 'foot'].map((f) => read(dir, `_data/guide/${f}.json`))].join('\n')
  assert.doesNotMatch(all, /\bG-[A-Z0-9]{8,}|localhost|127\.0\.0\.1|coming soon|under construction|work in progress|not (?:yet )?(?:built|implemented|proven)/i); assert.equal(s.canonical, 'https://mail.fractera.ai')
})
test('the twin and the two texts for agents name every page and every picture by its open address', () => {
  const short = llms(s), long = llmsFull(s)
  for (const p of s.pages) { assert.ok(twin(s, p).startsWith(`# ${p.meta.h1}\n\nPage: ${s.url(p.path)}\n`)); assert.ok(long.includes(`\nPage: ${s.url(p.path)}\n`), p.path); if (p.path) assert.ok(short.includes(`(${s.url(p.path)})`), p.path) }
  for (const x of Object.keys(s.screens)) assert.ok(long.includes(`${s.url()}images/guide/screens/${x}.png`), x)
  // what a picture says is said on every page that shows it, whole
  const all = [...s.pages.map((p) => twin(s, p)), short, long].join('\n')
  for (const p of s.pages) for (const n of p.parts.flatMap((b) => (b.kind === 'screens' ? b.names : []))) { const t = twin(s, p), x = s.screens[n]; for (const w of [x.alt, figure(x), `Question: ${x.question}\nAnswer: ${x.answer}`]) assert.ok(t.includes(w) && long.includes(w), `${p.path}: ${n}`) }
  assert.doesNotMatch(all, /undefined|\[object/)
})
test('a starter with its own agent: said at the top of the front page and of the two texts, noted once on every other page; the name of the guide stands in no other title or heading', () => {
  const count = (t, w) => t.split(w).length - 1, head = (t) => t.slice(0, 1800)
  /** What is wrong with the words, said of ready texts so that each fault can be made on purpose. */
  const faults = ({ twins, short, long, pages }) => [
    ...[['', twins.get('')], ['llms.txt', short], ['llms-full.txt', long]].filter(([, t]) => !head(t).includes(s.own.title) || !head(t).includes(s.own.text) || !/step-by-step guide/i.test(head(t))).map(([n]) => `${n || 'the front page'}: no words of a starter at the top`),
    ...[...twins].filter(([p, t]) => count(t, s.own.note) !== (p ? 1 : 0)).map(([p]) => `${p}: the note`), ...(count(long, s.own.note) === 1 ? [] : ['llms-full.txt: the note']),
    ...pages.filter((p) => p.path && [p.meta.title, p.meta.h1, ...p.parts.filter((b) => /^h/.test(b.kind)).map((b) => b.text)].some((t) => /step-by-step guide/i.test(t))).map((p) => `${p.path}: the name of the guide in a heading`),
  ]
  const good = { twins: new Map(s.pages.map((p) => [p.path, twin(s, p)])), short: llms(s), long: llmsFull(s), pages: s.pages }, one = 'read/today'
  assert.deepEqual(faults(good), []); assert.ok(s.front.parts.some((b) => b.kind === 'h2' && b.id === s.own.at)); assert.equal(s.front.parts.find((b) => b.kind === 'h2').id, s.own.at)
  for (const bad of [{ short: good.short.replace(s.own.text, '') }, { long: good.long.replace(s.own.title, '') }, { long: good.long + s.own.note }, { twins: new Map([...good.twins, [one, good.twins.get(one).replace(s.own.note, '')]]) }, { twins: new Map([...good.twins, ['', '# x']]) },
    { pages: s.pages.map((p) => (p.path === one ? { ...p, meta: { ...p.meta, h1: 'Today | Step-by-step guide' } } : p)) }]) assert.equal(faults({ ...good, ...bad }).length, 1)
})
console.log('===TEST_MAIL_GUIDE_OK===')
