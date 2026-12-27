// npm run test:mail-left — what the person threw out (the mends of 27 December, M2): deleted or put into the spam, a letter waits for nobody by the next look; and a silence of the box is never taken for «deleted». Every letter and address is made up.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import { boxOf, nameOf } from './names.mjs'
import { ALL, HQ, OWN, plainAnswer, SPAM } from './office.test-server.mjs'
import { goneVectors, letters } from './store.mjs'
import { endAll, g, person, test } from './world.test-kit.mjs'

const A = { name: 'Taller', address: 'pedro@taller.example' }, B = { name: 'Colegio', address: 'info@colegio.example' }, of = { caller: HQ.id, box: boxOf(HQ.id, OWN) }
const L = (id, from, talk, h, more = {}) => ({ id, from, subject: `Tema ${id}`, text: `¿Qué dice de ${id}?`, at: `2026-12-20T${String(h).padStart(2, '0')}:00:00Z`, talk, ...more })
const BOX = [L('a', A, 1, 9), L('b', B, 2, 10), L('c', A, 3, 11), L('d', B, 4, 12, { text: 'know' })]
const answer = (i) => plainAnswer(i, (l) => ({ line: `Суть: ${l.subject}`, ...(l.text.includes('know') ? { state: 'know', request: false } : {}) }))
const start = async (box = { all: structuredClone(BOX) }, more = {}) => {
  const p = await person({ box, answer, ...more }); p.whose = (b) => ({ said: b.do === 'whose' ? { ok: true, ours: [] } : { ok: true, taken: b.letters.map((l) => l.id) } }); await p.name(); await p.look()
  p.where = (id, path = ALL) => p.post.imap.getMailbox(path).messages.findIndex((m) => Buffer.from(m.raw).toString('latin1').includes(`Message-ID: <${id}@test.example>`))
  p.bin = (id, path = ALL) => p.post.drop(path, p.where(id, path)); p.junk = (id) => p.post.move(ALL, SPAM, p.where(id)); p.back = (id) => p.post.move(SPAM, ALL, p.where(id, SPAM))
  return p
}
/** Where a person may still meet the talks: the day, the lists, the search by address and by meaning, the vectors. */
const seen = async (p) => {
  const talks = (list) => list.map((c) => (c.id ?? c).split('-')[1]).sort().join(''), day = await p.day({ day: '2026-12-20' }), find = await p.find({ addresses: [A.address, B.address], about: 'тема' })
  return { waiting: talks(day.waiting), rest: talks(day.rest), list: talks((await p.list()).list), find: talks([...new Set(find.body.letters.map((l) => l.thread))]), vectors: p.base.vectors.size }
}
const FULL = { waiting: '123', rest: '4', list: '1234', find: '1234', vectors: 4 }

/** The long one and the two spoiled ones go in processes of their own, beside the rest. */
const alone = !process.argv.includes('--only'), beside = [], child = (only, hook) => new Promise((ok) => { let out = ''; const c = spawn(process.execPath, [...(hook ? ['--import', `data:text/javascript,${encodeURIComponent(hook)}`] : []), fileURLToPath(import.meta.url), '--only', only], { windowsHide: true }); c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { out += d }); c.on('close', (code) => ok({ code, out })) })
const POWER = 'the power goes off after every writer of such a look'
if (alone) {
  const SPOILS = [['the folder says nothing, and all of it is deleted', 'if (!uids?.length) return null;', 'if (!uids?.length) continue;'], ['a refused search is «not there»', '{ sure = false; continue }', 'continue']]
  const power = child(POWER), red = Promise.all(SPOILS.map(([, from, to]) => child('the box is silent', `import { registerHooks } from 'node:module'; registerHooks({ load(url, c, next) { const r = next(url, c); if (!url.endsWith('/lib/mail/left.mjs')) return r; const s = String(r.source), at = ${JSON.stringify(from)}; if (s.split(at).length !== 2) throw new Error('nothing to spoil'); return { ...r, source: s.replace(at, () => ${JSON.stringify(to)}) } } })`)))
  beside.push([`${POWER}: begun again, the tables are those of a look that nothing stopped`, async () => { const r = await power; assert.ok(r.code === 0 && r.out.includes(POWER), r.out) }])
  beside.push(['negative: a silence taken for «deleted» — the test of it is red', async () => { for (const [i, r] of (await red).entries()) assert.ok(r.code !== 0 && r.out.includes('AssertionError'), `${SPOILS[i][0]}: ${r.out.slice(0, 900)}`) }])
}

await test('deleted in the mail program: by the next look it is nowhere, and one search was enough while all of them lay in their place; put into the spam by the person — the same, and taken back it comes as a new one', async () => {
  const p = await start(); assert.deepEqual(await seen(p), FULL); const from = p.post.state.lines.length; await p.look()
  assert.equal(p.post.state.lines.slice(from).join('').split('\r\n').filter((l) => /SEARCH (?!SINCE)/.test(l)).length, 1, 'one search of the letters that wait')
  p.bin('a'); await p.look(); assert.deepEqual(await seen(p), { waiting: '23', rest: '4', list: '234', find: '234', vectors: 3 })
  p.junk('b'); await p.look(); assert.deepEqual(await seen(p), { waiting: '3', rest: '4', list: '34', find: '34', vectors: 2 }); assert.equal((await p.letter(nameOf(of.box, String(p.post.imap.getMailbox(SPAM).messages[0]['X-GM-MSGID'])))).body.letters[0].spam, true, 'its page still opens')
  p.junk('d'); await p.look(); assert.deepEqual(await seen(p), { waiting: '3', rest: '', list: '3', find: '3', vectors: 1 }, 'one that waited for nothing leaves too')
  p.back('b'); await p.look(); assert.deepEqual(await seen(p), { waiting: '23', rest: '', list: '23', find: '23', vectors: 2 }); assert.deepEqual(await goneVectors(9, p.env), [])
})
await test('what the mail program itself put into the spam stands where it stood', async () => {
  const p = await start({ all: structuredClone(BOX), spam: [L('s', A, 6, 13)] }); for (let i = 0; i < 2; i++) { const s = await seen(p); assert.deepEqual([s.waiting, s.find], ['1236', '1234']); await p.look() }
})
await test('one that waits for nothing leaves when its own page says it is gone, at once and in every place', async () => {
  const p = await start(), id = nameOf(of.box, (await p.cards()).find((c) => c.id === g('4')).mails[0].n); p.bin('d'); await p.look(); assert.equal((await seen(p)).rest, '4', 'nobody asked of it')
  const r = await p.letter(id); assert.deepEqual([r.status, r.body.error], [404, 'gone']); assert.deepEqual(await seen(p), { waiting: '123', rest: '', list: '123', find: '123', vectors: 4 }); await p.look(); assert.equal(p.base.vectors.size, 3)
})
await test('a letter of a talk: the talk speaks by what is left and never begins to wait by it; nobody is told or asked of one deleted before it was read; the caller is told nothing, its line in the matter stays', async () => {
  const p = await start({ all: [L('k', A, 1, 8, { text: 'know' }), L('m', A, 1, 9), L('o', B, 2, 8), L('n', B, 2, 9, { text: 'know' })] }), card = async (t) => { const c = (await p.cards()).find((x) => x.id === g(t)); return c && [c.state, c.line, c.mails.length, c.request] }
  assert.deepEqual([await card('1'), await card('2')], [['wait_me', 'Суть: Tema m', 2, true], ['know', 'Суть: Tema n', 2, false]])
  p.heard.length = 0; p.bin('m'); await p.look(); assert.deepEqual([await card('1'), p.heard], [['know', 'Суть: Tema k', 1, false], []])
  const n = nameOf(of.box, (await p.cards()).find((c) => c.id === g('2')).mails[1].n); p.bin('n'); await p.letter(n); assert.deepEqual(await card('2'), ['know', 'Суть: Tema o', 1, false], 'the older one asked something, and its talk did not wait: it does not begin to')
  // the caller was silent, so the letter is owed; then the person deletes it
  const inputs = p.mind.inputs.length; p.whose = () => ({ silent: true }); p.post.deliver(L('z', A, 5, 14)); await p.look(); p.bin('z'); p.whose = (b) => ({ said: b.do === 'whose' ? { ok: true, ours: [] } : { ok: true, taken: b.letters.map((l) => l.id) } }); p.heard.length = 0; await p.look(); assert.deepEqual([await card('5'), p.mind.inputs.length - inputs, p.heard], [undefined, 0, []])
})

const STILL = /UID SEARCH UID \S*\*/, SURE = /X-GM-MSGID/
/** The box answers a search as it should not. */
const spoil = (p, at, how) => { const imap = p.post.imap, own = imap.getCommandHandler('UID SEARCH'); let hit = 0; imap.setCommandHandler('UID SEARCH', (c, parsed, data, done) => {
  if (!at.test(String(data))) return own(c, parsed, data, done)
  hit++
  if (how === 'cut') { for (const s of p.sockets) s.destroy(); return done() }
  if (how === 'empty') c.send({ tag: '*', command: 'SEARCH' }, 'x', parsed, data)
  c.send({ tag: parsed.tag, command: how === 'empty' ? 'OK' : 'NO', attributes: [{ type: 'TEXT', value: 'x' }] }, 'x', parsed, data); done()
}); return () => { imap.setCommandHandler('UID SEARCH', own); return hit } }
await test('the box is silent: a line that breaks, a search refused, an answer without anything in it, a box that shows nothing, a folder with other numbers — nothing leaves; it answers — the deleted one goes', async () => {
  for (const [at, how] of [[STILL, 'cut'], [STILL, 'refused'], [STILL, 'empty'], [SURE, 'cut'], [SURE, 'refused']]) {
    const p = await start(); p.sockets = new Set(); (p.post.imap.server ?? p.post.imap).on('connection', (s) => p.sockets.add(s)); p.bin('a')
    const heal = spoil(p, at, how); await p.look(); assert.ok(heal() > 0, `${how} was never met`); assert.deepEqual(await seen(p), FULL, `${at} ${how}`)
    await p.look(); assert.equal((await seen(p)).waiting, '23', `${at} ${how}: healed`)
  }
  let p = await start(); const box = p.post.imap.getMailbox(ALL), all = box.messages.splice(0); await p.look(); assert.deepEqual(await seen(p), FULL, 'an empty box'); box.messages.push(...all)
  box.uidvalidity = 77; for (const m of box.messages) m.uid += 500; await p.look(); assert.deepEqual(await seen(p), FULL, 'other numbers'); await p.look(); assert.deepEqual(await seen(p), FULL)
  p = await start(); const id = nameOf(of.box, (await p.cards()).find((c) => c.id === g('4')).mails[0].n); p.bin('d'); const heal = spoil(p, SURE, 'refused'); await p.letter(id); heal(); assert.equal((await seen(p)).find, '1234', 'a page whose search was refused')
})
await test('a server that is not Gmail: put into a folder of their own it still waits, and its new place is known; in the bin it waits no more', async () => {
  const p = await start({ gmail: false, inbox: BOX.map(({ talk: _, ...l }) => structuredClone(l)) }), waits = async () => (await p.day({ day: '2026-12-20' })).waiting.length; assert.equal(await waits(), 3)
  await p.post.make('Archivo'); await p.post.make('Trash'); p.post.move('INBOX', 'Archivo'); await p.look(); assert.equal(await waits(), 3); const from = p.post.state.lines.length; await p.look(); assert.equal(p.post.state.lines.slice(from).join('').match(/SEARCH (?!SINCE)/g).length, 2, 'one for each folder where they lie')
  assert.deepEqual((await letters(of, {}, p.env)).map((r) => r.folder), ['Archivo', 'INBOX', 'INBOX', 'INBOX']); p.post.move('Archivo', 'Trash'); await p.look(); assert.equal(await waits(), 2)
})
await test('its urgent word stands in the chat: the caller hears that it is over, once, and then the row goes; a silent caller hears it later', async () => {
  const go = (iso) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: Date.parse(iso) }) }; go('2026-12-20T09:00:00Z')
  for (const silent of [false, true]) {
    go('2026-12-20T09:00:00Z'); const p = await start({ all: [L('old', B, 9, 1, { at: '2026-12-16T09:00:00Z', text: 'know' })] }, { answer: (i) => plainAnswer(i, (l) => (l.text.includes('know') ? { state: 'know', request: false } : { urgent: true })) }); await p.set({ zone: 'UTC', digest: { on: false, at: '08:00' } }); p.told.length = 0
    p.post.deliver(L('u', A, 1, 10)); go('2026-12-20T10:05:00Z'); await p.look(); assert.deepEqual(p.told.map((b) => b.kind), ['urgent'])
    p.bin('u'); if (silent) p.take = () => 'again'; go('2026-12-20T10:15:00Z'); await p.look(); assert.deepEqual([p.told.at(-1).kind, p.told.at(-1).letters.map((c) => [c.id, c.did]), (await p.day({ day: '2026-12-20' })).waiting, (await p.cards()).length - 1], ['settled', [[g('1'), 'over']], [], silent ? 1 : 0])
    p.take = () => 'end'; go('2026-12-20T10:25:00Z'); await p.look(); go('2026-12-20T10:35:00Z'); await p.look(); assert.deepEqual([p.told.filter((b) => b.kind === 'settled').length, (await p.cards()).length - 1], [silent ? 2 : 1, 0])
  }
  mock.timers.reset()
})
if (!alone) await test(POWER, async () => {
  const run = async (cut) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-20T18:00:00Z') }); const p = await start({ all: [...structuredClone(BOX), L('e', A, 1, 14)] }); p.bin('e'); p.bin('b'); p.junk('c'); const n = p.base.said.length; if (cut !== undefined) { p.base.cutAfter(cut, 'after'); await p.look().catch(() => {}); p.base.heal(); await p.look() } else await p.look(); return { p, said: p.base.said.slice(n) } }
  const whole = await run(), pick = (p) => { const x = p.base.picture(); delete x.mail_boxes; return x }, want = pick(whole.p); assert.equal(want.mail_letters.length, 2); let runs = 0
  for (const [i, { sql }] of whole.said.entries()) if (!/^\s*(select|create)/i.test(sql)) { const { p } = await run(i); assert.deepEqual(pick(p), want, `cut after ${sql.slice(0, 60)}`); runs++ }
  assert.ok(runs > 8, String(runs)); mock.timers.reset()
})

for (const [name, run] of beside) await test(name, run)
await endAll()
console.log('===TEST_MAIL_LEFT_OK===')
process.exit(0)
