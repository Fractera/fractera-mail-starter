// npm run test:mail-day — one day of the mail (step 3.1), on a made-up box.
import assert from 'node:assert/strict'
import example from '../../../lib/mail/examples.json' with { type: 'json' }
import { numberIn } from '../../../lib/mail/names.mjs'
import { putBox, putHeads, putMark, putTalks, setHold, setLetters, setTalks } from '../../../lib/mail/store.mjs'
import { HQ, lettersOf, plainAnswer } from '../../../lib/mail/office.test-server.mjs'
import { dayStartIn } from '../../../lib/mail/day.mjs'
import { endAll, person, test, g } from '../../../lib/mail/world.test-kit.mjs'
import { handle } from './mail-day.mjs'

const sec = (iso) => Date.parse(iso) / 1000, NOW = sec('2026-12-26T18:00:00Z')
const A = { name: 'Colegio Sur', address: 'secretaria@colegiosur.example' }, B = { name: 'Фонд Norte', address: 'eva@fondonorte.example' }, C = { name: 'Илья', address: 'ilya@friend.example' }, BANK = { address: 'avisos@banco.example' }, AD = { 'List-Unsubscribe': '<mailto:x@y.example>' }
const all = [
  { id: 'old', from: A, subject: 'Reunión', text: '¿Vendrá?', at: '2026-12-20T10:00:00Z', talk: 1 },
  { id: 'b', from: B, subject: 'Звонок', text: 'Созвонимся во вторник?', at: '2026-12-26T09:00:00Z', talk: 2 },
  { id: 'c', from: C, subject: 'Заметки', text: 'know: вот заметки', at: '2026-12-26T10:00:00Z', talk: 3 },
  ...[4, 5, 6].map((n) => ({ from: { address: `n${n}@shop.example` }, headers: AD, subject: 'Новинки', text: 'Каталог', at: '2026-12-26T08:00:00Z', talk: n })),
  { from: { address: 'no-reply@post.example' }, subject: 'Ваш заказ отправлен', text: 'know: Заказ отправлен', at: '2026-12-26T08:30:00Z', talk: 7 },
  { from: BANK, subject: 'Extracto', text: 'x', at: '2026-12-26T07:00:00Z', talk: 8 },
]
const answer = (input) => plainAnswer(input, (l) => (l.text.startsWith('know') ? { state: 'know', request: false } : {}))
const ids = (list) => list.map((c) => c.id)
const adds = (d) => d.rest.length + d.sorting + d.quiet.mailings + d.quiet.notices + d.quiet.closed
const start = async () => { const p = await person({ box: { all: structuredClone(all) }, answer }); p.now = NOW; await p.name(); await p.shut({ value: '@banco.example', name: 'Мой банк' }); await p.look(); return p }

await test('a day: who waits (older ones too), the rest, and counts that add up', async () => {
  const p = await start(), d = await p.day()
  assert.deepEqual([d.day, d.since, d.letters, d.total, ids(d.waiting), ids(d.rest), d.done, d.quiet, d.sorting], ['2026-12-26', '2026-12-15', 7, 8, [g('2'), g('1')], [g('3'), g('7')], [], { mailings: 3, notices: 0, closed: 1 }, 0])
  // g2 came today and waits; g1 is of the 20th and adds nothing to the day
  assert.equal(adds(d) + 1, d.letters)
  const past = await p.day({ day: '2026-12-20' }); assert.deepEqual([ids(past.waiting), past.letters], [[g('1')], 1])
  assert.deepEqual(ids((await p.day({ day: '2026-12-21' })).waiting), [])
})
await test('the day of the examples, field by field: a card has `kind` and `record`, a closed letter says who and when, the person\'s own is the newest of its talk, a robot\'s letter is no count', async () => {
  const p = await person(), byName = (name) => example.examples.find((e) => e.name === name), want = byName('the day with closed letters'), K = example.names.box, OF = { caller: HQ.id, box: K }, n = (x) => numberIn(K, x), day = want.answerHas
  const cards = [...day.waiting, ...day.done, ...day.rest], records = [byName('look back by thread and address').answer.letters[0], byName('here: an answer and the person’s own letter, read by the router').body.letters[0], ...cards.map((c) => c.record)], ads = Array.from({ length: 12 }, (_, i) => ({ id: `${K}-9${i}`, at: 1798470000 + i }))
  await putBox(OF, { address: 'anna.example@gmail.com', account: { name: 'Анна', google: true, lang: 'ru', on: true, ...await p.home(), since: '2026-12-14' } }, p.env); await setHold(OF, false, p.env)
  await putHeads(OF, [...records.map((r, i) => ({ letter: n(r.id), thread: n(r.thread), mid: `m${i}`, folder: 'All', uid: i + 1, head: 'letter', mine: r.mine, spam: false, re: false, at: r.at, got_at: r.at, address: r.from.address, sent_to: r.to, proven: r.from.proven })), ...ads.map((a, i) => ({ letter: n(a.id), thread: n(a.id), mid: `a${i}`, folder: 'All', uid: 100 + i, head: 'mailing', mine: false, spam: false, re: false, at: a.at, got_at: a.at, address: null, sent_to: [] }))], p.env)
  const COLS = ['kind', 'language', 'who', 'firm', 'about', 'gist', 'topic', 'state', 'request', 'steps', 'term', 'amount', 'place', 'numbers', 'files', 'urgent', 'sure', 'sorted_at', 'told_at']
  await setLetters(OF, COLS, [...records.map((r) => ({ ...r, letter: n(r.id), steps: r.case, sorted_at: 5, told_at: 6, state: r.kind === 'access' ? cards.find((c) => c.record === r).state : r.state })), ...ads.map((a) => ({ letter: n(a.id), kind: 'junk', numbers: [], files: [], sorted_at: 5, told_at: 6 }))], {}, p.env)
  await putTalks(OF, [...cards, ...ads].map((c) => ({ thread: n(c.id), at: c.at, refs: null, touched: 1 })), p.env)
  await setTalks(OF, ['last', 'who', 'address', 'topic', 'state', 'by', 'sure', 'request', 'urgent'], [...cards.map((c) => ({ ...c, thread: n(c.id), last: n(c.letter) })), ...ads.map((a) => ({ thread: n(a.id), last: n(a.id), topic: 'mailings', state: 'noise', by: 'model', sure: true, request: false, urgent: false }))], p.env)
  await putMark(OF, { folder: 'All', v: '1', last: 200, shut: { closedAll: 1, closedAt: { [Math.floor(1798460000 / 900)]: 1 } } }, p.env)
  p.now = 1798488000; const got = await p.day(want.query); for (const [k, v] of Object.entries(day)) assert.deepEqual(got[k], v, k)
  const { first } = await p.state(); assert.deepEqual([first.access, first.notices], [0, 0], 'nobody has counted yet')
})
await test('an answer from another program and a mark move a card to «done», with the very second; a second own letter in a row is no new deed', async () => {
  const p = await start()
  p.post.deliver({ me: true, to: B.address, refs: ['b'], subject: 'Re: Звонок', text: 'Да', at: '2026-12-26T14:12:05Z', talk: 2 })
  p.post.deliver({ me: true, to: B.address, refs: ['b'], subject: 'Re: Звонок', text: 'И ещё', at: '2026-12-26T15:00:00Z', talk: 2 })
  await p.look(); const before = Math.floor(Date.now() / 1000)
  await p.fix({ id: g('1'), state: 'know' })
  p.now = Math.floor(Date.now() / 1000)
  const [today] = [(await p.day({ day: '2026-12-26' })).done.find((c) => c.id === g('2'))]
  assert.deepEqual([today.did, today.doneAt, today.state], ['answered', sec('2026-12-26T14:12:05Z'), 'wait_them'])
  const mark = (await p.day()).done.find((c) => c.id === g('1')); assert.equal(mark.did, 'marked'); assert.ok(mark.doneAt >= before && mark.doneAt <= p.now)
  assert.equal((await p.day({ day: '2026-12-26' })).letters, 7, 'an own letter did not come')
  // the talk goes on the next day: it waits again there, and on the day of the answer it stays dealt with
  p.post.deliver({ from: B, subject: 'Re: Звонок', text: 'А во сколько?', at: '2026-12-27T09:00:00Z', talk: 2 }); await p.look(); p.now = sec('2026-12-27T12:00:00Z')
  assert.ok(ids((await p.day()).waiting).includes(g('2'))); assert.ok(ids((await p.day({ day: '2026-12-26' })).done).includes(g('2'))); assert.ok(!ids((await p.day({ day: '2026-12-26' })).waiting).includes(g('2')))
})
await test('letters that are not sorted yet are counted and stand in no list; a talk that waited already goes on waiting', async () => {
  const p = await start()
  p.answer = () => ({ status: 503, body: { ok: false, reason: 'busy' } })
  p.post.deliver({ from: { name: 'Новый', address: 'new@any.example' }, subject: 'Привет', text: 'Поговорим?', at: '2026-12-26T16:00:00Z', talk: 20 })
  p.post.deliver({ from: B, subject: 'Re: Звонок', text: 'Ну как?', at: '2026-12-26T16:10:00Z', talk: 2 })
  await p.look(); const d = await p.day()
  assert.deepEqual([d.sorting, d.letters, ids(d.waiting), ids(d.rest)], [1, 9, [g('2'), g('1')], [g('3'), g('7')]])
})
await test('letters that are not read yet, by the very words of the example: seventy came between two looks, ten are left; all read — null', async () => {
  const want = example.examples.find((e) => e.name === 'the day, some letters are not read yet').answerHas, p = await start(); assert.equal((await p.day()).left, null)
  for (let i = 0; i < 70; i++) p.post.deliver({ from: C, subject: `n${i}`, text: `know ${i}`, at: new Date(Date.UTC(2026, 11, 26, 11, i)), talk: 200 + i })
  await p.look(); assert.deepEqual((await p.day({ day: want.day })).left, want.left); await p.look(); assert.equal((await p.day({ day: want.day })).left, null)
})
await test('midnight is the person\'s own: one letter, two days in two zones; a day of 23 hours; a zone or a day that is none is refused', async () => {
  const p = await person({ box: { all: [{ from: A, subject: 'x', text: '¿?', at: '2026-12-25T23:30:00Z', talk: 1 }, { from: BANK, subject: 'x', text: 'y', at: '2026-12-25T23:30:00Z', talk: 2 }] } }); await p.name(); await p.shut({ value: BANK.address }); await p.look(); p.now = NOW
  const of = async (zone, day) => { const d = await p.day({ zone, day }); return [d.letters, d.quiet.closed] }
  assert.deepEqual([await of('Europe/Lisbon', '2026-12-25'), await of('Europe/Lisbon', '2026-12-26'), await of('Asia/Tokyo', '2026-12-25'), await of('Asia/Tokyo', '2026-12-26'), await of('Asia/Kathmandu', '2026-12-26')], [[2, 1], [0, 0], [0, 0], [2, 1], [2, 1]])
  assert.equal(dayStartIn('2026-03-30', 'Europe/Lisbon') - dayStartIn('2026-03-29', 'Europe/Lisbon'), 23 * 3600)
  for (const bad of [{ zone: 'Mars/One' }, { day: '2026-02-31' }, { day: 'вчера' }]) assert.equal((await p.day(bad)).error, 'bad_input')
  assert.equal((await handle({}, { kind: 'element', id: 'other' }, { env: p.env })).body.error, 'no_box')
})
await test('more than fifty rows: fifty come, «more» says how many are left', async () => {
  const p = await person({ box: { all: Array.from({ length: 63 }, (_, i) => ({ from: { address: `a${i}@x.example` }, subject: `s${i}`, text: 'как дела?', at: `2026-12-26T09:${String(i % 60).padStart(2, '0')}:00Z`, talk: 100 + i })) } }); await p.name(); await p.looks(); p.now = NOW
  const d = await p.day(); assert.deepEqual([d.waiting.length, d.more.waiting, d.letters], [50, 13, 63])
})
await test('an earlier day of the box: everything is read anew, and a closed letter is still counted once', async () => {
  const p = await start(), before = (await p.day()).quiet.closed; await p.name({ since: '2026-12-10' }); await p.look(); assert.deepEqual([before, (await p.day()).quiet.closed], [1, 1])
})
await endAll()
console.log('===TEST_MAIL_DAY_OK===')
process.exit(0)
