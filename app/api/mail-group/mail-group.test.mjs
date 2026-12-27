// npm run test:mail-group — the unread of a rule and its group (step 6.4), on a made-up Gmail: what is counted, what is not, and that in the mailbox nothing becomes read.
import assert from 'node:assert/strict'
import { changeGroups } from '../../../lib/mail/groups.mjs'
import { ALL, HQ, OWN, plainAnswer, SPAM } from '../../../lib/mail/office.test-server.mjs'
import { boxOf } from '../../../lib/mail/names.mjs'
import { patch, putJob } from '../../../lib/mail/store.mjs'
import { changeThreads, merge, readThreads } from '../../../lib/mail/threads.mjs'
import { unreadOf } from '../../../lib/mail/unread.mjs'
import { endAll, person, test, g } from '../../../lib/mail/world.test-kit.mjs'

// the first pass ended at END, the rules were kept at END + 100; a letter comes at END + its minute * 60
const END = Math.floor(Date.now() / 1000) - 50_000, date = (min) => new Date((END + min * 60) * 1000)
const from = (address, talk, min, more = {}) => ({ from: { name: address.split('@')[0], address }, subject: `Тема ${talk}`, text: '¿Puede?', at: date(min), talk, ...more }), mine = (to, talk, min, more = {}) => ({ me: true, to, subject: 'Re', text: 'Sí', at: date(min), talk, ...more })
const rule = (id, who, at = END + 100) => ({ id, name: id, letters: 'x', text: 'x', label: { name: id, color: 'blue' }, people: true, who, chat: true, at, from: `d${id}` })
const MUM = 'mum@family.example', DAD = 'dad@family.example', BOSS = 'boss@work.example'
/** A box after its first pass, with two rules: r1 — the family, r2 — mum and the boss. */
const start = async (all = [from(MUM, 1, -60)], box = {}) => {
  const p = await person({ box: { all, ...box }, answer: (i) => plainAnswer(i) }); await p.name(); await changeGroups(HQ.id, (g) => { g.own = [rule('r1', [MUM, DAD]), rule('r2', [MUM, BOSS])]; g.last = 2 }, p.env)
  await p.look(); await patch(HQ.id, 'state', { first: { ...(await p.state()).first, ended: END } }, p.env); return p
}
const unread = async (p) => Object.fromEntries((await p.rules('GET')).body.list.filter((r) => r.id !== 'offers').map((r) => [r.id, r.unread])), all = (p, path = ALL) => p.post.imap.getMailbox(path).messages
const list = async (p, id = 'r1') => (await p.group(id)).body.list.map((c) => [c.id, c.unread]), code = (r) => [r.status, r.body.error]
const come = async (p, ...letters) => { for (const l of letters) p.post.deliver(l); await p.look() }

await test('five letters to two rules: counted by letters, the unread first; opened — none, in the other rule too; one more — one; in Gmail nothing is read', async () => {
  const p = await start([from(MUM, 1, -60), from(DAD, 9, -50)]); assert.deepEqual(await unread(p), { asked: 0, r1: 0, r2: 0 }, 'the first pass')
  await come(p, from(MUM, 1, 10), from(MUM, 1, 11), from(DAD, 2, 12), from(BOSS, 3, 13), from('x@else.example', 4, 14)); assert.deepEqual(await unread(p), { asked: 0, r1: 3, r2: 3 })
  const { body } = await p.group('r1'); assert.deepEqual([body.ok, body.unread, body.rule.id, body.rule.unread, body.next], [true, 3, 'r1', 3, null]); assert.deepEqual(await list(p), [[g('2'), true], [g('1'), true], [g('9'), false]])
  const flags = JSON.stringify(all(p).map((m) => m.flags ?? [])), t = Date.now() / 1000, seen = (await p.seen('r1')).body; assert.deepEqual([seen.ok, seen.unread], [true, 0]); assert.ok(Math.abs(seen.readAt - t) < 5)
  assert.deepEqual(await unread(p), { asked: 0, r1: 0, r2: 1 }, 'a letter is read once, not in each rule'); assert.deepEqual((await list(p)).map((x) => x[1]), [false, false, false])
  await changeThreads(HQ.id, (x) => { for (const c of Object.values(x.cards)) for (const m of c.mails) if (m.seen) m.seen -= 100 }, p.env); assert.equal((await p.seen('r1')).body.readAt, seen.readAt - 100, 'said again: the same second')
  await come(p, from(DAD, 2, 20)); assert.deepEqual(await unread(p), { asked: 0, r1: 1, r2: 1 }); assert.deepEqual((await list(p))[0], [g('2'), true])
  assert.equal(JSON.stringify(all(p).slice(0, 7).map((m) => m.flags ?? [])), flags); assert.ok(!/\\Seen/i.test(p.post.state.lines.join('')))
})
await test('read in the mail program or thrown away there: counted no more; the box is asked only about the unread, read-only; no answer — nothing is marked', async () => {
  const p = await start(); await come(p, from(MUM, 1, 10), from(DAD, 2, 11), from(DAD, 3, 12)); assert.equal((await unread(p)).r1, 3)
  all(p).find((m) => m.uid === 2).flags.push('\\Seen'); p.post.state.lines.length = 0; await p.look(); assert.deepEqual(await unread(p), { asked: 0, r1: 2, r2: 0 })
  const wire = () => p.post.state.lines.join(''); assert.equal(wire().match(/UNSEEN/gi).length, 1); assert.ok(!/SELECT /i.test(wire().replace(/UNSELECT/gi, '')), 'only EXAMINE')
  const box = p.post.imap.getMailbox(ALL); box.messages.splice(box.messages.findIndex((m) => m.uid === 3), 1); await p.look(); assert.equal((await unread(p)).r1, 1)
  await p.seen('r1'); p.post.state.lines.length = 0; await p.look(); assert.ok(!/UNSEEN/i.test(wire()), 'nothing unread: nothing asked')
  const { seeRead } = await import('../../../lib/mail/unread.mjs'); await come(p, from(DAD, 4, 20)); let asked = 0
  await seeRead(HQ.id, { mailbox: { exists: 5 }, getMailboxLock: async () => ({ release() {} }), search: async () => { asked++; return false } }, new Map([['r1', END]]), p.env); assert.deepEqual([asked, (await unread(p)).r1], [1, 1])
})
await test('before the rule, and before the end of the first pass — never; the box named again takes nothing from the first rule', async () => {
  const p = await start([mine('a@one.example', 5, -90, { id: 'q' }), from('a@one.example', 5, -80, { refs: ['q'] }), from(MUM, 1, -60)]); await come(p, from(MUM, 1, 1), from(MUM, 1, 3), from('a@one.example', 5, 1, { refs: ['q'] }))
  assert.deepEqual(await unread(p), { asked: 1, r1: 1, r2: 1 }, 'the letter of minute 1 is older than the own rules, not than the first')
  await p.name(); await p.look(); assert.equal((await unread(p)).asked, 1); await patch(HQ.id, 'state', { first: { ...(await p.state()).first, ended: null } }, p.env); assert.deepEqual(await unread(p), { asked: 0, r1: 0, r2: 0 })
  await patch(HQ.id, 'state', { first: { ...(await p.state()).first, ended: END } }, p.env);
})
await test('answered — read, though Gmail keeps it unread; a robot of ours is no answer; our own letter and the spam are never counted', async () => {
  const p = await start(); await come(p, from(MUM, 1, 10), from(DAD, 2, 11), from(DAD, 3, 12)); assert.equal((await unread(p)).r1, 3)
  await come(p, mine(MUM, 1, 15), mine(DAD, 2, 16, { headers: { 'Auto-Submitted': 'auto-replied' } })); assert.deepEqual(await unread(p), { asked: 0, r1: 2, r2: 0 }); assert.deepEqual(await list(p), [[g('2'), true], [g('3'), true], [g('1'), false]], 'an older unread one stands above a fresher read one')
  await come(p, from(MUM, 1, 20)); assert.equal((await unread(p)).r1, 3, 'what came after our answer counts')
  await putJob({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, { job: 'm-1', address: DAD, mid: 'x', state: 'sent', at: END + 13 * 60, thread: '3' }, p.env); assert.equal((await unread(p)).r1, 2, 'sent by us, not yet seen in the box')
  p.post.deliver(from(DAD, 7, 30), SPAM); await come(p, mine(OWN, 8, 31)); assert.equal((await unread(p)).r1, 2)
})
await test('the same letter in another place keeps both seconds; one read before stays read', () => {
  const t = { closed: {}, closedAll: 0, closedAt: {}, closedOf: {}, cards: {} }, head = (f, u, more = {}) => ({ draft: false, from: MUM, to: [OWN], folders: [f], talk: g('1'), refs: [], mail: { f, u, m: 'a', n: 'a', at: END + 60, k: 'letter', ...more } })
  merge(t, [head(SPAM, 1, { spam: true })], []); const m = () => t.cards[g('1')].mails[0], got = m().got; assert.ok(got > 0); assert.equal(unreadOf(t.cards[g('1')], END).length, 0)
  m().got = got - 5; merge(t, [head(ALL, 7)], []); assert.deepEqual([t.cards[g('1')].mails.length, m().f, m().u, m().got, m().spam], [1, ALL, 7, got - 5, undefined]); assert.equal(unreadOf(t.cards[g('1')], END).length, 1)
  m().seen = got; merge(t, [head(ALL, 9)], []); assert.deepEqual([m().u, m().seen], [9, got]); assert.equal(unreadOf(t.cards[g('1')], END).length, 0)
  merge(t, [{ ...head(ALL, 3, { m: 'b', n: 'b', me: true }) }], []); assert.equal(t.cards[g('1')].mails[1].got, undefined)
})
await test('two pages: opened between them, every row comes once and keeps its place and mark; opened before — both pages are read', async () => {
  const p = await start(); await come(p, ...Array.from({ length: 34 }, (_, i) => from(DAD, 100 + i, 10 + i)))
  const one = (await p.group('r1')).body; assert.deepEqual([one.list.length, one.unread, one.list[0].id], [30, 34, g('133')]); await p.seen('r1')
  const two = (await p.group('r1', { cursor: one.next })).body; assert.deepEqual([two.unread, two.next, two.list.map((c) => [c.id, c.unread])], [0, null, [[g('103'), true], [g('102'), true], [g('101'), true], [g('100'), true], [g('1'), false]]]); assert.equal(new Set([...one.list, ...two.list].map((c) => c.id)).size, 35)
  const a = (await p.group('r1')).body, b = (await p.group('r1', { cursor: a.next })).body; assert.deepEqual([a.list.length, b.list.length, [...a.list, ...b.list].some((c) => c.unread)], [30, 5, false]); assert.equal(new Set([...a.list, ...b.list].map((c) => c.id)).size, 35)
})
await test('a mailing of a sender of the rule stands there with its name from the box and is counted; the box is off: the list stands without it', async () => {
  const p = await start(); await come(p, from(MUM, 6, 10, { headers: { 'List-Unsubscribe': 'x' }, subject: 'Rebajas' })); const row = async () => (await p.group('r1')).body.list.find((c) => c.id === g('6'))
  assert.deepEqual([(await row()).address, (await row()).line, (await row()).unread, (await unread(p)).r1], [MUM, 'Rebajas', true, 1]); assert.equal((await readThreads(HQ.id, p.env)).cards[g('6')].who, null, 'its card names nobody')
  await p.set({ on: false }); assert.deepEqual([(await row()).who, (await row()).unread], [null, true])
})
await test('a rule that is not there, a wrong word and another caller are refused; nothing to read yet — no second of it', async () => {
  const p = await start(); for (const r of [await p.group('r9'), await p.group('__proto__'), await p.group(undefined), await p.group(['r1']), await p.group('r1', { cursor: '1.2.3.x' }), await p.group('r1', { cursor: '../x' }), await p.seen('r9'), await p.seen('r1', { seen: 'true' }), await p.seen('r1', { seen: false })]) assert.deepEqual(code(r), [422, 'bad_input'])
  const other = { kind: 'element', id: 'other' }; assert.deepEqual([code(await p.group('asked', {}, other)), code(await p.seen('asked', {}, other))], [[404, 'no_box'], [404, 'no_box']])
  assert.deepEqual((await p.seen('asked')).body, { ok: true, unread: 0, readAt: null }); assert.deepEqual((await p.group('asked')).body.list, [])
})
await endAll()
console.log('===TEST_MAIL_GROUP_OK===')
process.exit(0)
