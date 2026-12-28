// npm run test:mail-callers-apart — who calls is told by the key alone (step 12), through the real routes. This element holds ONLY ITS OWN KEY, as on every server: SETTINGS_SECRET = ELEMENT_KEY, DATA_SECRET empty; a neighbour comes with
// the pair key that the core mints for it. Two callers: each its own box, letters and rules; no key, a foreign key — refused, and nothing is read or changed.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { elementKeyOf, pairKeyOf } from '../element-key.mjs'
import { storeHeaders, storeScope } from '../fractera/store-key.mjs'
import { boxOf, nameOf } from './names.mjs'
import { HQ, OWN, PASSWORD, postOffice } from './office.test-server.mjs'
import { red, SPOILED } from './spoil.test-kit.mjs'
import { boxes, taught, teach } from './store.mjs'
import { endAll, person, test } from './world.test-kit.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
registerHooks({ resolve: (s, c, next) => next(s === 'next/server' ? 'next/server.js' : s.startsWith('@/') ? pathToFileURL(`${root}${s.slice(2)}${/\.\w+$/.test(s) ? '' : '.ts'}`).href : s, c) })
const { NextRequest } = await import('next/server.js'), route = Object.fromEntries(await Promise.all(['mailbox', 'mail-letter', 'mail-rules', 'mail-threads', 'mail-settings', 'mail-day'].map(async (d) => [d, await import(`../../app/api/${d}/route.ts`)])))

const DATA = 'the-data-key-of-a-test-node-0123456789', KEY = elementKeyOf('mail', DATA), TWO = 'second'
const p = await person({ box: { gmail: false, inbox: [{ from: { address: 'eva@one.example' }, subject: 'For the first', text: 'Hello?', talk: 1 }] } })
const other = await postOffice({ gmail: false, inbox: [{ from: { address: 'bob@two.example' }, subject: 'For the second', text: 'Hello?', talk: 7 }] })
Object.assign(process.env, p.env, { SETTINGS_SECRET: KEY, DATA_SECRET: '' }); for (const who of [HQ.id, TWO]) p.vault(PASSWORD.replace(/ /g, ''), who)
const call = async (key, door, method = 'GET', body = null, query = '') => {
  const r = await route[door][method](new NextRequest(`http://127.0.0.1/api/${door}${query}`, { method, headers: { ...(key === null ? {} : { 'x-node-key': key }), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })), text = await r.text()
  return { status: r.status, text, body: JSON.parse(text) }
}
const K1 = pairKeyOf(HQ.id, KEY), K2 = pairKeyOf(TWO, KEY)

await test('with an empty data key of the node the space in the base is this element\'s own', () => {
  const h = storeHeaders({ DATA_SECRET: '', SETTINGS_SECRET: KEY, ELEMENT_KEY: KEY }); assert.deepEqual([h, storeScope(h)], [{ 'X-Element-Key': KEY }, 'element mail'])
  assert.deepEqual(Object.keys(storeHeaders({ DATA_SECRET: DATA, ELEMENT_KEY: KEY })), ['X-Data-Secret'], 'negative: with the key of the node it would be the space of the node')
})
await test('two callers: each sees its own box, letters and rules alone', async () => {
  const { isLooking, lookNow } = await import('./look.mjs')
  for (const [key, port, since] of [[K1, p.post.port, '2026-12-01'], [K2, other.port, '2026-12-02']]) { const r = await call(key, 'mailbox', 'POST', { address: OWN, since, consent: true, lang: 'en', imap: { host: '127.0.0.1', port } }); assert.equal(r.status, 200, r.text) }
  assert.deepEqual((await boxes(undefined, process.env)).map((b) => b.caller).sort(), [HQ.id, TWO].sort(), 'each caller has a row of its own')
  for (const who of [HQ.id, TWO]) { while (isLooking(who)) await new Promise((ok) => setTimeout(ok, 20)); await lookNow(who, { env: process.env, tell: p.tell, hand: p.hand }) } // the door has begun a look of its own
  await teach(HQ.id, { id: 'r1', sort: 'own', body: { id: 'r1', name: 'Rule of the first', letters: 'x', text: 'x', people: false, who: [], chat: false, at: 1, label: { name: 'L1', color: 'red' } } }, process.env)
  const [a, b] = [await call(K1, 'mailbox'), await call(K2, 'mailbox')]; assert.notEqual(a.body.box.id, b.body.box.id)
  for (const door of ['mail-threads', 'mail-day']) { const [x, y] = [await call(K1, door), await call(K2, door)]; assert.deepEqual([x.status, y.status], [200, 200], x.text + y.text); assert.ok(x.text.includes('one.example') && !x.text.includes('two.example'), `${door}: the first`); assert.ok(y.text.includes('two.example') && !y.text.includes('one.example'), `${door}: the second`) }
  const [x, y] = [await call(K1, 'mail-rules'), await call(K2, 'mail-rules')]; assert.ok(x.text.includes('Rule of the first')); assert.ok(!y.text.includes('Rule of the first')); assert.equal((await taught(TWO, ['own'], process.env)).length, 0)
})
await test('a letter named by its owner\'s name is not there for the other one', async () => {
  const { letters } = await import('./store.mjs'), of = { caller: HQ.id, box: boxOf(HQ.id, OWN) }, [l] = await letters(of, {}, process.env), id = nameOf(of.box, l.letter)
  const mine = await call(K1, 'mail-letter', 'GET', null, `?id=${id}`), theirs = await call(K2, 'mail-letter', 'GET', null, `?id=${id}`); assert.equal(mine.status, 200, mine.text); assert.ok(theirs.status >= 400 && !theirs.text.includes('one.example'))
})
await test('no key, a foreign key, a key of another name, a key made for another element: 401 at every door, and nothing is changed', async () => {
  const before = p.kept(), wrong = [null, '', 'made-up', HQ.id, DATA, pairKeyOf(HQ.id, elementKeyOf('maps', DATA)), `${TWO}.${K1.split('.')[1]}`, elementKeyOf(HQ.id, DATA)]
  for (const key of wrong) for (const [door, methods] of Object.entries(route)) for (const m of ['GET', 'POST', 'DELETE'].filter((x) => methods[x])) { const r = await call(key, door, m, m === 'GET' ? null : { on: false }); assert.equal(r.status, 401, `${m} ${door}`); assert.ok(!r.text.includes('example')) }
  assert.equal(p.kept(), before)
})
if (!SPOILED) await test('negative: callers told by nothing, a key nobody checks — red', async () => {
  red(import.meta.url, 'two callers', ['/lib/callers/callers.mjs', "caller?.kind === 'element' && ID.test(String(caller.id ?? '')) ? caller.id : null", "'one'"], /AssertionError/)
  red(import.meta.url, 'no key', ['/lib/element-key.mjs', 'return sameKey(presented.slice(dot + 1), mac(secret, label, id)) ? id : null', 'return id'], /AssertionError/)
})
await other.close(); await endAll()
console.log('===TEST_MAIL_CALLERS_APART_OK===')
process.exit(0)
