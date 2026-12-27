// npm run test:mail-group-word — the word «group» (step 6.5) on a made-up box and a made-up clock: when new letters of a rule are told, when «all is read», and the one word a day about the mailings.
import assert from 'node:assert/strict'
import { boxOf } from './names.mjs'
import { mock } from 'node:test'
import { CONTRACT } from '../../app/api/contract/contract.mjs'
import { tick as clockTick } from './clock.mjs'
import { changeGroups, readGroups } from './groups.mjs'
import { ALL, HQ, plainAnswer, OWN } from './office.test-server.mjs'
import { dropBox } from './store.mjs'
import { endAll, person, same, test, g } from './world.test-kit.mjs'

mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-26T18:00:00Z') })
/** The clock on the wall in Canary, which is UTC in winter. */
const go = (iso) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: Date.parse(`${iso}Z`) }) }
const sec = (iso) => Date.parse(`${iso}Z`) / 1000, D = '2026-12-27T', E = '2026-12-28T'
const MUM = 'mum@family.example', DAD = 'dad@family.example', BOSS = 'boss@work.example'
const rule = (id, who, color) => ({ id, name: `Имя ${id}`, letters: 'x', text: 'x', label: { name: `Папка ${id}`, color }, people: true, who, chat: true, at: sec('2026-12-26T18:30:00'), from: `d${id}` })
/** A box after its first pass and two rules: r1 — the family, r2 — mum and the boss. `!` in a letter — urgent. */
const start = async ({ digest = false } = {}) => {
  go('2026-12-26T18:00:00'); const p = await person({ box: { all: [{ from: { address: MUM }, subject: 'old', text: 'x', at: '2026-12-26T09:00:00Z', talk: 90 }] }, answer: (i) => plainAnswer(i, (l) => ({ urgent: l.text.includes('!') })) })
  await p.name(); await p.set({ zone: 'Europe/Lisbon', digest: { on: digest, at: '08:00' } }); await changeGroups(HQ.id, (g) => { g.own = [rule('r1', [MUM, DAD], 'orange'), rule('r2', [MUM, BOSS], 'blue')]; g.last = 2 }, p.env); await p.look(); p.said = () => p.told.splice(0)
  p.come = (address, talk, at, more = {}) => p.post.deliver({ from: { name: address.split('@')[0], address }, subject: `S${talk}`, text: '¿Puede?', at: `${at}Z`, talk, ...more })
  p.ad = (n, at, more = {}) => p.come(`news@shop${n}.example`, n, at, { headers: { 'List-Unsubscribe': 'x' }, subject: `Novedades ${n}`, ...more })
  p.at = async (iso) => { go(iso); await p.look(); return p.said() }; p.tick = async (iso) => { go(iso); await clockTick({ env: p.env, tell: p.tell }); return p.said() }
  p.read = (...talks) => { for (const m of p.post.imap.getMailbox(ALL).messages) if (talks.includes(Number(m['X-GM-THRID']))) (m.flags ??= []).push('\\Seen') }
  p.kept = async (id) => (await readGroups(HQ.id, p.env)).said?.[id]
  return p
}
const brief = (list) => list.map((b) => (b.kind === 'group' ? [b.rule.id, b.unread, ...(b.last ? [b.last.id] : [])] : b.kind))

await test('five letters to two rules in one look: two words, the counts right, the freshest card; the next look — none; one more — one word with all the unread', async () => {
  const p = await start(); assert.deepEqual([p.said(), await p.at(`${D}09:00:00`)], [[], []], 'the first pass is no news')
  p.come(MUM, 1, `${D}09:01:00`); p.come(MUM, 1, `${D}09:02:00`); p.come(DAD, 2, `${D}09:03:00`); p.come(BOSS, 3, `${D}09:04:00`); p.come(BOSS, 4, `${D}09:05:00`); p.come('x@else.example', 5, `${D}09:06:00`)
  const list = await p.at(`${D}09:10:00`); assert.deepEqual(brief(list), [['r1', 3, g('2')], ['r2', 4, g('4')]])
  assert.deepEqual(list[0], { kind: 'group', rule: { id: 'r1', name: 'Папка r1', color: 'orange' }, unread: 3, last: (await p.list({ ids: g('2') })).list[0], at: sec(`${D}09:10:00`), counted: { unread: list[0].counted.unread } })
  assert.deepEqual([list[0].counted.unread[0], new Set(list[0].counted.unread).size, list[1].counted.unread.length], [list[0].last.letter, 3, 4], 'the letters that are counted, by name')
  assert.deepEqual([await p.at(`${D}09:20:00`), await p.at(`${D}21:00:00`)], [[], []]); p.come(DAD, 2, `${D}21:01:00`); assert.deepEqual(brief(await p.at(`${D}21:10:00`)), [['r1', 4, g('2')]])
})
await test('a letter with a code: the rule puts its label and says nothing, also beside a letter that is told; an ordinary one of the same robot is told', async () => {
  const p = await start(), bot = (talk, at, text) => p.come(MUM, talk, at, { text, headers: { 'Auto-Submitted': 'auto-generated' } }); await p.at(`${D}09:00:00`)
  bot(1, `${D}09:01:00`, 'Su código es 482913'); assert.deepEqual(await p.at(`${D}09:10:00`), []); assert.ok((await p.cards()).find((c) => c.id === g('1')).rules.includes('r1'))
  bot(2, `${D}09:11:00`, '¿Puede?'); assert.deepEqual((await p.at(`${D}09:20:00`)).map((b) => [b.rule.id, b.last.id]), [['r1', g('2')], ['r2', g('2')]])
})
await test('a letter older than the rule, though it came after: none', async () => {
  const p = await start(); p.come(DAD, 2, '2026-12-26T18:20:00'); assert.deepEqual(await p.at(`${D}09:00:00`), [])
})
await test('opened at the caller — no word back, and one more letter counts from one; read in another program — only fewer: none; all: one word with 0, once', async () => {
  const p = await start(); p.come(DAD, 1, `${D}09:01:00`); p.come(DAD, 2, `${D}09:02:00`); await p.at(`${D}09:10:00`); await p.seen('r1'); assert.deepEqual(await p.at(`${D}09:20:00`), [])
  p.come(DAD, 3, `${D}09:21:00`); p.come(DAD, 4, `${D}09:22:00`); assert.deepEqual(brief(await p.at(`${D}09:30:00`)), [['r1', 2, g('4')]])
  p.read(4); assert.deepEqual(await p.at(`${D}09:40:00`), []); p.read(3); assert.deepEqual(await p.at(`${D}09:50:00`), [{ kind: 'group', rule: { id: 'r1', name: 'Папка r1', color: 'orange' }, unread: 0, readAt: sec(`${D}09:50:00`) }]); assert.deepEqual(await p.at(`${D}10:00:00`), [])
  p.come(DAD, 5, `${D}10:01:00`); await p.at(`${D}10:10:00`); p.post.deliver({ me: true, to: DAD, subject: 'Re', text: 'Да', at: `${D}10:12:07Z`, talk: 5 }); const [b, ...rest] = await p.at(`${D}10:20:00`); assert.deepEqual([b.unread, b.readAt, rest], [0, sec(`${D}10:12:07`), []], 'answered: the second of the answer')
  p.come(DAD, 6, `${D}11:01:00`); p.read(6); assert.deepEqual(await p.at(`${D}11:10:00`), [], 'read before we looked')
})
await test('one group opened reads a letter in the other too: that one hears 0', async () => {
  const p = await start(); p.come(MUM, 1, `${D}09:01:00`); assert.deepEqual(brief(await p.at(`${D}09:10:00`)), [['r1', 1, g('1')], ['r2', 1, g('1')]]); go(`${D}09:12:00`); await p.seen('r1'); const list = await p.at(`${D}09:20:00`); assert.deepEqual([brief(list), list[0].readAt], [[['r2', 0]], sec(`${D}09:12:00`)])
})
await test('three letters of the night: one word at 08:00; read before the morning — none; «all is read» waits for the morning too', async () => {
  const p = await start(); for (const h of ['02:00', '03:30', '05:00']) { p.come(DAD, Number(h[1]), `${D}${h}:00`); assert.deepEqual(await p.at(`${D}${h}:30`), []) }
  assert.deepEqual([await p.at(`${D}07:59:00`), brief(await p.at(`${D}08:00:00`)), await p.at(`${D}08:10:00`)], [[], [['r1', 3, g('5')]], []])
  assert.deepEqual(brief(await p.at(`${D}21:59:00`)), []); p.read(2, 3, 5); assert.deepEqual([await p.at(`${D}22:00:00`), brief(await p.at(`${E}08:00:00`))], [[], [['r1', 0]]])
  p.come(DAD, 7, `${E}23:00:00`); await p.at(`${E}23:05:00`); p.read(7); assert.deepEqual(await p.at('2026-12-29T08:00:00'), [])
})
await test('told as urgent: no word of the group by itself, but counted; not taken as urgent — the group tells it; the switch of the urgent off — the group too', async () => {
  let p = await start(); p.come(DAD, 1, `${D}09:01:00`, { text: 'сразу!' }); assert.deepEqual([brief(await p.at(`${D}09:10:00`)), await p.at(`${D}09:20:00`)], [['urgent'], []]); p.come(DAD, 2, `${D}09:21:00`); assert.deepEqual(brief(await p.at(`${D}09:30:00`)), [['r1', 2, g('2')]])
  p.come(DAD, 1, `${D}09:31:00`, { text: 'ещё раз!' }); assert.deepEqual([brief(await p.at(`${D}09:40:00`)), await p.at(`${D}09:50:00`)], [['urgent'], []], 'the letter before it in that talk is no news either')
  p = await start(); p.come(DAD, 1, `${D}09:01:00`, { text: 'сразу!' }); await p.at(`${D}09:10:00`); p.come(DAD, 1, `${D}09:11:00`, { text: 'и ещё!' }); assert.deepEqual([brief(await p.at(`${D}09:20:00`)), await p.at(`${D}09:30:00`)], [['urgent'], []], 'the first of the two is no news once the second is told')
  p = await start(); p.take = (b) => (b.kind === 'urgent' ? 'again' : 'end'); p.come(DAD, 1, `${D}09:01:00`, { text: 'сразу!' }); assert.deepEqual([brief(await p.at(`${D}09:10:00`)), brief(await p.at(`${D}09:20:00`)), brief(await p.at(`${D}09:30:00`))], [['urgent'], ['urgent', ['r1', 1, g('1')]], []])
  p = await start(); await p.set({ urgentNow: false }); p.come(DAD, 1, `${D}09:01:00`, { text: 'сразу!' }); assert.deepEqual(brief(await p.at(`${D}09:10:00`)), [['r1', 1, g('1')]])
  p = await start({ digest: true }); p.come(DAD, 1, `${D}03:00:00`, { text: 'ночь!' }); await p.at(`${D}03:05:00`); assert.deepEqual([brief(await p.at(`${D}08:00:00`)), await p.at(`${D}08:10:00`)], [['digest'], []], 'the digest told it as urgent')
})
await test('503: once more, then none, and a newer letter begins anew; the same for 0; 404: quiet till tomorrow; the power goes off on the way: one repeat', async () => {
  let p = await start(); p.take = () => 'again'; p.come(DAD, 1, `${D}09:01:00`); assert.deepEqual([brief(await p.at(`${D}09:10:00`)), brief(await p.at(`${D}09:20:00`)), await p.at(`${D}09:30:00`)], [[['r1', 1, g('1')]], [['r1', 1, g('1')]], []])
  p.take = () => 'end'; assert.deepEqual(await p.at(`${D}09:40:00`), []); p.come(DAD, 2, `${D}09:41:00`); assert.deepEqual(brief(await p.at(`${D}09:50:00`)), [['r1', 2, g('2')]])
  p.take = () => 'again'; p.read(1, 2); assert.deepEqual([brief(await p.at(`${D}10:00:00`)), brief(await p.at(`${D}10:10:00`)), await p.at(`${D}10:20:00`), await p.at(`${D}10:30:00`)], [[['r1', 0]], [['r1', 0]], [], []])
  p = await start(); p.take = () => 'none'; p.come(MUM, 1, `${D}09:01:00`); assert.equal((await p.at(`${D}09:10:00`)).length, 1, 'the second rule is not tried'); p.come(DAD, 2, `${D}09:11:00`); assert.deepEqual([await p.at(`${D}09:20:00`), await p.at(`${D}21:00:00`)], [[], []]); p.take = () => 'end'; assert.deepEqual(brief(await p.at(`${E}08:01:00`)), [['r1', 2, g('2')], ['r2', 1, g('1')]])
  p = await start(); p.take = () => 'none'; p.come(DAD, 1, `${D}09:01:00`); await p.at(`${D}09:10:00`); p.take = () => 'again'; assert.deepEqual([(await p.at(`${E}08:01:00`)).length, (await p.at(`${E}08:11:00`)).length, (await p.at(`${E}08:21:00`)).length], [1, 1, 0], 'a door that is not there costs no try')
  p = await start(); p.come(DAD, 1, `${D}09:01:00`); p.take = () => { throw new Error('the power went off') }; const warn = console.warn; console.warn = () => {}; await p.at(`${D}09:10:00`); console.warn = warn; p.take = () => 'end'; assert.deepEqual([brief(await p.at(`${D}09:20:00`)), await p.at(`${D}09:30:00`)], [[['r1', 1, g('1')]], []])
})
await test('the switch off: none, whatever comes; on again: what came meanwhile is no news, and is counted at the next letter; a card that stands turns read then', async () => {
  const p = await start(); await p.rules({ id: 'r1', chat: false }); p.come(DAD, 1, `${D}09:01:00`); assert.deepEqual(await p.at(`${D}09:10:00`), []); await p.rules({ id: 'r1', chat: true }); assert.deepEqual(await p.at(`${D}09:20:00`), []); p.come(DAD, 2, `${D}09:21:00`); assert.deepEqual(brief(await p.at(`${D}09:30:00`)), [['r1', 2, g('2')]])
  await p.rules({ id: 'r1', chat: false }); p.read(1, 2); assert.deepEqual(await p.at(`${D}09:40:00`), []); await p.rules({ id: 'r1', chat: true }); assert.deepEqual(brief(await p.at(`${D}09:50:00`)), [['r1', 0]])
})
await test('not sorted yet: it waits, for it may be urgent; sorted — its word', async () => {
  const p = await start(); p.come(DAD, 1, `${D}09:01:00`); await p.at(`${D}09:10:00`); const ask = p.answer; p.answer = () => ({ status: 503, body: { ok: false, reason: 'busy' } }); p.come(DAD, 1, `${D}09:11:00`); assert.deepEqual(await p.at(`${D}09:20:00`), []); p.answer = ask; assert.deepEqual(brief(await p.at(`${D}09:30:00`)), [['r1', 2, g('1')]])
})
await test('while the word is on its way: the rule deleted leaves nothing; opened there — 0 follows; another mailbox forgets what was said', async () => {
  let p = await start(); p.take = async () => { await p.rules({ id: 'r1' }, 'DELETE'); return 'end' }; p.come(DAD, 1, `${D}09:01:00`); await p.at(`${D}09:10:00`); assert.equal(await p.kept('r1'), undefined)
  p = await start(); p.take = async (b) => { if (b.unread) await p.seen('r1'); return 'end' }; p.come(DAD, 1, `${D}09:01:00`); await p.at(`${D}09:10:00`); assert.deepEqual([brief(await p.at(`${D}09:20:00`)), await p.at(`${D}09:30:00`)], [[['r1', 0]], []])
  p.take = () => 'end'; p.come(DAD, 2, `${D}10:01:00`); await p.at(`${D}10:10:00`); assert.equal((await p.kept('r1')).card, true); await p.rules({ id: 'r1' }, 'DELETE'); assert.equal(await p.kept('r1'), undefined); p.come(BOSS, 3, `${D}10:11:00`); await p.at(`${D}10:20:00`); assert.equal((await p.kept('r2')).card, true); await dropBox({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, p.env); assert.deepEqual([await p.kept('r2'), (await readGroups(HQ.id, p.env)).own.length], [undefined, 1])
})
await test('a letter moved out of the spam after the word (or a second copy of it) is not told twice', async () => {
  const p = await start(); p.come(DAD, 1, `${D}09:01:00`); await p.at(`${D}09:10:00`); p.post.deliver({ id: 'same', from: { address: DAD }, subject: 'S', text: 'x', at: `${D}09:11:00Z`, talk: 2 }); assert.equal((await p.at(`${D}09:20:00`)).length, 1); p.post.deliver({ id: 'same', from: { address: DAD }, subject: 'S', text: 'x', at: `${D}09:11:00Z`, talk: 2 }); assert.deepEqual(await p.at(`${D}09:30:00`), [])
})
await test('the mailings: off at first; on — one word a day at the hour of the digest, though the digest is off; the clock itself looks then; the names and the phrase in it', async () => {
  const p = await start(); p.ad(1, `${D}03:00:00`); assert.deepEqual(await p.at(`${D}08:00:00`), []); go(`${D}09:00:00`); await p.rules({ id: 'offers', chat: true }); p.ad(2, `${D}09:01:00`); assert.deepEqual([await p.at(`${D}09:10:00`), await p.at(`${D}21:00:00`)], [[], []], 'switched on after the hour: from the next day')
  p.ad(3, `${D}21:01:00`); assert.deepEqual(await p.at(`${E}07:55:00`), []); assert.equal((await p.state()).next, sec(`${E}08:00:00`)); assert.equal(p.mind.ads.length, 0)
  const [b, ...rest] = await p.tick(`${E}08:00:00`); assert.deepEqual([b.kind, b.rule, b.unread, b.phrase, b.last.id, b.last.who, b.last.address, b.last.line, b.at, rest], ['group', { id: 'offers', name: 'Офферы', color: 'grey' }, 3, 'Срочного нет, со скидками: 0', g('3'), 'news', 'news@shop3.example', 'Суть: Novedades 3', sec(`${E}08:00:00`), []]); assert.equal(p.mind.ads.length, 1)
  p.ad(4, `${E}09:00:00`); assert.deepEqual([await p.at(`${E}09:10:00`), await p.at(`${E}11:00:00`)], [[], []], 'never after each look'); assert.deepEqual(brief(await p.tick('2026-12-29T08:00:00')), [['offers', 4, g('4')]]); assert.deepEqual(await p.tick('2026-12-30T08:00:00'), [], 'nothing new since'); p.ad(5, '2026-12-30T08:30:00'); assert.deepEqual(await p.at('2026-12-30T09:00:00'), [], 'the day is over for it')
  p.read(1, 2, 3, 4, 5); assert.deepEqual([await p.at('2026-12-30T10:00:00'), brief(await p.tick('2026-12-31T08:00:00')), await p.tick('2027-01-01T08:00:00')], [[], [['offers', 0]], []])
})
await test('the mailings beside the digest: both at that look; not taken — once more, tomorrow anew; the rule deleted — none; an hour before the night ends is the person\'s own choice', async () => {
  const p = await start({ digest: true }); await p.rules({ id: 'offers', chat: true }); p.ad(1, `${D}03:00:00`); p.take = (b) => (b.kind === 'group' ? 'again' : 'end'); const [d, word] = await p.at(`${D}08:00:00`); assert.deepEqual([d.kind, d.offers.phrase === word.phrase, word.unread, p.mind.ads.length], ['digest', true, 1, 1])
  assert.deepEqual([brief(await p.at(`${D}08:10:00`)), await p.at(`${D}08:20:00`)], [[['offers', 1, g('1')]], []]); p.take = () => 'end'; assert.deepEqual(brief(await p.at(`${E}08:00:00`)).at(-1), ['offers', 1, g('1')])
  await p.set({ digest: { on: false, at: '06:30' } }); p.ad(2, `${E}09:00:00`); await p.at(`${E}09:10:00`); assert.deepEqual(brief(await p.tick('2026-12-29T06:30:00')), [['offers', 2, g('2')]]); p.ad(3, '2026-12-29T09:00:00'); await p.at('2026-12-29T09:10:00'); await p.rules({ id: 'offers' }, 'DELETE'); assert.deepEqual([await p.at('2026-12-30T06:30:00'), await p.kept('offers')], [[], undefined])
})
await test('an own rule about a shop: its card has the name of the sender, though a mailing keeps none', async () => {
  const p = await start(); await changeGroups(HQ.id, (g) => { g.own[0].who = ['news@shop1.example'] }, p.env); p.ad(1, `${D}09:01:00`); const [b] = await p.at(`${D}09:10:00`); assert.deepEqual([b.rule.id, b.unread, b.last.who, b.last.line], ['r1', 1, 'news', 'Novedades 1'])
})
await test('the three shapes of the word are those of the contract, field by field; one taken out is noticed', async () => {
  const p = await start(), { body, bodies } = CONTRACT.words.find((w) => w.kind === 'group'), F = { file: 'a.pdf' }; await p.rules({ id: 'offers', chat: true }); p.come(DAD, 1, `${D}09:01:00`, F); const [own] = await p.at(`${D}09:10:00`); p.read(1); const [read] = await p.at(`${D}09:20:00`)
  p.ad(2, `${D}21:01:00`, F); await p.at(`${D}21:10:00`); const [offers] = await p.tick(`${E}08:00:00`); assert.equal(offers.rule.id, 'offers')
  for (const [live, example, gone] of [[own, body, 'last'], [read, bodies.read, 'readAt'], [offers, bodies.offers, 'phrase']]) { same(live, example); const bad = structuredClone(live); delete bad[gone]; assert.throws(() => same(bad, example)) }
})
await endAll()
console.log('===TEST_MAIL_GROUP_WORD_OK===')
process.exit(0)
