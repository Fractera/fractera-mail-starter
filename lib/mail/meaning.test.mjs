// npm run test:mail-meaning — looking back by meaning (step 9.9): the examples of the contract, what has a vector and what has none, a letter erased, a store of vectors that is silent. Every letter and address is made up.
// `-- --real`, by hand: the three numbers of a find on the node's own vectors, 99 made-up records against 30 titles (`meaning.letters.json`; `meaning.sets.json` is the core's, byte for byte), under a name of the bench that is taken away at the end.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { storeHeaders } from '../fractera/store-key.mjs'
import { tick } from './clock.mjs'
import example from './examples.json' with { type: 'json' }
import set from './meaning.letters.json' with { type: 'json' }
import sets from './meaning.sets.json' with { type: 'json' }
import { eraseGone, isNear, NEAR, NEAR_BY_WORDS, payVectors } from './meaning.mjs'
import { boxOf, numberIn } from './names.mjs'
import { HQ, OWN, plainAnswer, plainGate } from './office.test-server.mjs'
import { dropBox, goneVectors, letters, putBox, putHeads, setHold, setLetters } from './store.mjs'
import { endAll, g, person, test } from './world.test-kit.mjs'

if (process.argv.includes('--real')) {
  const env = parseEnv(readFileSync('.env.local', 'utf8')), url = env.REMOTE_DATA_URL.replace(/\/+$/, ''), name = `bench_${process.pid}_measure`, pairs = [], laid = []
  const ask = async (method, path, body) => { const r = await fetch(`${url}/vectors${path}`, { method, headers: { 'Content-Type': 'application/json', ...storeHeaders(env) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() }
  const four = async (list, one) => { const left = [...list]; await Promise.all([1, 2, 3, 4].map(async () => { while (left.length) await one(left.shift()) })) }, whole = (l) => [l.who, l.about, l.gist].filter(Boolean).map((x) => (/[.!?…]$/.test(x) ? x : `${x}.`)).join(' ')
  /** «Who. What about. The gist.»; two parts have no `about`. */
  const parts = (text) => { const [who, ...rest] = text.replace(/\.$/, '').split('. '); return { text, about: rest.length > 1 ? rest[0] : null, gist: rest.slice(rest.length > 1 ? 1 : 0).join('. ') } }
  const own = { titles: set.matters, letters: set.letters.map((l) => ({ of: l.of, ...parts(l.text) })) }, theirs = (s) => ({ titles: Object.values(s.titles), letters: s.letters.map((l) => ({ ...l, of: Object.keys(s.titles).indexOf(l.matter), text: whole(l) })) })
  try {
    for (const [k, s] of Object.entries({ own, A: theirs(sets.A), B: theirs(sets.B) })) {
      await four([...s.letters.entries()], async ([i, l]) => { laid.push(`${name}-${k}-${i}`); await ask('POST', '', { id: `${name}-${k}-${i}`, collection: `${name}-${k}`, text: l.text, refId: String(i) }) })
      await four([...s.titles.entries()], async ([n, query]) => { for (const r of (await ask('POST', '/search', { collection: `${name}-${k}`, query, k: 200 })).results) { const l = s.letters[Number(r.refId)]; pairs.push({ k, right: l.of === n, near: isNear(query, r.score, l), alone: r.score >= NEAR, pair: l.about === 'Течёт кран' && l.of === n }) } })
    }
  } finally { await four(laid, (id) => ask('DELETE', `/${id}`)) }
  const at = (list, how) => [true, false].map((x) => list.filter((p) => p.right === x && p[how]).length)
  for (const k of ['own', 'A', 'B']) { const list = pairs.filter((p) => p.k === k); console.log(`${k}: right ${at(list, 'near')[0]} of ${list.filter((p) => p.right).length}, wrong ${at(list, 'near')[1]} of ${list.filter((p) => !p.right).length}; without the words ${at(list, 'alone').join(' and ')}`) }
  const [right, wrong] = at(pairs, 'near'); console.log(`all: right ${right}, wrong ${wrong}`)
  assert.equal(pairs.length, 990); assert.ok(right >= 42 && wrong <= 3, 'the vectors of the node have changed: measure the three numbers anew'); assert.deepEqual(pairs.filter((p) => p.pair).map((p) => [p.near, p.alone]), [[true, false]], 'the letter called as its matter is found, and by its words alone')
  process.exit(0)
}

const byName = (name) => structuredClone(example.examples.find((e) => e.name === name)), want = byName('look back by meaning'), none = byName('look back by meaning, nothing is near'), K = example.names.box, n = (id) => numberIn(K, id), OF = { caller: HQ.id, box: K }
await test('the examples: the four that are near, the nearest first; nothing near is `meaning: true` too; the store silent or not paid yet — `meaning: false`; a letter still owed to the caller is left out', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-29T09:00:00Z') }) // the examples are of 28 December
  const p = await person(), school = byName('the day with closed letters').answerHas, more = [...school.waiting, ...school.rest].map((c) => c.record).filter((r) => !want.answer.letters.some((l) => l.id === r.id)), all = [...want.answer.letters, ...more]
  await putBox(OF, { address: 'anna.example@gmail.com', account: { name: 'Анна', google: true, lang: 'ru', on: true, ...await p.home(), since: new Date(want.answer.since * 1000).toISOString().slice(0, 10) } }, p.env); await setHold(OF, false, p.env)
  await putHeads(OF, all.map((l, i) => ({ letter: n(l.id), thread: n(l.thread), mid: `m${i}`, folder: 'All', uid: i + 1, head: 'letter', mine: l.mine, spam: false, re: false, at: l.at, got_at: l.at, address: l.from.address, sent_to: l.to, proven: l.from.proven, job: l.job ?? null, answers: l.answers ?? null })), p.env)
  await setLetters(OF, ['kind', 'language', 'who', 'firm', 'about', 'gist', 'topic', 'state', 'request', 'steps', 'term', 'amount', 'place', 'numbers', 'files', 'urgent', 'sure', 'sorted_at', 'told_at'], all.map((l) => ({ ...l, letter: n(l.id), steps: l.case, sorted_at: 5, told_at: 6 })), {}, p.env)
  // how near each is stands in the example: the four in this order, the others farther than the threshold
  const order = want.answer.letters.map((l) => l.text); p.base.near = (query, text) => (query === want.body.about && order.includes(text) ? 0.9 - order.indexOf(text) / 10 : NEAR - 0.01)
  assert.equal((await p.find(want.body)).body.meaning, false, 'nobody has made a vector yet: it is not «nothing was found»')
  await payVectors(HQ.id, { env: p.env }); assert.equal(p.base.vectors.size, all.length - more.filter((l) => l.kind === 'access').length); assert.ok(more.some((l) => l.kind === 'access'))
  for (const e of [want, none]) assert.deepEqual(await p.find(e.body), { status: e.status, body: e.answer }, e.name)
  const names = (r) => r.body.letters.map((l) => l.id), [a, b, c, d] = want.answer.letters.map((l) => l.id)
  // beside a talk: its letters as they were, then the near ones that are not there yet, within the same limit
  const beside = { ...want.body, threads: [want.answer.letters[0].thread] }, alone = await p.find({ threads: beside.threads, lang: 'ru' }); assert.deepEqual(names(alone), [a, b]); assert.equal(alone.body.meaning, false)
  assert.deepEqual([names(await p.find(beside)), names(await p.find({ ...beside, limit: 3 }))], [[a, b, c, d], [a, b, c]]); const two = await p.find({ ...want.body, limit: 2 }); assert.deepEqual([names(two), two.body.more], [[a, b], true])
  assert.deepEqual(names(await p.find({ ...want.body, until: want.answer.letters[1].at })), [a, b]); await setLetters(OF, ['told_at'], [{ letter: n(b), told_at: null }], {}, p.env); assert.deepEqual(names(await p.find(want.body)), [a, c, d])
  p.base.state.mute = true; const r = await p.find(beside); assert.deepEqual([r.status, names(r), r.body.meaning], [200, [a], false])
  mock.timers.reset()
})

const at = (h) => `2026-12-20T${String(h).padStart(2, '0')}:00:00Z`, A = { name: 'Taller', address: 'pedro@taller.example' }, C = { name: 'Colegio', address: 'info@colegio.example' }
const BOX = { all: [{ id: 'a', from: A, subject: 'Cómoda', text: '¿Arreglamos la cómoda?', at: at(1), talk: 1 }, { id: 'b', from: C, subject: 'Reunión', text: '¿Vendrá?', at: at(2), talk: 2 }, { id: 'c', from: A, subject: 'Acceso', text: 'Su código de acceso es 482913', at: at(3), talk: 3 }, { id: 'd', from: { address: 'news@shop.example' }, headers: { 'List-Unsubscribe': 'x' }, subject: 'Rebajas', text: 'Todo barato', at: at(4), talk: 4 }, { id: 'e', me: true, to: A.address, subject: 'Ремонт комода у мастера', text: 'Zorblatt', at: at(5), talk: 5 }], spam: [{ id: 's', from: A, subject: 'x', text: '¿?', at: at(6), talk: 6 }] }
const start = async () => { const p = await person({ box: structuredClone(BOX), gate: (i) => plainGate(i), answer: (i) => plainAnswer(i, (l) => ({ line: l.address === A.address ? 'Ремонт комода, спрашивает о дне' : 'Собрание, ждут ответа' })) }); await p.name(); return p }
const of = { caller: HQ.id, box: boxOf(HQ.id, OWN) }, seen = async (p, about = 'ремонт комода') => { const { body } = await p.find({ about }); return [body.letters.map((l) => l.thread).sort(), body.meaning] }
await test('a look makes a vector of each living letter, of its record alone: none of junk, of the spam, of a closed one; nothing is made twice', async () => {
  const p = await start(); await p.look(); const kept = [...p.base.vectors.values()].map((v) => v.text).sort()
  assert.deepEqual(kept, ['Colegio. Собрание, ждут ответа.', 'Taller. Ремонт комода, спрашивает о дне.', `Вы для ${A.address}. Ремонт комода у мастера.`]); assert.deepEqual(await seen(p), [[g('1'), g('5')], true])
  const made = p.base.vectors; let asked = 0; const set0 = made.set.bind(made); made.set = (...a) => { asked++; return set0(...a) }; await p.look(); assert.equal(asked, 0)
})
await test('negative: a letter erased is not found any more, also while the vectors are silent, and its vector goes with the next look; a box taken away leaves none', async () => {
  const p = await start(); await p.look(); p.base.state.mute = true; await p.shut({ value: C.address }); p.base.state.mute = false
  assert.ok([...p.base.vectors.values()].some((v) => v.text.startsWith('Colegio')), 'it could not be forgotten yet'); assert.deepEqual(await seen(p, 'собрание ждут'), [[], true]); await p.look(); assert.ok(![...p.base.vectors.values()].some((v) => v.text.startsWith('Colegio')))
  assert.deepEqual([p.base.vectors.size, await goneVectors(9, p.env)], [2, []]); await dropBox(of, p.env); assert.equal((await goneVectors(9, p.env)).length, 2)
  // the same mailbox connected again before they were forgotten: the old ones go first, the new ones stay
  await p.name(); await p.look(); assert.deepEqual([p.base.vectors.size, await goneVectors(9, p.env)], [2, []]); await dropBox(of, p.env); await tick({ env: p.env }); assert.equal(p.base.vectors.size, 0, 'no look comes any more: the clock forgets them')
})
await test('negative: the vectors are silent — a look is a look, talks and addresses answer as before, `meaning: false`; the next look pays the debt; the power that goes off on the way loses none', async () => {
  const p = await start(); p.base.state.mute = true; await p.look(); const r = (await p.find({ about: 'ремонт комода', addresses: [A.address] })).body; assert.deepEqual([r.letters.map((l) => l.thread), r.meaning, (await p.state()).state], [[g('1'), g('3'), g('5')], false, 'working'])
  const owed = async () => (await letters(of, {}, p.env)).filter((x) => x.kind === 'letter' && !x.spam && !x.vector_at).length; assert.equal(await owed(), 3)
  p.base.state.mute = false; const set0 = p.base.vectors.set.bind(p.base.vectors); p.base.vectors.set = (...a) => { p.base.vectors.set = set0; set0(...a); p.base.state.dark = true }; await p.look().catch(() => {}); p.base.heal(); assert.equal(await owed(), 3)
  // the letter whose vector was on its way is erased: the row knew it, so the vector goes too
  const [id] = [...p.base.vectors.keys()]; await eraseGone(p.env); assert.ok(p.base.vectors.has(id)); await p.look(); assert.deepEqual([await owed(), p.base.vectors.size, await seen(p)], [0, 3, [[g('1'), g('5')], true]])
})
await test('a letter that is called as its matter is found though its record is far: by two words of the title, or all of them when it has fewer; one word of two, a word in the name of the firm, too far — not', async () => {
  const p = await person({ box: { all: [{ id: 'gil', from: { name: 'Fontanería Gil', address: 'gil@agua.example' }, subject: 'x', text: '¿?', at: at(1), talk: 1 }, { id: 'kran', from: { name: 'Кран Течёт', address: 'k@kran.example' }, subject: 'y', text: '¿? y', at: at(2), talk: 2 }] }, answer: (i) => plainAnswer(i, (l) => (l.address === 'gil@agua.example' ? { about: 'Течёт кран', line: 'Сантехник придёт в пятницу' } : { about: 'Смета', line: 'Ждут согласия' })) }); await p.name(); await p.look()
  const found = async (about, score) => { p.base.near = () => score; return (await p.find({ about })).body.letters.map((l) => l.thread) }, GIL = [g('1')]
  assert.deepEqual([await found('Течёт кран', 0.41), await found('Течёт кран на кухне', 0.26), await found('ТЕЧЁТ КРАНЫ', 0.2), await found('Сантехника', 0.3)], [GIL, GIL, [], GIL])
  assert.deepEqual([await found('Течёт кран на кухне', NEAR_BY_WORDS - 0.01), await found('Кран для ванной', NEAR - 0.01), await found('Он и я', 0.4), await found('Течёт кран', NEAR)], [[], [], [], [g('2'), g('1')]])
})
if (!process.argv.includes('--only')) {
  const hook = `import { registerHooks } from 'node:module'; registerHooks({ load(url, c, next) { const r = next(url, c); if (!url.endsWith('/lib/mail/meaning.mjs')) return r; const s = String(r.source), at = 'return score >= NEAR_BY_WORDS && '; if (s.split(at).length !== 2) throw new Error('nothing to spoil'); return { ...r, source: s.replace(at, 'return false && ') } } })`
  const red = await new Promise((ok) => { let out = ''; const c = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, fileURLToPath(import.meta.url), '--only', 'a letter that is called as its matter'], { windowsHide: true }); c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { out += d }); c.on('close', (code) => ok({ code, out })) })
  await test('negative: the words count for nothing — the pair is not found, red', () => assert.ok(red.code !== 0 && red.out.includes('AssertionError'), red.out.slice(0, 900)))
}
await endAll()
console.log('===TEST_MAIL_MEANING_OK===')
process.exit(0)
