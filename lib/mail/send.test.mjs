// npm run test:mail-send — a reply goes out (step 5.4): a made-up Gmail and a real SMTP server, both on this machine. What must never happen: a letter twice, a letter elsewhere, a word that was not allowed.
import assert from 'node:assert/strict'
import { changeThreads } from './threads.mjs'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createJobs } from '../jobs/jobs.mjs'
import { homeOf, smtpOf } from './hosts.mjs'
import { headersOf } from './letter.mjs'
import { ALL, HQ, OWN, plainAnswer } from './office.test-server.mjs'
import { replyTool } from './send.mjs'
import { nothingWent } from './smtp.mjs'
import { patch, readBox } from './store.mjs'
import { deedsOf } from './threads.mjs'
import { endAll, person, test, g } from './world.test-kit.mjs'

const F = { name: 'Фонд Norte', address: 'eva@fondonorte.example' }, BANK = { address: 'aviso@banco.example' }, TEXT = 'Buenas tardes,\n\nel martes me viene bien  a partir de las 16:00.\n\nUn saludo, Anna — «хорошо» 🙂'
const at = (h) => `2026-12-20T${h}:00Z`, base = [{ id: 'q0', from: F, subject: 'Su proyecto', text: 'Hola', at: at('09:00'), talk: 1 }, { id: 'q1', from: F, refs: ['q0'], subject: 'Re: Su proyecto', text: '¿El martes?', at: at('10:00'), talk: 1 }]
const LETTER = { thread: g('1'), to: [{ address: F.address }], subject: 'Re: Su proyecto', text: TEXT }, lines = [], warn = console.warn; console.warn = (...a) => lines.push(a.join(' '))
const start = async ({ all = base, knows = false, gmail = true, ...box } = {}) => {
  const p = await person({ box: { smtp: true, gmail, ...(gmail ? { all: structuredClone(all) } : { inbox: structuredClone(all) }), ...box }, answer: (i) => plainAnswer(i, () => ({ urgent: true })) })
  await p.name({ name: 'Анна' }); await p.shut({ value: '@banco.example', name: 'Мой банк' }); await p.look(); if (knows) await patch(HQ.id, 'box', { keepsId: true }, p.env)
  const dir = join(p.dir, 'jobs'); p.cut = () => {}
  p.open = () => { p.jobs = createJobs({ dir, log: (x) => lines.push(x), tools: { 'mail-reply': replyTool({ env: p.env, again: [20, 20], cut: (w) => p.cut(w) }) } }) }; p.open()
  p.send = (key = 'm-1', input = {}, who = HQ.id) => p.jobs.take(who, { tool: 'mail-reply', key, lang: 'ru', input: { ...LETTER, ...input } })
  p.over = async (key = 'm-1') => { for (let i = 0; i < 400; i++) { const { body } = p.jobs.look(HQ.id, key); if (['done', 'failed', 'cancelled'].includes(body.state)) return body; await new Promise((r) => setTimeout(r, 20)) } throw new Error('it never came') }
  p.file = (key = 'm-1') => join(dir, HQ.id, `${key}.json`)
  /** The power goes off at this place, and another server begins what was left. */
  p.fall = async (where, key = 'm-1') => {
    let dead = false; p.cut = async (w) => { if (w === where && !dead) { dead = true; await new Promise(() => {}) } }; const sent = p.send(key)
    for (let i = 0; !dead && i < 300; i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(dead); void sent; p.cut = () => {}
    writeFileSync(p.file(key), JSON.stringify({ ...JSON.parse(readFileSync(p.file(key), 'utf8')), owner: 999_999_999 })); p.open(); p.jobs.pump(); return p.over(key)
  }
  p.card = async (id = g('1')) => (await p.cards()).find((c) => c.id === id)
  return p
}
/** The words of a letter as the other side reads them. */
const wordsOf = (raw) => { const [head, ...rest] = raw.split('\r\n\r\n'), body = rest.join('\r\n\r\n'), how = headersOf(head)['content-transfer-encoding']; return (how === 'base64' ? Buffer.from(body, 'base64') : Buffer.from(body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, x) => String.fromCharCode(parseInt(x, 16))), 'latin1')).toString('utf8').replace(/\r\n/g, '\n').replace(/\n$/, '') }

await test('a reply goes out: done in the first answer, the very text, the subject and the threads of the talk; the talk waits for them from this second, before any look', async () => {
  const p = await start(), before = Math.floor(Date.now() / 1000), { status, body } = await p.send(); assert.deepEqual([status, body.state, body.why], [200, 'done', undefined]); assert.ok(body.result.sentAt >= before && body.result.sentAt <= before + 5)
  const [x, ...rest] = p.post.taken, h = headersOf(x.raw.split('\r\n\r\n')[0]); assert.deepEqual([rest, x.from, x.to, wordsOf(x.raw), h.subject, h['in-reply-to'], h.references], [[], OWN, [F.address], TEXT, LETTER.subject, '<q1@test.example>', '<q0@test.example> <q1@test.example>'])
  assert.match(h.from, /^=\?UTF-8\?.*<anna\.example@gmail\.test>$/); assert.ok(!('reply-to' in h) && !('bcc' in h) && !/x-mailer/i.test(x.raw))
  assert.deepEqual([(await p.card()).state, (await p.card()).urgent, (await p.card()).request], ['wait_them', false, false]); p.now = Math.floor(Date.now() / 1000); const done = (await p.day()).done.find((c) => c.id === g('1')); assert.deepEqual([done.did, done.doneAt], ['answered', body.result.sentAt])
  // the next look finds the letter itself: one deed still, three letters, nobody is asked
  const asked = p.mind.inputs.length; await p.look(); assert.deepEqual([(await p.card()).mails.length, (await p.card()).state, p.mind.inputs.length, (await p.day()).done.filter((c) => c.id === g('1')).length], [3, 'wait_them', asked, 1]); assert.equal((await readBox(HQ.id, p.env)).keepsId, true); assert.equal(deedsOf((await p.card())).length, 1)
  // the other side: another box, held by References
  const id = /<([^>]+)>/.exec(h['message-id'])[1], other = await person({ box: { gmail: false, inbox: [{ id: 'q0', from: { address: OWN }, subject: 'Su proyecto', text: 'Hola', at: at('09:00') }] } }); await other.name(); await other.look()
  other.post.deliver({ id: 'theirs', from: { address: OWN }, refs: h.references.match(/q\d/g), subject: h.subject, text: wordsOf(x.raw), at: new Date() }); await other.look(); assert.deepEqual((await other.cards()).map((c) => c.mails.length), [2]); assert.ok(id.endsWith('@gmail.test'))
})
await test('the same key again — the same letter; with another text or address — 409, nothing goes; after the end no word of it is on the disk nor in the log', async () => {
  const p = await start(); await p.send(); assert.equal((await p.send()).body.state, 'done'); const two = await p.send('m-1', { text: 'Otro' }); assert.deepEqual([two.status, two.body.error, p.post.taken.length], [409, 'other_letter', 1])
  const files = readdirSync(p.dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), 'utf8')).join('') + p.kept(); for (const x of ['el martes me viene', 'Su proyecto']) assert.ok(!files.includes(x) && !lines.join('').includes(x), x)
})
await test('refused at the door, and nothing goes: not in the talk, two addresses, closed, nobody reads it, another subject, no such talk, no text, no box', async () => {
  const p = await start({ all: [...base, { from: { address: 'no-reply@post.example' }, subject: 'P', text: '¿?', at: at('08:00'), talk: 2 }, { from: BANK, subject: 'B', text: 'x', at: at('08:01'), talk: 3 }, { from: F, subject: 'C', text: '¿?', at: at('08:02'), talk: 4 }, { from: BANK, subject: 'Re: C', text: 'x', at: at('08:03'), talk: 4 }] })
  const to = (...a) => ({ to: a.map((address) => ({ address })) }), of = async (input, who) => { const r = await p.send('k', input, who); return [r.status, r.body.error] }
  for (const [input, want] of [[to('thief@bad.example'), [422, 'not_in_thread']], [to(OWN), [422, 'not_in_thread']], [to(F.address, 'b@x.example'), [422, 'not_in_thread']], [{ to: [] }, [422, 'not_in_thread']], [to(`${F.address}\r\nBcc: x@y.example`), [422, 'not_in_thread']], [to(BANK.address), [403, 'closed']], [{ thread: g('3'), ...to(BANK.address) }, [403, 'closed']], [{ thread: g('4') }, [403, 'closed']],
    [{ thread: g('2'), ...to('no-reply@post.example') }, [422, 'nobody_reads']], [{ subject: 'Otra cosa' }, [422, 'bad_input']], [{ subject: 'Re: Su proyecto\r\nBcc: x@y.example' }, [422, 'bad_input']], [{ thread: g('99') }, [422, 'bad_input']], [{ thread: undefined }, [422, 'bad_input']], [{ text: ' ' }, [422, 'bad_input']]]) assert.deepEqual(await of(input), want, JSON.stringify(input))
  assert.deepEqual(await of({}, 'other'), [404, 'no_box']); assert.equal(p.post.taken.length, 0); assert.equal(p.jobs.look(HQ.id, 'k').status, 404); assert.equal((await p.card()).state, 'wait_me')
  assert.equal((await p.send('k', { subject: 'RE: re: Su proyecto', to: [{ address: ' EVA@fondonorte.example ' }] })).body.state, 'done')
})
await test('the power goes off before and after, in a box where our number was never seen: nothing goes again, «may have gone» in words, and it is no failure', async () => {
  for (const [where, slow, want] of [['before', false, 0], ['after', true, 1]]) { const p = await start(); p.post.state.slow = slow; const b = await p.fall(where); assert.deepEqual([b.state, b.result.sentAt, p.post.taken.length], ['done', null, want], where); assert.match(b.result.why, /могло уйти, а могло и нет.*«Отправленные»/); assert.equal((await p.card()).state, 'wait_me') }
})
await test('the same in a box that keeps our number: before — it goes once; after — it is found, and one letter stays one', async () => {
  for (const where of ['before', 'after']) { const p = await start({ knows: true }), b = await p.fall(where); assert.ok(b.result.sentAt > 0, where); assert.equal(p.post.taken.length, 1); assert.equal((await p.card()).state, 'wait_them') }
  // Gmail that gives letters a number of its own: never learned, never sent again
  const p = await start(); p.post.state.rewrites = true; await p.send(); assert.equal((await readBox(HQ.id, p.env)).keepsId, undefined); const b = await p.fall('after', 'm-2'); assert.deepEqual([b.result.sentAt, p.post.taken.length], [null, 2])
})
await test('the base of the node falls silent: before the letter — nothing goes and it is said; after it — it went and is never called failed, and the next look puts its talk right; a job that had begun to send says «may have gone»', async () => {
  let p = await start({ knows: true }); p.base.state.silent = true; assert.deepEqual([(await p.send()).status, (await p.send()).body.error, p.post.taken.length], [503, 'store_silent', 0])
  assert.deepEqual([(await p.list()).error, (await p.day()).error, (await p.fix({ id: g('1'), state: 'know' })).error, (await p.state()).error, (await p.rules('GET')).status], ['store_silent', 'store_silent', 'store_silent', 'store_silent', 503]); p.base.heal()
  p.cut = (w) => { if (w === 'after') p.base.state.silent = true }; const b = (await p.send('m-2')).body; assert.deepEqual([b.state, b.result.sentAt > 0, p.post.taken.length], ['done', true, 1]); p.base.heal(); assert.equal((await p.card()).state, 'wait_me'); await p.look(); assert.equal((await p.card()).state, 'wait_them')
  p = await start({ knows: true }); let dead = false; p.cut = async (w) => { if (w === 'after' && !dead) { dead = true; await new Promise(() => {}) } }; void p.send('m-3'); for (let i = 0; !dead && i < 300; i++) await new Promise((r) => setTimeout(r, 10)); p.cut = () => {}; p.base.state.silent = true
  writeFileSync(p.file('m-3'), JSON.stringify({ ...JSON.parse(readFileSync(p.file('m-3'), 'utf8')), owner: 999_999_999 })); p.open(); p.jobs.pump(); const c = await p.over('m-3'); assert.deepEqual([c.state, c.result.sentAt, p.post.taken.length], ['done', null, 1]); assert.match(c.result.why, /могло уйти/)
})
await test('the line breaks at the last word: found in the box — it went; not found and the number is not known — may have gone; never a second one', async () => {
  let p = await start(); p.post.state.breaks = 1; let b = (await p.send()).body; assert.ok(b.result.sentAt > 0); assert.equal(p.post.taken.length, 1)
  p = await start(); p.post.state.breaks = 1; p.post.state.slow = true; b = (await p.send()).body; assert.deepEqual([b.state, b.result.sentAt, p.post.taken.length], ['done', null, 1])
  assert.deepEqual([{ code: 'ECONNECTION', command: 'CONN', message: 'Connection closed unexpectedly' }, { code: 'ESOCKET', command: 'CONN', message: 'connect ECONNREFUSED 127.0.0.1:9' }, { responseCode: 550 }, { code: 'ETIMEDOUT', message: 'Timeout' }, null].map(nothingWent), [false, true, true, false, false])
})
await test('the password: revoked, refused for sending alone, erased — «needs: box», and a refused one is not tried twice', async () => {
  let p = await start(); p.post.change('another'); let b = (await p.send()).body; assert.deepEqual([b.state, b.needs, p.post.taken.length], ['failed', 'box', 0]); assert.match(b.why, /Google отозвал пароль/); const n = p.post.state.opened; await p.send('m-2'); assert.equal(p.post.state.opened, n)
  p = await start(); p.post.state.shut = true; b = (await p.send()).body; assert.deepEqual([b.state, b.needs, p.post.taken.length, (await p.state()).state], ['failed', 'box', 0, 'working'])
  p = await start(); await p.set({ on: false }); b = (await p.send()).body; assert.deepEqual([b.state, b.needs], ['failed', 'box'])
})
await test('the server says «later» — asked again, one letter; «no such user» and «the day is full» — failed in words, nothing went, the talk still waits', async () => {
  let p = await start(); p.post.state.says = [{ responseCode: 451, message: 'greylisted' }]; let b = (await p.send()).body; assert.ok(b.result.sentAt > 0); assert.equal(p.post.taken.length, 1)
  for (const [message, want] of [['no such user here', /не принято, ничего не ушло.*no such user/], ['5.4.5 Daily user sending limit exceeded', /дневной предел.*1–24 часа/]]) { p = await start(); p.post.state.says = [{ responseCode: 550, message }]; b = (await p.send()).body; assert.equal(b.state, 'failed'); assert.match(b.why, want); assert.deepEqual([b.needs, p.post.taken.length, (await p.card()).state], [undefined, 0, 'wait_me']) }
})
await test('a reply after the urgent word: the big message is told «settled» once, at the next look, with the second of the reply', async () => {
  const p = await start({ all: [] }); await p.set({ zone: 'UTC', digest: { on: false, at: '08:00' } }); p.post.deliver({ from: F, subject: 'Su proyecto', text: '¿Hoy?', at: new Date(Date.now() - 60_000), talk: 1 }); await p.look()
  const c = (await p.card()); c.told = { m: c.mails[0].m, end: true, big: { from: c.at, last: '2099-01-01' } }; c.told.big.from = 1; await changeThreads(HQ.id, (t) => { t.cards[g('1')].told = c.told }, p.env); p.told.length = 0
  const { result } = (await p.send()).body; assert.equal(p.told.length, 0); await p.look(); await p.look(); assert.equal(p.told.filter((x) => x.kind === 'settled').length, 1); const s = p.told[0].letters[0]; assert.equal(s.did, 'answered'); assert.ok(Math.abs(s.doneAt - result.sentAt) <= 2)
})
await test('a server that is not Gmail: the copy goes to «Sent» once, by us; one that says nowhere it sends from — said in words; where each provider sends from', async () => {
  const p = await start({ gmail: false, all: [{ id: 'q1', from: F, subject: 'Su proyecto', text: '¿El martes?', at: at('10:00') }] }), id = (await p.cards())[0].id; const b = (await p.send('m-1', { thread: id })).body; assert.ok(b.result.sentAt > 0)
  const sent = () => p.post.imap.getMailbox('Sent').messages; assert.equal(sent().length, 1); assert.equal(wordsOf(Buffer.from(sent()[0].raw).toString('latin1')), TEXT); await p.look(); assert.deepEqual([(await p.cards()).length, (await p.cards())[0].mails.length], [1, 2])
  await patch(HQ.id, 'box', { smtp: null }, p.env); const c = (await p.send('m-2', { thread: id })).body; assert.equal(c.state, 'failed'); assert.match(c.why, /Не знаю, через какой сервер/)
  assert.deepEqual([(await homeOf('a@gmail.com')).smtp.host, smtpOf({ imap: { host: 'imap.gmail.com' } }).port, smtpOf({ imap: { host: 'imap.mail.me.com' } }).secure, smtpOf({ imap: { host: 'x.example' } })], ['smtp.gmail.com', 465, false, null])
  const srv = async (n) => (n.startsWith('_imaps') ? [{ name: 'in.own.example', port: 993, priority: 1, weight: 1 }] : n.startsWith('_submission.') ? [{ name: 'out.own.example', port: 587, priority: 1, weight: 1 }] : []); assert.deepEqual((await homeOf('a@own.example', { mx: async () => [], srv })).smtp, { host: 'out.own.example', port: 587, secure: false })
})
await test('stopped by the caller before it goes — nothing goes; the box named again keeps its secret and what it knows of our numbers', async () => {
  const p = await start({ knows: true }); p.cut = () => {}; const all = p.post.imap.getMailbox(ALL).messages.length; let go; p.cut = (w) => (w === 'before' ? new Promise((ok) => { go = ok }) : null); const first = p.send(); while (!go) await new Promise((r) => setTimeout(r, 10))
  const secret = (await readBox(HQ.id, p.env)).secret; await p.name(); assert.deepEqual([(await readBox(HQ.id, p.env)).secret, (await readBox(HQ.id, p.env)).keepsId], [secret, true]); go(); assert.equal((await first).body.state, 'done'); assert.equal(p.post.imap.getMailbox(ALL).messages.length, all + 1)
  go = null; const second = p.send('m-2'); while (!go) await new Promise((r) => setTimeout(r, 10)); assert.equal(p.jobs.stop(HQ.id, 'm-2').body.state, 'cancelled'); go(); assert.equal((await second).body.state, 'cancelled'); await new Promise((r) => setTimeout(r, 200)); assert.equal(p.post.taken.length, 1)
})
console.warn = warn
await endAll()
console.log('===TEST_MAIL_SEND_OK===')
process.exit(0)
