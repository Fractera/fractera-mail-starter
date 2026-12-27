// npm run test:mail-trial — THE TRIAL OF A BOX ON HOLD (steps 9.6, 9.7): the ten examples value by value, a stop at every place, the person's presses, the end, and what must never happen. At the end the negatives: a row that is left after the end,
// a letter of the trial that got `kind` in the living rows, the word that takes a request for answered — each in a process of its own, and the test that guards it must be red. Every letter and address is made up; the clock stands where a test puts it.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import example from './examples.json' with { type: 'json' }
import { boxOf, nameOf } from './names.mjs'
import { ALL, HQ, lettersOf, OWN, plainAnswer, plainGate, SENT } from './office.test-server.mjs'
import { askedRows, dropBox, letters as living, putSenderRule, readTrial, trialRows } from './store.mjs'
import { trialNow, trialTick, TRIAL_DAYS } from './trial.mjs'
import { tick } from './clock.mjs'
import { cutAt, endAll, person, test } from './world.test-kit.mjs'

const READY = 1_798_480_800, clock = (at) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: at * 1000 }) }, sec = () => Math.floor(Date.now() / 1000)
clock(READY)
const log = [], warn = console.warn; console.warn = (...a) => log.push(a.join(' '))
const BOX = boxOf(HQ.id, OWN), OF = { caller: HQ.id, box: BOX }, byName = (name) => JSON.parse(JSON.stringify(example.examples.find((x) => x.name === name)).replaceAll('k7m2qa', BOX))
const M = { 'List-Unsubscribe': '<mailto:x@y.example>' }, SHOWN = byName('the trial is ready').answer.list
/** The letters of the example: what stands in its list, and those of whom it says only how many. */
const from = (i) => ({ number: SHOWN[i].id.split('-')[1], talk: SHOWN[i].thread.split('-')[1], from: { name: SHOWN[i].from, address: SHOWN[i].address }, at: new Date(SHOWN[i].at * 1000) })
const LAID = [
  { ...from(0), subject: 'Plazas para enero', text: 'Quedan plazas', headers: M }, { me: true, to: SHOWN[0].address, talk: from(0).talk, subject: 'Re', text: 'Me apunto', at: new Date((SHOWN[0].at + 60) * 1000) },
  { ...from(1), subject: 'Кран на кухне', text: 'Могу прийти в пятницу утром' }, { ...from(2), subject: 'Cambio de horario en enero', text: 'Nuevo horario' }, { ...from(3), subject: 'Доступ', text: 'Su código de acceso es 482913' }, { ...from(4), subject: 'Entrada', text: 'Diga la palabra naranja' },
  { ...from(5), subject: 'Su tarjeta caduca en enero', text: 'Renueve su tarjeta', headers: M }, { ...from(6), subject: 'Rebajas de invierno: -30%', text: 'Todo barato', headers: M }, { ...from(7), subject: 'Vuelos a Madrid desde 39 €', text: 'Vuele', headers: M },
  ...['mama@family.example', 'olga@taller.example'].map((address, i) => ({ from: { address }, subject: `Hola ${i}`, text: `¿Vienes ${i}? Quixtrel`, at: new Date((SHOWN[7].at - 600 * i) * 1000), talk: 301 + i })),
  ...['pedro@madera.example', 'lola@madera.example'].flatMap((address, i) => [{ from: { address }, subject: `Pedido ${i}`, text: `Listo ${i}`, at: new Date((SHOWN[7].at - 9000 - i) * 1000), talk: 401 + i }, { me: true, to: address, subject: 'Re', text: 'Vale', at: new Date((SHOWN[7].at - 8000) * 1000), talk: 401 + i }]),
]
const gate = (i) => plainGate(i, (l) => ({ ...(/academia|clinica|bancosur|zara|iberia/.test(l.address) ? { kind: 'junk' } : { kind: 'letter' }), secret: /naranja/.test(l.text), sure: !/fontanero/.test(l.address) })), answer = (i) => plainAnswer(i, (l) => (/fontanero/.test(l.address) ? { line: 'Могу прийти в пятницу утром' } : {}))
const start = async (o = {}) => { const p = await person({ hold: true, box: { all: structuredClone(LAID) }, gate, answer, ...o }); await p.name(); return p }
const go = (p, deps = {}) => trialNow(HQ.id, { env: p.env, ...deps }), body = async (p, input) => (await p.trial(input)).body, begin = { begin: true }, end = { end: true }
const LIMIT = () => ({ status: 503, body: { ok: false, reason: 'limit', until: Date.now() + 3_600_000 } }), asked = (p) => [...p.mind.gates, ...p.mind.inputs].map(lettersOf).reduce((n, l) => n + l.length, 0)
const bare = (p) => { const { mail_trial: _a, mail_trials: _b, ...rest } = p.base.picture(); return JSON.stringify(rest).replace(/held_[a-z]+\\?":(?:null|\d+|\\?"[^"]*")/g, '').replace(/\\?"hold\\?":\d/g, '') }

await test('the ten examples of the trial, value by value: offered, begun, under way, ready, a press, the press taken back, the end, a box that works', async () => {
  const p = await start(), is = async (name, input) => { const e = byName(name), r = await p.trial(input ?? e.body ?? {}); assert.equal(r.status, e.status, name); if (e.answer) assert.deepEqual(r.body, e.answer, name); else assert.deepEqual([r.body.ok, r.body.error], [e.answerHas.ok, e.answerHas.error], name) }
  await is('the trial is offered'); assert.equal((await p.state()).trial, null)
  await is('the trial begins'); await is('the trial begins')
  // the entry has closed one and thrown four, the lock has closed one; then the core says «the limit»
  p.answer = LIMIT; await go(p); const mid = await body(p); assert.deepEqual([{ ...mid, trouble: null }, typeof mid.trouble], [{ ...byName('the trial runs').answer, done: 6 }, 'string'])
  p.answer = answer; clock(READY + 3601); await go(p)
  p.base.db.prepare('UPDATE mail_trials SET ready_at = ?').run(READY); await is('the trial is ready')
  await is('a dropped letter was important'); await is('the press is taken back')
  const { state, total, done } = await body(p); assert.deepEqual((await p.state()).trial, { state, total, done }); await is('the trial ends'); assert.deepEqual([(await p.state()).hold, (await p.state()).trial], [false, { state: 'ended', total: 9, done: 9 }])
  const over = await body(p); assert.deepEqual([over.state, over.list, over.counts, over.answered, over.until], ['ended', [], byName('the trial ends').answer.counts, { letters: 3, lost: 1 }, null]); await is('a trial on a box that works')
  // the first look after it reads the box as if there had been no trial
  p.mind.gates.length = 0; const q = await person({ box: { all: structuredClone(LAID) }, gate, answer }); await q.name(); for (const x of [p, q]) await x.looks()
  assert.equal(p.mind.gates.length, q.mind.gates.length); const kinds = async (x) => (await living(OF, {}, x.env)).map((r) => [r.letter.slice(0, 16), r.kind, r.topic, r.state, r.gist]); assert.deepEqual(await kinds(p), await kinds(q))
  const first = byName('a box without a hold, after its first check').answerHas, had = await q.state(); assert.deepEqual([had.hold, had.trial, Object.keys(had.first).sort()], [first.hold, null, Object.keys(first.first).sort()])
})
await test('the box while its trial runs; a limit, a silent core, a silent server and a refused password stand still in words, and it goes on by the clock from the same place', async () => {
  const p = await start(); await p.trial(begin); p.gate = LIMIT; await go(p)
  let s = await body(p); assert.deepEqual([s.state, s.total, s.done], ['running', 9, 1], 'the lock asks nobody'); assert.match(s.trouble, /Лимит Claude исчерпан\. Продолжу сам после \d\d:\d\d/); assert.deepEqual((await p.state()).trial, { state: 'running', total: 9, done: 1 }); assert.deepEqual(byName('the box while its trial runs').answerHas.trial && Object.keys((await p.state()).trial), ['state', 'total', 'done'])
  const calls = p.mind.gates.length; await tick({ env: p.env }); assert.equal(p.mind.gates.length, calls, 'its hour has not come')
  p.gate = () => ({ status: 503, body: { ok: false, reason: 'busy' } }); clock(sec() + 3601); await trialTick({ env: p.env }); await go(p); s = await body(p); assert.match(s.trouble, /Claude не отвечает/)
  p.gate = gate; p.post.imap.users[OWN].password = 'other'; clock(sec() + 601); await go(p); assert.match((await body(p)).trouble, /парол/i); const opened = p.post.state.opened; await go(p); assert.equal(p.post.state.opened, opened, 'a refused password is not tried again')
  p.post.imap.users[OWN].password = p.post.state.password; await new Promise((ok) => setTimeout(ok, 15)); p.vault('abcd efgh ijkl mnop'); await go(p); s = await body(p); assert.deepEqual([s.state, s.counts], ['ready', byName('the trial is ready').answer.counts])
  const e = await start(); await e.trial(begin); await e.post.close(); await go(e); assert.match((await body(e)).trouble, /сервер не отвечает/); assert.equal((await body(e)).total, null)
})
await test('a thought silent twice, urgent that waits for nobody, junk said once and taken back, a sender the person threw away: the first doubt that fits', async () => {
  const p = await start(), seen = new Map(); await putSenderRule(HQ.id, { address: 'citas@clinica-mar.example', name: 'x', topic: 'mailings', state: 'noise', at: 1 }, p.env)
  p.gate = (i) => ({ letters: gate(i).letters.filter((_, j) => !/mama/.test(lettersOf(i)[j].address)).map((d) => { const { address } = lettersOf(i)[d.n - 1]; if (/zara/.test(address)) { seen.set(address, (seen.get(address) ?? 0) + 1); return { ...d, kind: seen.get(address) > 1 ? 'letter' : 'junk' } } return { ...d, urgent: /olga/.test(address) } }) }); p.answer = (i) => plainAnswer(i, () => ({ state: 'know', request: false }))
  await p.trial(begin); await go(p); const why = Object.fromEntries((await body(p)).list.map((l) => [l.address.split('@')[0], [l.part, l.kind, l.why, l.state]]))
  assert.deepEqual([why.mama, why.olga, why.news, why.citas], [['doubtful', 'letter', 'no_answer', 'know'], ['doubtful', 'letter', 'urgent_but_waits_for_nobody', 'know'], ['doubtful', 'letter', 'unsure', 'know'], ['junk', 'junk', null, null]])
  p.answer = () => ({ letters: [] }); p.gate = gate; await p.trial(begin); await go(p); const s = await body(p); assert.deepEqual([s.state, s.counts.alive, s.list.filter((l) => l.why === 'no_answer').length], ['ready', 0, 3]); assert.ok(s.list.every((l) => l.why !== null || l.kind !== 'letter'))
})
await test('asked twice it begins once; asked when it is ready the same letters are read again and the presses stay; a letter thrown away is no letter of it; what is not in the list is refused', async () => {
  const p = await start(); await Promise.all([p.trial(begin), p.trial(begin)]); await Promise.all([go(p), go(p)]); assert.equal((await readTrial(OF, p.env)).round, 1); const once = asked(p), pressed = SHOWN[5].id
  assert.deepEqual((await p.trial({ letter: pressed, wrong: true })).body.counts.wrong, 1)
  for (const [x, status] of [[{ letter: SHOWN[0].id, wrong: true }, 422], [{ letter: nameOf(BOX, '5'), wrong: true }, 422], [{ letter: pressed }, 422], [{ letter: 5, wrong: true }, 422], [{ cursor: 'x' }, 422]]) assert.equal((await p.trial(x)).status, status, JSON.stringify(x))
  p.post.drop(ALL, p.post.imap.getMailbox(ALL).messages.findIndex((m) => String(m['X-GM-MSGID']) === SHOWN[6].id.split('-')[1]))
  assert.equal((await body(p, begin)).total, 9); assert.deepEqual([(await p.trial(end)).status, (await p.trial(end)).body.error, (await p.trial({ letter: pressed, wrong: null })).status], [409, 'not_ready', 422]); await go(p); let s = await body(p)
  assert.deepEqual([s.total, s.counts.junk, s.counts.wrong, s.list.find((l) => l.id === pressed).wrong, asked(p) > once], [8, 2, 1, true, true])
  // a repair is tried: the pressed letter is alive now, and its press is no fault any more
  p.gate = (i) => ({ letters: gate(i).letters.map((d) => (/bancosur/.test(lettersOf(i)[d.n - 1].address) ? { ...d, kind: 'letter' } : d)) }); await p.trial(begin); await go(p); s = await body(p); assert.deepEqual([s.counts.wrong, s.counts.alive, s.list.some((l) => l.id === pressed)], [0, 3, false])
  assert.equal((await person()).env !== p.env && (await (await person()).trial()).body.error, 'no_box'); const w = await person(); await w.name(); assert.deepEqual([(await w.trial()).status, (await w.trial()).body.error, (await w.trial(end)).body.error], [404, 'no_trial', 'not_ready'])
})
await test('the power goes off after every statement that writes, from the press to the end: nothing is lost, no more than the one packet that was not written whole is asked anew, and the numbers are those of a trial that nothing stopped', async () => {
  const all = async (p) => { await p.trial(begin); await go(p); await p.trial(end) }, whole = await start(), before = whole.base.said.length; await all(whole)
  const want = [await body(whole), asked(whole)], said = whole.base.said.slice(before), cuts = said.flatMap((x, n) => (/^\s*(?:insert|update|delete)/i.test(x.sql) ? [n] : [])); assert.ok(cuts.length > 20, `writers: ${cuts.length}`)
  // one after another: a run is one for a caller in the whole server, and here every caller is the same
  // what the entry called junk is written only when it was said twice (heads.mjs), so a stop before all of a packet is written asks that one packet anew, and nothing else ever
  let more = 0; for (let i = 0; i < cuts.length; i++) {
    const p = await start(); p.base.cutAfter(cuts[i], 'after'); await all(p).catch(() => {}); p.base.heal(); clock(READY)
    const s = await body(p); if (s.state === 'waiting') await p.trial(begin); if (s.state !== 'ready' && s.state !== 'ended') await go(p); if ((await body(p)).state === 'ready') assert.equal((await p.trial(end)).status, 200)
    assert.ok(asked(p) >= want[1] && asked(p) <= want[1] + 6, `asked ${asked(p)} for ${want[1]}`); more += asked(p) > want[1]; assert.deepEqual([await body(p), (await p.state()).hold, p.base.picture().mail_trial], [want[0], false, []], `after ${cuts[i]}: ${said[cuts[i]].sql.slice(0, 80)}`)
  }
  assert.ok(more < cuts.length / 3, `${more} of ${cuts.length} cuts asked a packet anew`)
  for (const place of ['after the answer', 'after the choice']) { const p = await start(); await p.trial(begin); await go(p, { cut: cutAt(place) }).catch(() => {}); await go(p); const s = await body(p); assert.deepEqual([s.state, s.counts], ['ready', want[0].counts], place) }
})
await test('no living row, no label, no word, no request of the person is touched; the words of a letter stand nowhere, and after the end not one line of a letter', async () => {
  const p = await start(); await p.asked({ key: 'form-1', host: 'taller.example', at: READY - 86_400 * 12, line: 'Спросили цену' }); const was = [bare(p), p.post.picture()], places = (word) => [JSON.stringify(p.base.picture()), ...readdirSync(p.dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => readFileSync(join(e.parentPath, e.name), 'latin1')), ...log].filter((t) => t.includes(word)).length
  await p.trial(begin); await go(p); assert.equal((await body(p)).state, 'ready'); assert.deepEqual([bare(p), p.post.picture(), p.heard, p.told], [...was, [], []]); assert.deepEqual([(await living(OF, {}, p.env)).length, (await askedRows(HQ.id, 0, p.env))[0].answered], [0, undefined])
  for (const w of ['Quixtrel', '482913', 'naranja', 'Todo barato']) assert.equal(places(w) + p.base.said.filter((s) => JSON.stringify(s).includes(w)).length, 0, w); assert.ok(places('Rebajas') > 0)
  assert.ok(!JSON.stringify([...p.mind.gates, ...p.mind.inputs]).includes('482913')); assert.ok(!(await trialRows(OF, p.env)).filter((r) => !r.part).some((r) => r.who || r.address || r.subject || r.line))
  await p.trial(end); for (const w of ['Rebajas', 'Zara', 'Плата', 'Кран', 'fontanero']) assert.equal(places(w), 0, w); assert.equal(p.base.picture().mail_trial.length, 0)
})
await test('three days after it is ready the rows go and the numbers stay, and it can still be ended; the same when the box is taken away; pages of fifty', async () => {
  const many = Array.from({ length: 230 }, (_, i) => ({ from: { address: `s${i}@shop.example` }, subject: `Oferta ${i}`, text: `x${i}`, headers: M, at: new Date((READY - 86_400 - i * 60) * 1000), talk: 1000 + i })), p = await start({ box: { all: many }, gate: (i) => plainGate(i, () => ({ kind: 'junk' })) })
  await p.trial(begin); await go(p); let s = await body(p); assert.deepEqual([s.total, s.counts.junk, s.list.length], [200, 200, 50]); const ids = []; for (let next = null; ;) { const page = await body(p, next ? { cursor: next } : {}); ids.push(...page.list.map((l) => l.subject)); if (!(next = page.next)) break } assert.deepEqual(ids, many.slice(0, 200).map((l) => l.subject))
  clock(READY + TRIAL_DAYS - 1); await trialTick({ env: p.env }); assert.equal((await body(p)).list.length, 50); clock(READY + TRIAL_DAYS); await trialTick({ env: p.env }); s = await body(p); assert.deepEqual([s.state, s.list, s.until, s.counts.junk, p.base.picture().mail_trial.length], ['ready', [], null, 200, 0]); assert.equal((await body(p, end)).counts.junk, 200)
  clock(READY); const q = await start(); await q.trial(begin); await go(q); await dropBox(OF, q.env); assert.deepEqual([q.base.picture().mail_trial.length, (await readTrial(OF, q.env)).counts], [0, { counts: byName('the trial is ready').answer.counts, answered: { letters: 3, lost: 1 } }])
})
await test('another provider: the talk is known by the letters it names, and a robot\'s «we have it» is no answer of the person', async () => {
  const L = (id, address, h, more = {}) => ({ id, from: { address }, subject: id, text: `Hola ${id}`, at: `2026-12-2${h}T09:00:00`, ...more }), p = await start({ box: { gmail: false, inbox: [L('a', 'a@x.example', 0), L('b', 'b@x.example', 1)], sent: [{ ...L('c', OWN, 2, { refs: ['a'] }), to: 'a@x.example' }, { ...L('d', OWN, 2, { refs: ['b'], headers: { 'Auto-Submitted': 'auto-replied' } }), to: 'b@x.example' }] } })
  await p.trial(begin); await go(p); const s = await body(p); assert.deepEqual([s.state, s.counts.letters, s.answered.letters], ['ready', 1, 1]); void SENT
})

const SPOILS = [
  { what: 'a row is left after the end', file: 'store.mjs', from: "of.caller, of.box], env); await dropTrial(of, null, env) }", to: "of.caller, of.box], env) }", only: 'the power goes off' },
  { what: 'a letter of the trial gets `kind` in the living rows', file: 'trial.mjs', from: '      await pickTrial(of, round, rows, env)', to: "      await pickTrial(of, round, rows, env); const S = await import('./store.mjs'); await S.putHeads(of, rows.map((r) => ({ ...r, mid: r.letter, mine: false, spam: false, re: false, got_at: 1, sent_to: [] })), env); await S.setLetters(of, ['kind'], rows.map((r) => ({ letter: r.letter, kind: 'junk' })), {}, env)", only: 'no living row' },
  { what: 'the trial takes a request of the person for answered', file: 'trial.mjs', from: 'at: x.r.at, kind: null }', to: "at: x.r.at, kind: 'letter' }", only: 'no living row' },
]
if (!process.argv.includes('--only')) {
  const red = await Promise.all(SPOILS.map(({ file, from: a, to, only }) => new Promise((ok) => {
    const hook = `import { registerHooks } from 'node:module'; registerHooks({ load(url, c, next) { const r = next(url, c); if (!url.endsWith('/lib/mail/${file}')) return r; const s = String(r.source), at = ${JSON.stringify(a)}; if (s.split(at).length !== 2) throw new Error('nothing to spoil'); return { ...r, source: s.replace(at, () => ${JSON.stringify(to)}) } } })`
    let out = ''; const c = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, fileURLToPath(import.meta.url), '--only', only], { windowsHide: true }); c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { out += d }); c.on('close', (code) => ok({ code, out }))
  })))
  await test('negative: each of the three spoils, and the test of that place is red', () => { for (const [i, r] of red.entries()) assert.ok(r.code !== 0 && r.out.includes('AssertionError'), `${SPOILS[i].what}: ${r.out.slice(0, 600)}`) })
}
console.warn = warn; mock.timers.reset()
await endAll()
console.log('===TEST_MAIL_TRIAL_OK===')
process.exit(0)
