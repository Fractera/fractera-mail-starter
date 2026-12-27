// npm run test:mail-names — the name of a letter and of a talk (step 10.2), against the core's examples (`examples.json`, the same file both sides read) and through a made-up Gmail and a made-up box of another server.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ALL, HQ, OWN, SPAM } from './office.test-server.mjs'
import { boxIn, boxOf, isGmail, isName, letterNumber, nameOf, numberIn } from './names.mjs'
import { headOf, merge } from './threads.mjs'
import { endAll, g, person, test } from './world.test-kit.mjs'

const { names } = JSON.parse(readFileSync(join(import.meta.dirname, 'examples.json'), 'utf8')), A = { name: 'Pedro', address: 'pedro@taller.example' }, at = (h) => `2026-12-20T${h}:00Z`
await test('the names of the core: every good one is a name, no bad one is, and the talk `r…` of another server is no talk of Gmail', () => {
  const form = new RegExp(names.form); for (const x of names.good) { assert.ok(isName(x) && form.test(x), x); assert.equal(nameOf(boxIn(x), numberIn(boxIn(x), x)), x) }
  for (const x of [...names.bad, '', null, undefined, 7, {}, 'constructor']) { assert.equal(isName(x), false, String(x)); assert.equal(isGmail(x), false) }
  assert.deepEqual(names.good.map(isGmail), [true, false, false, true]); assert.equal(numberIn('p3x9zd', names.good[0]), null, 'a letter of another mailbox is not looked for in this one')
})
await test('the short name of a box: the same however Gmail is typed, another for another address and for another caller; the address is not in it', () => {
  const one = boxOf('hq', 'Anna.Example+shop@googlemail.com '); assert.match(one, /^[a-z0-9]{6}$/); assert.deepEqual([boxOf('hq', 'annaexample@gmail.com'), boxOf('hq', 'anna.example@gmail.com')], [one, one])
  assert.equal(new Set([one, boxOf('hq2', 'annaexample@gmail.com'), boxOf('hq', 'a.b@taller.example'), boxOf('hq', 'ab@taller.example'), boxOf('hq', 'ab+x@taller.example')]).size, 5)
  assert.equal(new Set(Array.from({ length: 5000 }, (_, i) => boxOf('hq', `p${i}@x.example`))).size, 5000)
})
await test('Gmail: the number is its own and whole; the talk and its first letter may bear one name; every card says its last letter', async () => {
  const p = await person({ box: { all: [{ id: 'one', from: A, subject: 'Cómoda', text: '¿Cuándo?', at: at('09:00') }] } }); await p.name(); await p.look()
  const [c] = await p.cards(), [x] = c.mails; assert.match(x.n, /^1850\d{15}$/); assert.equal(c.id, nameOf(boxOf(HQ.id, OWN), x.n)); assert.deepEqual([(await p.list()).list[0].id, (await p.list()).list[0].letter], [c.id, c.id])
  p.post.deliver({ id: 'two', from: A, subject: 'Re: Cómoda', text: '¿Jueves?', at: at('10:00'), talk: numberIn(boxIn(c.id), c.id) }); await p.look()
  const row = (await p.list()).list[0], letter = (await p.cards())[0].mails.at(-1); assert.deepEqual([(await p.cards()).length, row.id, row.letter], [1, c.id, nameOf(boxIn(c.id), letter.n)]); assert.notEqual(row.letter, row.id)
  const { body } = await p.open(numberIn(boxIn(c.id), c.id)); assert.deepEqual([body.letters.map((l) => l.id), body.card.letter], [[row.letter, c.id], row.letter])
})
await test('taken out of the spam it is still one letter; a stranger who writes the number of another\'s letter into theirs does not cover it', async () => {
  const one = { id: 'x', from: A, subject: 'Presupuesto', text: '180 €', at: at('09:00') }, p = await person({ box: { spam: [one] } }); await p.name(); await p.look(); const was = (await p.cards())[0].mails[0]
  p.post.deliver(one); await p.look(); const [now] = (await p.cards())[0].mails; assert.deepEqual([(await p.cards()).length, (await p.cards())[0].mails.length, now.n, was.f, now.f, now.spam], [1, 1, was.n, SPAM, ALL, undefined])
  const other = await person({ box: { gmail: false, inbox: [{ id: 'q', from: A, subject: 'a', text: 'x', at: at('09:00') }] } }); await other.name(); await other.look()
  other.post.deliver({ id: 'q', from: { address: 'thief@bad.example' }, subject: 'a', text: 'y', at: at('10:00') }); await other.look(); const mails = (await other.cards()).flatMap((c) => c.mails); assert.deepEqual([mails.length, new Set(mails.map((x) => x.n)).size, new Set(mails.map((x) => x.m)).size], [2, 2, 1])
  assert.ok((await other.cards()).every((c) => /^[a-z0-9]{6}-r[0-9a-f]{16}$/.test(c.id) && c.mails.every((x) => isName(nameOf(boxIn(c.id), x.n)))))
})
await test('the old names open nothing at any door, nor does a letter of another mailbox', async () => {
  const p = await person({ box: { all: [{ id: 'one', from: A, subject: 's', text: '¿?', at: at('09:00'), talk: 1 }] } }); await p.name(); await p.look(); const { handle } = await import('../../app/api/mail-letter/mail-letter.mjs'), open = (id) => handle({ id }, HQ, { env: p.env }).then((r) => r.status)
  assert.deepEqual([await open(await p.last(1)), await open('g1'), await open('1'), await open(nameOf('zzzzzz', '1')), await open(g(404))], [200, 422, 422, 404, 404])
  assert.deepEqual([(await p.list({ ids: 'g1' })).list, (await p.draft('g1', 'да')).status, (await p.ask('Что пишет?', { threads: ['g1'] })).body.letters ?? []], [[], 422, []])
})
await test('two mailboxes, one number of Gmail: two letters. Negative: names without the box — one lies upon the other', () => {
  const box = (id) => ({ id, address: OWN, google: true }), msg = { uid: 1, emailId: '1850001000000000001', threadId: '1850001000000000001', internalDate: new Date(at('09:00')), headers: `From: <${A.address}>\r\nMessage-ID: <a@x>\r\n` }, both = (one, two) => { const t = { closed: {}, closedAll: 0, known: {}, cards: {} }; merge(t, [headOf(msg, { path: ALL }, box(one)), headOf(msg, { path: ALL }, box(two))], []); return Object.keys(t.cards) }
  assert.deepEqual(both('k7m2qa', 'p3x9zd'), names.letterAndItsThreadMayBearOneNumber.slice(0, 1).concat('p3x9zd-1850001000000000001')); assert.equal(both('', '').length, 1)
  assert.equal(letterNumber({ google: true, emailId: msg.emailId, id: '<a@x>', from: A.address, date: 'd' }), msg.emailId); assert.match(letterNumber({ google: false, emailId: 'M1', id: '<a@x>', from: A.address, date: 'd' }), /^[0-9a-f]{16}$/)
})
await endAll()
console.log('===TEST_MAIL_NAMES_OK===')
process.exit(0)
