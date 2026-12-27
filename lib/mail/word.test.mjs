// npm run test:mail-word — when there is something to say (step 4), on a made-up box and a made-up clock. The caller's door is a stand-in; one test goes through the real call.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mock } from 'node:test'
import { CONTRACT } from '../../app/api/contract/contract.mjs'
import { HQ, plainAnswer } from './office.test-server.mjs'
import { tick as clockTick } from './clock.mjs'
import { patch } from './store.mjs'
import { readThreads } from './threads.mjs'
import { momentIn, timeIn } from './wall.mjs'
import { endAll, person, same, test, g } from './world.test-kit.mjs'

mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-26T18:00:00Z') })
/** The clock on the wall in Canary, which is UTC in winter. */
const go = (iso) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: Date.parse(`${iso}Z`) }) }
const sec = (iso) => Date.parse(`${iso}Z`) / 1000
const A = { name: 'Aguas del Sur', address: 'avisos@aguas.example' }
/** `!` in a letter — urgent; `term:…` — its day; `know` — needs nothing. */
const answer = (input) => plainAnswer(input, (l) => ({ urgent: l.text.includes('!'), state: l.text.includes('know') ? 'know' : 'act', ...(/term:(\S+)/.test(l.text) ? { term: /term:(\S+)/.exec(l.text)[1] } : {}) }))
const start = async ({ all = [], spam, zone = 'Europe/Lisbon', digest = false } = {}) => {
  go('2026-12-26T18:00:00'); const p = await person({ box: { all, spam }, answer })
  await p.name(); await p.set({ zone, digest: { on: digest, at: '08:00' } }); await p.look(); p.said = () => p.told.splice(0)
  p.come = (talk, text, at, more = {}) => p.post.deliver({ from: A, subject: `S${talk}`, text, at: `${at}Z`, talk, ...more })
  p.at = async (iso) => { go(iso); await p.look(); return p.said() }
  return p
}
const brief = (list) => list.map((b) => [b.kind, ...b.letters.map((c) => c.id)])
const D = '2026-12-27T'

await test('an urgent letter by day: one word at that look with the card and its two facts, none after; one that can wait — none', async () => {
  const p = await start(); p.come(1, 'воды не будет!', `${D}09:15:00`, { server: 'mx.google.com; dmarc=pass header.from=aguas.example' }); p.come(2, 'счёт', `${D}09:16:00`)
  const [b, ...rest] = await p.at(`${D}09:20:00`); assert.deepEqual([b.kind, rest, b.letters.length], ['urgent', [], 1])
  const c = b.letters[0]; assert.deepEqual(c, { ...(await p.list({ ids: g('1') })).list[0], proven: true, links: false }); assert.equal(c.urgent, true)
  for (const h of ['09:30', '12:00', '21:50']) assert.deepEqual(await p.at(`${D}${h}:00`), [])
})
await test('no answer or 503: once more at the next look, then none; the power goes off on the way: one repeat; an older caller: nothing more today, tomorrow anew', async () => {
  let p = await start(); p.take = () => 'again'; p.come(1, 'воды нет!', `${D}09:15:00`)
  assert.deepEqual([brief(await p.at(`${D}09:20:00`)), brief(await p.at(`${D}09:30:00`)), await p.at(`${D}09:40:00`)], [[['urgent', g('1')]], [['urgent', g('1')]], []])
  p = await start(); p.come(1, 'воды нет!', `${D}09:15:00`); p.take = () => { throw new Error('the power went off') }
  const warn = console.warn, lines = []; console.warn = (x) => lines.push(x); assert.equal((await p.at(`${D}09:20:00`)).length, 1); console.warn = warn; assert.equal(lines.length, 1)
  p.take = () => 'end'; assert.deepEqual([(await p.at(`${D}09:30:00`)).length, (await p.at(`${D}09:40:00`)).length], [1, 0])
  p = await start(); p.take = () => 'none'; p.come(1, 'воды нет!', `${D}09:15:00`); assert.equal((await p.at(`${D}09:20:00`)).length, 1)
  p.come(2, 'и света нет!', `${D}09:25:00`); assert.deepEqual([await p.at(`${D}09:30:00`), await p.at(`${D}20:00:00`)], [[], []])
  p.take = () => 'end'; assert.deepEqual(brief(await p.at('2026-12-28T08:01:00')), [['urgent', g('2'), g('1')]])
})
await test('never: a letter of the first pass, one that came before its end, a closed sender, the spam, a mailing, a matter whose day is over, the switch off', async () => {
  const p = await start({ all: [1, 2, 3].map((n) => ({ from: A, subject: `S${n}`, text: 'нет!', at: '2026-12-26T09:00:00Z', talk: n })) }); assert.deepEqual([p.said(), await p.at(`${D}09:00:00`)], [[], []])
  p.come(4, 'опоздало!', '2026-12-26T17:59:00'); assert.deepEqual(await p.at(`${D}09:10:00`), [])
  await p.shut({ value: '@bank.example', name: 'Мой банк' }); p.come(5, 'SECRET!', `${D}09:12:00`, { from: { name: 'Banco', address: 'x@bank.example' } })
  p.come(7, 'term:2026-12-26 — 26.12!', `${D}09:12:00`); p.come(8, 'скидки!', `${D}09:12:00`, { headers: { 'List-Unsubscribe': '<mailto:x@y.example>' } })
  p.post.deliver({ from: A, subject: 'spam', text: 'заплатите!', at: `${D}09:12:00Z`, talk: 9 }, '[Gmail]/Spam'); assert.deepEqual(await p.at(`${D}09:20:00`), [])
  assert.equal((await p.cards()).find((c) => c.id === g('9')).urgent, true, 'it is urgent by the model, and yet not told'); assert.ok(!(await p.cards()).some((c) => c.id === g('5')))
  await p.set({ urgentNow: false }); p.come(10, 'выключено!', `${D}10:00:00`); assert.deepEqual(await p.at(`${D}10:05:00`), [])
  await p.set({ urgentNow: true }); assert.deepEqual(await p.at(`${D}10:15:00`), [], 'turned on again: no old letters at once'); p.come(11, 'включено!', `${D}10:20:00`); assert.deepEqual(brief(await p.at(`${D}10:25:00`)), [['urgent', g('11')]])
})
await test('at night nobody is woken: 22:00 to 08:00; three letters a word, the freshest; four words a day', async () => {
  const p = await start(); p.come(1, 'ночь!', `${D}21:58:00`); assert.deepEqual([await p.at(`${D}22:00:00`), await p.at('2026-12-28T07:59:00')], [[], []]); assert.deepEqual(brief(await p.at('2026-12-28T08:00:00')), [['urgent', g('1')]])
  for (const n of [2, 3, 4, 5, 6]) p.come(n, 'сразу!', `2026-12-28T09:0${n}:00`)
  assert.deepEqual([brief(await p.at('2026-12-28T09:10:00')), await p.at('2026-12-28T09:20:00')], [[['urgent', g('6'), g('5'), g('4')]], []])
  for (const [n, h] of [[7, '10'], [8, '11'], [9, '12'], [10, '13']]) { p.come(n, 'ещё!', `2026-12-28T${h}:00:00`); assert.equal((await p.at(`2026-12-28T${h}:05:00`)).length, n < 9 ? 1 : 0, `letter ${n}`) }
  p.come(11, 'завтра!', '2026-12-29T09:00:00'); assert.deepEqual(brief(await p.at('2026-12-29T09:05:00')), [['settled', g('1')], ['urgent', g('11')]])
})
await test('one correspondence is told once; a new letter in it — only when that letter is urgent itself', async () => {
  const p = await start(); p.come(1, 'нет воды!', `${D}09:00:00`); assert.equal((await p.at(`${D}09:05:00`)).length, 1)
  p.come(1, 'подробности', `${D}10:00:00`); assert.deepEqual(await p.at(`${D}10:05:00`), [])
  p.come(1, 'прорвало трубу!', `${D}11:00:00`); assert.deepEqual(brief(await p.at(`${D}11:05:00`)), [['urgent', g('1')]])
})
await test('answered from another program before the word — no word; after it — «settled» once, with the second of the answer; marked; its day is over', async () => {
  const mine = (p, talk, at) => p.post.deliver({ me: true, to: A.address, subject: 'Re', text: 'Да', at: `${at}Z`, talk })
  let p = await start(); p.come(1, 'ждём!', `${D}03:00:00`); assert.deepEqual(await p.at(`${D}03:05:00`), []); mine(p, 1, `${D}07:50:00`); assert.deepEqual([await p.at(`${D}08:05:00`), await p.at(`${D}08:15:00`)], [[], []])
  p = await start(); for (const n of [1, 2, 3]) p.come(n, 'ждём!', `${D}09:0${n}:00`); await p.at(`${D}09:10:00`); mine(p, 1, `${D}09:30:10`)
  let [b] = await p.at(`${D}09:35:00`); assert.deepEqual([b.kind, b.letters.length, b.letters[0].id, b.letters[0].did, b.letters[0].doneAt, b.letters[0].state], ['settled', 1, g('1'), 'answered', sec(`${D}09:30:10`), 'wait_them']); assert.deepEqual(await p.at(`${D}09:45:00`), [])
  go(`${D}10:00:00`); await p.fix({ id: g('2'), state: 'know' }); [b] = await p.at(`${D}10:01:00`); assert.deepEqual([b.letters.map((c) => [c.id, c.did, c.doneAt])], [[[g('2'), 'marked', sec(`${D}10:00:00`)]]])
  assert.deepEqual(await p.at('2026-12-28T23:59:00'), []); p.take = () => 'again'
  for (const h of ['00:01', '00:11']) { [b] = await p.at(`2026-12-29T${h}:00`); assert.deepEqual(b.letters.map((c) => [c.id, c.did, c.doneAt]), [[g('3'), 'over', sec('2026-12-29T00:00:00')]]) }
  assert.deepEqual(await p.at('2026-12-29T00:21:00'), [])
  p = await start(); p.come(1, 'ждём!', `${D}09:00:00`); await p.at(`${D}09:05:00`); p.come(1, 'know: воду дали', `${D}11:00:00`); [b] = await p.at(`${D}11:05:00`); assert.deepEqual([b.letters[0].did, b.letters[0].doneAt], ['over', sec(`${D}11:00:00`)])
  p = await start(); p.come(1, 'ждём!', `${D}09:00:00`); await p.at(`${D}09:05:00`); await p.shut({ value: A.address }); assert.deepEqual(await p.at(`${D}09:15:00`), [], 'closed after the word: nothing is said of them')
})
await test('the clock of another country: 08:00 and 22:00 are those of Tokyo', async () => {
  const p = await start({ zone: 'Asia/Tokyo' }); p.come(1, 'ночь!', '2026-12-26T20:00:00'); assert.deepEqual([await p.at('2026-12-26T22:59:00'), brief(await p.at('2026-12-26T23:00:00'))], [[], [['urgent', g('1')]]])
  p.come(2, 'вечер!', `${D}13:30:00`); assert.deepEqual(await p.at(`${D}13:35:00`), [])
  assert.deepEqual(brief(await p.at(`${D}23:05:00`)), [['urgent', g('2')]])
})
await test('through the real call: the pair key and the body at the door; 200, 503, 404, 403 and 422, and not one word of a letter in the log', async () => {
  const got = [], lines = [], say = [200, 503, 403, 422, 404], warn = console.warn
  const hq = createServer((req, res) => { let t = ''; req.on('data', (d) => { t += d }).on('end', () => { const status = say[got.length] ?? 200; got.push([req.method, req.url, req.headers['x-node-key'], JSON.parse(t).letters[0].id]); res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(status === 200 ? { ok: true, said: false, why: 'already' } : { ok: false, error: 'x' })) }) })
  await new Promise((ok) => hq.listen(0, '127.0.0.1', ok))
  const p = await start(); p.mind.door = hq.address().port; console.warn = (...a) => lines.push(a.join(' '))
  const at = async (h) => { go(`${D}${h}:00`); await p.look({ tell: undefined }) }
  p.come(1, 'SECRET!', `${D}09:00:00`); await at('09:05'); await at('09:15'); assert.deepEqual(got, [['POST', '/api/mail-word', 'pair-key', g('1')]])
  p.come(2, 'SECRET!', `${D}10:00:00`); await at('10:05'); assert.equal(got.length, 2); assert.equal(lines.length, 0)
  await patch(HQ.id, 'state', { word: {} }, p.env); await at('10:15'); await at('10:25'); assert.equal(got.length, 3)
  p.come(3, 'SECRET!', `${D}11:00:00`); await at('11:05'); await at('11:15'); assert.equal(got.length, 4); assert.equal(lines.length, 2)
  await patch(HQ.id, 'state', { word: {} }, p.env); p.come(4, 'SECRET!', `${D}12:00:00`); await at('12:05'); await at('12:15'); assert.equal(got.length, 5)
  console.warn = warn; assert.ok(lines.every((l) => /HTTP 4(03|22)$/.test(l))); hq.closeAllConnections(); await new Promise((ok) => hq.close(ok))
})
const tick = async (p, iso) => { go(iso); await clockTick({ env: p.env, tell: p.tell }); return p.said() }
const ids = (list) => list.map((c) => c.id)
await test('a letter of the night: none at night, inside the digest of 08:00 by its number, none of its own after; with a digest at 10:00 — its own word at 08:00', async () => {
  let p = await start({ digest: true }); assert.equal((await p.at(`${D}02:59:00`)).length, 0); p.come(1, 'ночь!', `${D}03:00:00`); p.come(2, 'счёт', `${D}03:01:00`)
  assert.deepEqual([await p.at(`${D}03:05:00`), await p.at(`${D}07:55:00`), await tick(p, `${D}07:59:00`)], [[], [], []])
  const [b, ...rest] = await tick(p, `${D}08:00:00`); assert.deepEqual([b.kind, rest, b.day, b.from, b.to, b.urgent, ids(b.waiting), b.waitingAll], ['digest', [], '2026-12-27', sec('2026-12-26T08:00:00'), sec(`${D}08:00:00`), [g('1')], [g('2'), g('1')], 2])
  for (const h of ['08:10', '08:20', '12:00']) assert.deepEqual(await p.at(`${D}${h}:00`), [])
  p.post.deliver({ me: true, to: A.address, subject: 'Re', text: 'Да', at: `${D}12:10:00Z`, talk: 1 }); assert.deepEqual(brief(await p.at(`${D}12:15:00`)), [['settled', g('1')]], 'the digest told it, so its end is told too')
  p = await start(); await p.set({ digest: { on: true, at: '10:00' } }); p.come(1, 'ночь!', `${D}03:00:00`); await p.at(`${D}03:05:00`)
  assert.deepEqual(brief(await p.at(`${D}08:00:00`)), [['urgent', g('1')]]); const [d] = await tick(p, `${D}10:00:00`); assert.deepEqual([d.kind, d.urgent, ids(d.waiting)], ['digest', [], [g('1')]])
})
await test('two days — two digests; the computer slept till 11:50 — one, till 12:10 — none; the clock itself looks at the hour, and not every minute after it', async () => {
  const p = await start({ all: [{ from: A, subject: 'x', text: 'ждём', at: '2026-12-26T09:00:00Z', talk: 1 }], digest: true })
  await p.at(`${D}07:55:00`); assert.equal((await p.state()).next, sec(`${D}08:00:00`)); const opened = () => p.post.state.opened
  assert.equal((await tick(p, `${D}08:00:30`))[0].day, '2026-12-27'); const n = opened(); await tick(p, `${D}08:01:30`); await tick(p, `${D}08:09:00`); assert.equal(opened(), n); await tick(p, `${D}08:10:30`); assert.equal(opened(), n + 1)
  assert.deepEqual((await tick(p, '2026-12-28T11:50:00')).map((b) => b.day), ['2026-12-28']); assert.deepEqual(await tick(p, '2026-12-29T12:10:00'), []); assert.deepEqual((await tick(p, '2026-12-30T08:00:00')).map((b) => b.day), ['2026-12-30'])
  // the hour is late in the evening, and the computer wakes after midnight: it is the digest of the day before, and the next evening has its own
  await p.set({ digest: { on: true, at: '23:00' } }); assert.deepEqual((await tick(p, '2026-12-31T01:00:00')).map((b) => b.day), []); await p.at('2026-12-31T22:00:00'); assert.deepEqual((await tick(p, '2027-01-01T01:00:00')).map((b) => [b.day, b.to]), [['2026-12-31', sec('2026-12-31T23:00:00')]]); assert.deepEqual((await tick(p, '2027-01-01T23:00:00')).map((b) => b.day), ['2027-01-01'])
})
await test('the numbers add up; whose closed letters by the person\'s own word; the spam is named nowhere; a paid bill is not named; an urgent one that did not fit has its own word', async () => {
  const p = await start({ digest: true }); await p.shut({ value: '@bank.example', name: 'Мой банк' }); await p.shut({ value: 'clinic@any.example' }); go('2026-12-26T20:00:00'); const E = '2026-12-26T'
  for (const x of [1, 2, 3]) p.come(20 + x, 'SECRET!', `${E}20:0${x}:00`, { from: { name: 'Banco Secreto', address: `n${x}@bank.example` }, subject: 'SECRETO' }); p.come(24, 'SECRET', `${E}20:05:00`, { from: { name: 'Clinica', address: 'clinic@any.example' } })
  p.come(1, 'ночь!', `${E}22:30:00`); for (const x of [2, 3, 4, 5, 6]) p.come(x, 'ждём', `${E}23:0${x}:00`)
  p.come(7, 'know term:2026-12-28 — 28.12', `${E}21:00:00`); p.come(8, 'know term:2027-01-05 — 05.01', `${E}21:01:00`); p.come(9, 'know term:2026-12-27 — 27.12', `${E}21:02:00`); p.come(10, 'know term:2027-01-04 — 04.01', `${E}21:03:00`); p.come(11, 'know так', `${E}21:04:00`); p.come(12, 'know term:2026-12-20 — 20.12', `${E}21:05:00`)
  p.come(13, 'скидки', `${E}21:06:00`, { headers: { 'List-Unsubscribe': '<mailto:x@y.example>' } }); p.post.deliver({ from: A, subject: 'spam', text: 'срочно!', at: `${E}21:07:00Z`, talk: 14 }, '[Gmail]/Spam')
  p.come(15, 'term:2026-12-28 — 28.12', `${E}21:08:00`); await p.at(`${E}23:30:00`); await p.fix({ id: g('15'), state: 'know' })
  const ask = p.answer; p.answer = () => ({ status: 503, body: { ok: false, reason: 'busy' } }); p.come(16, 'позже', `${D}07:00:00`)
  const [b, own, ...rest] = await p.at(`${D}08:00:00`); p.answer = ask
  assert.deepEqual([b.letters, ids(b.waiting), b.waitingAll, ids(b.due), b.closed, b.urgent], [20, [g('6'), g('5'), g('4'), g('3'), g('2')], 6, [g('9'), g('7'), g('10')], [{ name: 'Мой банк', count: 3 }, { name: 'clinic@any.example', count: 1 }], []])
  // 20 = 8 named + 4 closed + 1 that is not sorted yet + 1 mailing, told by its own rule + 6 others
  assert.equal(b.rest, 6); assert.deepEqual(b.offers, { unread: 1, phrase: null }, 'Claude was busy with the letters: it is not asked about the mailings too'); assert.equal(b.letters, b.waiting.length + b.due.length + 4 + 1 + b.offers.unread + b.rest); assert.ok(!/SECRET|Secreto|Clinica|n1@/.test(JSON.stringify(b)))
  assert.deepEqual([brief([own]), rest], [[['urgent', g('1')]], []])
  await p.at('2026-12-30T21:00:00'); assert.ok(!JSON.stringify((await readThreads(HQ.id, p.env)).closedOf ?? {}).includes(':'), 'which of the closed wrote is forgotten in three days')
})
await test('nothing came, nobody waits, nothing is due — none; a debit tomorrow alone is a reason; the switch off; an hour set after it had passed; the first pass ended after it', async () => {
  let p = await start({ digest: true }); assert.deepEqual([await tick(p, `${D}08:00:00`), await p.at(`${D}08:30:00`)], [[], []])
  p = await start({ all: [{ from: A, subject: 'x', text: 'know term:2026-12-28 — 28.12', at: '2026-12-20T09:00:00Z', talk: 1 }], digest: true }); let [b] = await p.at(`${D}08:00:00`); assert.deepEqual([b.letters, b.waitingAll, ids(b.due)], [0, 0, [g('1')]])
  p = await start({ all: [{ from: A, subject: 'x', text: 'ждём', at: '2026-12-26T09:00:00Z', talk: 1 }] }); assert.deepEqual(await p.at(`${D}08:00:00`), [])
  go(`${D}09:00:00`); await p.set({ digest: { on: true, at: '08:30' } }); assert.deepEqual(await p.at(`${D}09:05:00`), []); go(`${D}09:06:00`); await p.set({ digest: { on: true, at: '09:30' } }); assert.equal((await tick(p, `${D}09:30:00`)).length, 1)
  go(`${D}09:31:00`); await p.set({ digest: { on: true, at: '10:00' } }); assert.deepEqual(await p.at(`${D}10:01:00`), [], 'once a day, whatever the hour becomes')
  go(`${D}09:00:00`); p = await person({ box: { all: [{ from: A, subject: 'x', text: 'ждём', at: `${D}07:00:00Z`, talk: 1 }] }, answer }); await p.name(); await p.set({ zone: 'Europe/Lisbon' }); await p.look(); go(`${D}09:10:00`); await p.look(); assert.deepEqual(p.told, [])
})
await test('the digest is not taken: once more, and its urgent letter waits for it, then has its own word; a look begun before the hour does not say it, the next minute does', async () => {
  const p = await start({ digest: true }); p.come(1, 'ночь!', `${D}03:00:00`); await p.at(`${D}03:05:00`); p.take = (b) => (b.kind === 'digest' ? 'again' : 'end')
  assert.deepEqual([(await p.at(`${D}08:00:00`)).map((b) => b.kind), (await p.at(`${D}08:10:00`)).map((b) => b.kind), (await p.at(`${D}08:20:00`)).map((b) => b.kind)], [['digest'], ['digest', 'urgent'], []])
  const r = await start({ digest: true }); r.come(1, 'ночь!', `${D}03:00:00`); await r.at(`${D}03:05:00`); r.take = () => 'again'; await r.at(`${D}08:00:00`); const n = r.post.state.opened
  assert.deepEqual([await tick(r, `${D}08:01:00`), r.post.state.opened], [[], n], 'the second try is at the next look, not in a minute')
  const q = await start({ digest: true }), ask = q.answer; q.come(1, 'ночь!', '2026-12-27T07:59:00'); q.answer = (i) => { go(`${D}08:00:20`); return ask(i) }
  assert.deepEqual(await q.at(`${D}07:59:50`), []); q.answer = ask; const [b, ...rest] = await tick(q, `${D}08:01:00`); assert.deepEqual([b.kind, b.urgent, rest], ['digest', [g('1')], []])
})
await test('the digest by the clock of Tokyo; the moment of an hour on the days when the clock changes', async () => {
  const p = await start({ all: [{ from: A, subject: 'x', text: 'ждём', at: '2026-12-26T09:00:00Z', talk: 1 }], zone: 'Asia/Tokyo', digest: true }); assert.deepEqual([await tick(p, '2026-12-26T22:50:00'), (await tick(p, '2026-12-26T23:00:00')).map((b) => [b.day, b.to])], [[], [['2026-12-27', sec('2026-12-26T23:00:00')]]])
  assert.deepEqual(['2027-03-27', '2027-03-28', '2027-10-31'].map((d) => timeIn(momentIn(d, '08:00', 'Europe/Madrid'), 'Europe/Madrid')), ['2027-03-27', '2027-03-28', '2027-10-31'].map((day) => ({ day, hour: '08:00' })))
})
await test('the three words have the shape of the contract, field by field; one taken out is noticed', async () => {
  const p = await start({ digest: true }), F = { file: 'a.pdf' }, of = (kind) => CONTRACT.words.find((x) => x.kind === kind).body; await p.shut({ value: '@bank.example', name: 'Мой банк' })
  p.come(1, 'ночь!', `${D}03:00:00`, F); p.come(2, 'know term:2026-12-28 — 28.12', `${D}03:01:00`, F); p.come(3, 'x', `${D}03:02:00`, { from: { address: 'a@bank.example' } })
  const [digest] = await p.at(`${D}08:00:00`); p.come(4, 'сразу!', `${D}09:00:00`, F); const [urgent] = await p.at(`${D}09:05:00`); go(`${D}09:06:00`); await p.fix({ id: g('4'), state: 'know' }); const [settled] = await p.at(`${D}09:15:00`)
  for (const [kind, live, gone] of [['digest', digest, 'waitingAll'], ['urgent', urgent, 'proven'], ['settled', settled, 'doneAt']]) {
    if (kind === 'digest') assert.deepEqual([live.counted.waitingAll.length, live.counted.rest.length, live.counted.waitingAll[0]], [live.waitingAll, live.rest, live.waiting[0].letter])
    same(live, of(kind)); const bad = structuredClone(live); delete (bad.letters?.[0] ?? bad)[gone]; assert.throws(() => same(bad, of(kind)))
  }
})
await endAll()
console.log('===TEST_MAIL_WORD_OK===')
process.exit(0)
