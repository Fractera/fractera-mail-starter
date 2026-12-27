// npm run test:mail-letters — the word `mail` (step 10.6): a letter to several, each gets their own, once or «may have gone». The answers of the doors are those of `examples.json`, whole. A made-up Gmail and a real SMTP server on this machine.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createJobs } from '../jobs/jobs.mjs'
import example from './examples.json' with { type: 'json' }
import { mailTool } from './letters.mjs'
import { boxOf, nameOf, numberIn } from './names.mjs'
import { HQ, OWN, PASSWORD } from './office.test-server.mjs'
import { dropJobs, jobRows, JOB_DAYS, now, patch, putBox, putHeads, putJob, seeJobs, setHold } from './store.mjs'
import { endAll, person, test } from './world.test-kit.mjs'

const byName = (name) => { const e = example.examples.find((x) => x.name === name); assert.ok(e, name); return structuredClone(e) }
const K = example.names.box, KEY = 'act7f3a0c1b2d', THREE = byName('a letter to three masters begins').body, [PEDRO, LUCIA, MARCOS] = THREE.input.to.map((x) => x.address), EMPTY = byName('whose: the empty probe')
const lines = []; for (const k of ['warn', 'log']) { const was = console[k]; console[k] = (...a) => { if (k === 'log' && /^(?:ok|===)/.test(String(a[0]))) was(...a); else lines.push(a.join(' ')) } }
/** The caller's hand: takes everything; its answer to the empty probe is that of the example. */
const HAND = (b) => ({ said: b.do === 'whose' ? (b.letters.length ? { ok: true, ours: b.letters.filter((l) => l.job || l.answers).map((l) => ({ id: l.id, by: 'answer' })), matters: [] } : EMPTY.answer) : { ok: true, taken: b.letters.map((l) => l.id) } })
function engine(p, wrap = (t) => t) {
  p.cut ??= () => {}
  p.dir2 = join(p.dir, 'jobs')
  p.open2 = (w = wrap) => { p.jobs = createJobs({ dir: p.dir2, log: (x) => lines.push(x), tools: { mail: w(mailTool({ env: p.env, again: [10, 10], cut: (x) => p.cut(x), hand: (c, b) => p.hand(c, b) })) } }) }; p.open2()
  p.file = (key = KEY) => join(p.dir2, HQ.id, `${key}.json`)
  p.post2 = (body = THREE, more = {}) => p.jobs.take(HQ.id, { ...body, ...more })
  p.see = async (key = KEY) => (await p.jobs.see(HQ.id, key))
  p.over = async (key = KEY) => { for (let i = 0; i < 500; i++) { const r = await p.see(key); if (!['queued', 'running'].includes(r.body.state)) return r.body; await new Promise((ok) => setTimeout(ok, 10)) } throw new Error('it never came') }
  p.sentTo = (a) => p.post.taken.filter((t) => t.to.includes(a)).length
  return p
}
async function start({ knows = false, wrap, name = true, ...o } = {}) {
  const p = await person({ box: { smtp: true }, ...o }); p.whose = HAND
  if (name) { await p.name({ name: 'Анна' }); await p.look(); if (knows) await patch(HQ.id, 'box', { keepsId: true }, p.env) }
  return engine(p, wrap)
}
/** A job of the example as it lies on the disk and in the base. `to` — what became of each address, `seen` — whose letter a look has found. */
async function stand({ state, to, seen = [], look, more = {} }) {
  const p = engine(await person()), of = { caller: HQ.id, box: K }, list = Object.keys(to)
  await putBox(of, { address: 'anna.example@gmail.com', account: { google: true, lang: 'ru', on: true, imap: { host: 'x' }, since: '2026-12-01' } }, p.env); await setHold(of, false, p.env); if (look) await patch(HQ.id, 'state', { looked: look, from: look - 5 }, p.env)
  for (const [i, a] of list.entries()) if (to[a].at) await putJob(of, { job: KEY, address: a, mid: `m${i}`, state: to[a].state, at: to[a].at, gist: THREE.input.meaning }, p.env)
  const head = (id, i, x) => ({ letter: numberIn(K, id), thread: '1850001000000000001', mid: `m${i}`, folder: 'All', uid: i + 1, head: 'letter', mine: true, spam: false, re: false, at: 1798448520, got_at: 1, address: 'anna.example@gmail.com', sent_to: [], proven: null, job: null, answers: null, ...x })
  await putHeads(of, seen.map((id, i) => head(id, i)), p.env); if (more.answer) await putHeads(of, [head('k7m2qa-1850001000000000002', 9, { mine: false, address: PEDRO, answers: { job: KEY, address: PEDRO } })], p.env); await seeJobs(of, p.env)
  mkdirSync(join(p.dir2, HQ.id), { recursive: true }); const { why, ...rest } = more.job ?? {}
  writeFileSync(p.file(), JSON.stringify({ state, tool: 'mail', key: KEY, lang: 'ru', answers: true, input: { ...THREE.input, to: list.map((address) => ({ address })) }, at: 1, updated: now(), ready: null, kept: { to: Object.fromEntries(list.map((a, i) => [a, { id: `<${i}>`, ...to[a] }])) }, result: null, why: why ?? null, owner: null, starts: 1, until: now() + 999, ...rest }))
  return p
}
const SENT = { state: 'sent', at: 1798448520 }, FIRST = 'k7m2qa-1850001000000000001', no = (name) => byName(name).answer

await test('a letter to three masters: begun at once, the empty probe first; each gets a letter of their own and sees nobody else; `waiting`, and no word of the letter is left on the disk', async () => {
  const p = await start({}), e = byName('a letter to three masters begins'); p.heard.length = 0
  let go; p.cut = async (w) => { if (w === 'before' && !go) await new Promise((ok) => { go = ok }) }
  const r = await p.post2(e.body); assert.deepEqual([r.status, r.body], [e.status, e.answer]); assert.deepEqual(p.heard, [EMPTY.body])
  assert.deepEqual((await p.post2(e.body)).body, e.answer); go(); const b = await p.over()
  assert.deepEqual([b.state, b.result.sent.map((x) => x.address), b.result.maybe, b.result.failed, b.looked, b.untold], ['waiting', [PEDRO, LUCIA, MARCOS], [], [], null, 0])
  assert.deepEqual(p.post.taken.map((t) => t.to), [[PEDRO], [LUCIA], [MARCOS]]); for (const [i, t] of p.post.taken.entries()) for (const [k, a] of [PEDRO, LUCIA, MARCOS].entries()) assert.equal(t.raw.includes(a), i === k)
  assert.equal(new Set(p.post.taken.map((t) => /^Message-ID: (.*)$/im.exec(t.raw)[1])).size, 3); assert.ok(!p.post.taken[0].raw.includes('In-Reply-To'))
  for (const x of ['Buenos d', 'Reparaci']) assert.ok(!readFileSync(p.file(), 'utf8').includes(x) && !p.kept().includes(x) && !lines.join().includes(x), x)
  assert.equal((await p.post2(e.body)).body.state, 'waiting'); assert.equal(p.post.taken.length, 3)
  // the look finds the three, gives them the caller's words and asks no model; the answer names the job and is counted until it is told
  const asked = p.mind.inputs.length; await p.look(); assert.equal(p.mind.inputs.length, asked); const s = (await p.see()).body; assert.ok(s.looked >= s.result.sent[0].at && s.result.sent.every((x) => x.id && x.thread))
  const own = p.heard.filter((x) => x.do === 'here').flatMap((x) => x.letters); assert.deepEqual(own.map((l) => [l.job, l.who, l.gist, l.text, l.state, l.language]), ['Pedro Santana', 'Lucía Muebles', MARCOS].map((a) => [KEY, a, e.body.input.meaning, `Вы для ${a}. ${e.body.input.meaning}.`, null, 'es']))
  assert.deepEqual((await p.cards()).map((c) => [c.state, c.line, c.todo]), Array(3).fill(['wait_them', e.body.input.meaning, undefined]))
  const mid = /^Message-ID: (.*)$/im.exec(p.post.taken[1].raw)[1]; p.post.deliver({ id: 'ans', from: { address: LUCIA }, refs: [mid], subject: 'Re: R', text: '¿Cuándo?', talk: numberIn(boxOf(HQ.id, OWN), s.result.sent[1].thread), at: new Date() })
  p.whose = () => ({ silent: true }); await p.look(); assert.equal((await p.see()).body.untold, 1); p.whose = HAND; await p.look(); assert.equal((await p.see()).body.untold, 0)
  assert.deepEqual(p.heard.filter((x) => x.do === 'here').flatMap((x) => x.letters).at(-1).answers, { job: KEY, address: LUCIA })
})
await test('the name of whom it goes to: in the To of that letter, in one line and without quotes, and it is the `who` of the record and the card; no name, or one that hides an address — the address; a wrong one is refused', async () => {
  const p = await start({}), to = (list) => ({ ...THREE, input: { ...THREE.input, to: list } }), lineOf = (t) => /^To: (.*(?:\r\n[ \t].*)*)/im.exec(t.raw)[1].replace(/\r\n\s+/g, ' ')
  for (const name of ['x'.repeat(81), 7, null, {}]) assert.deepEqual([(await p.post2(to([{ address: PEDRO, name }]))).body.reason], ['это не подходит: to'], String(name))
  await p.post2(to([{ address: PEDRO, name: '«Pedro»\r\nBcc: "Santana"' }, { address: LUCIA, name: 'boss@work.example' }, { address: MARCOS, name: "Marc O'Brien" }])); await p.over()
  assert.deepEqual(p.post.taken.map((t) => [t.to, lineOf(t), /^Bcc:/im.test(t.raw)]), [[[PEDRO], `"Pedro Bcc: Santana" <${PEDRO}>`, false], [[LUCIA], LUCIA, false], [[MARCOS], `"Marc O'Brien" <${MARCOS}>`, false]])
  p.heard.length = 0; await p.look(); const who = ['Pedro Bcc: Santana', LUCIA, "Marc O'Brien"]
  assert.deepEqual([p.heard.filter((x) => x.do === 'here').flatMap((x) => x.letters).map((l) => l.who), (await p.cards()).map((c) => c.who).sort(), (await p.find({ addresses: [PEDRO] })).body.letters.map((l) => l.who)], [who, [...who].sort(), [who[0]]])
})
await test('the answers of the doors, whole: one went, one may have gone, one did not; not seen yet; an answer untold; the door of the box shut; none took it; ended by the caller', async () => {
  const F = { state: 'failed', why: 'Почта не приняла этот адрес', at: 1798448530 }, one = 'one went, one may have gone, one did not'
  assert.deepEqual((await (await stand({ state: 'waiting', to: { [PEDRO]: SENT, [LUCIA]: { state: 'maybe', at: 1798448525 }, [MARCOS]: F }, seen: [FIRST], look: 1798449000 })).see()).body, no(one))
  assert.deepEqual((await (await stand({ state: 'waiting', to: { [PEDRO]: SENT } })).see()).body, no('sent, and the box has not shown it yet'))
  const p = await stand({ state: 'waiting', to: { [PEDRO]: SENT }, seen: [FIRST], look: 1798707600, more: { answer: true } }); assert.deepEqual((await p.see()).body, no('an answer lies in the box and was not told yet'))
  const shut = await stand({ state: 'waiting', to: { [PEDRO]: SENT }, seen: [FIRST], look: 1798449000 }), { mailboxKeyTime } = await import('../callers/mailbox-key.mjs')
  await patch(HQ.id, 'state', { trouble: { code: 'password_revoked', at: 1, key: mailboxKeyTime(HQ.id, shut.env) } }, shut.env); assert.deepEqual((await shut.see()).body, no('the box shut its door while a matter waits'))
  assert.deepEqual((await (await stand({ state: 'failed', to: { [MARCOS]: F }, more: { job: { why: 'Ни один адрес не принял письмо' } } })).see()).body, no('not one of them took it'))
  const d = await stand({ state: 'waiting', to: { [PEDRO]: SENT }, seen: [FIRST], look: 1798707600 }); assert.deepEqual((await d.jobs.see(HQ.id, KEY, d.jobs.stop(HQ.id, KEY))).body, no('the wait is ended by the HQ'))
  // its rows stay for 90 days after that, and then go
  const of = { caller: HQ.id, box: K }; await dropJobs(of, d.env); const [row] = await jobRows(HQ.id, KEY, d.env); assert.ok(row.ended_at >= now() - 5); d.base.db.prepare('UPDATE mail_jobs SET ended_at = ?').run(now() - JOB_DAYS - 1); await dropJobs(of, d.env); assert.deepEqual(await jobRows(HQ.id, KEY, d.env), [])
})
await test('nobody is waited for — `done`; no box or a box on hold — `needs: box`, at once and later; a job nobody knows; the same key with other words; an older caller, a silent one', async () => {
  const e = byName('nobody is waited for'), p = await start(), box = byName('no box, or a box on hold')
  // the look before it and the letter must not share a second: a look of that second counts as a later one
  for (const s = now(); now() === s;) await new Promise((ok) => setTimeout(ok, 20))
  assert.ok(['running', 'done'].includes((await p.post2(e.body)).body.state)); const b = await p.over('act90b1'); assert.deepEqual({ ...b, result: { ...b.result, sent: b.result.sent.map((x) => ({ ...x, at: 1798461600 })) } }, e.then.answer)
  await p.post2(); await p.over(); const n = p.post.taken.length, other = byName('the same key with other words'), two = await p.post2(other.body); assert.deepEqual([two.status, two.body.ok, two.body.error, p.post.taken.length], [other.status, false, other.answerHas.error, n])
  const none = byName('a job nobody knows'), un = await p.see('act000'); assert.deepEqual([un.status, un.body.error], [none.status, none.answerHas.error])
  const old = byName('an older HQ asks for a letter'), q = await start(); q.whose = () => ({ none: true }); const r = await q.post2(old.body); assert.deepEqual([r.status, r.body.error, q.post.taken.length, existsSync(q.file('act5511'))], [old.status, old.answerHas.error, 0, false]); assert.match(r.body.reason, /[а-я]/)
  q.whose = () => ({ silent: true }); assert.deepEqual([(await q.post2()).status, q.post.taken.length], [503, 0]); q.whose = () => ({ silent: true, there: true }); assert.equal((await q.post2()).status, 200); await q.over()
  for (const o of [{ name: false }, { hold: true }]) { const h = await start(o); const at = await h.post2(); assert.deepEqual([at.status, at.body, (await h.see()).body, h.post.taken.length], [200, box.answer, box.answer, 0]) }
  // the wrong input, by the name of its field
  for (const bad of [{ to: [] }, { to: [{ address: 'x' }] }, { to: Array.from({ length: 21 }, (_, i) => ({ address: `a${i}@b.example` })) }, { subject: 'A\r\nBcc: x@y.example' }, { text: ' ' }, { meaning: '' }, { language: 'Spanish' }, { language: null }]) assert.equal((await p.post2(THREE, { key: 'bad', input: { ...THREE.input, ...bad } })).body.error, 'bad_input')
})
await test('by address: refused, the line broken after the letter was given; `maybe` ends when a look sees that letter, and it never goes out again by itself', async () => {
  const p = await start({ knows: true }); p.post.state.by = { [LUCIA]: { do: 'break', seen: false }, [MARCOS]: { do: 'refuse' } }; await p.post2(); const b = await p.over(), e = no('one went, one may have gone, one did not')
  assert.deepEqual([b.state, b.result.sent.map((x) => x.address), b.result.maybe, b.result.failed], ['waiting', [PEDRO], e.result.maybe, e.result.failed]); assert.deepEqual([PEDRO, LUCIA, MARCOS].map(p.sentTo), [1, 1, 0])
  await p.look(); assert.equal((await p.see()).body.result.maybe.length, 1); p.post.appear(); await p.look(); const s = (await p.see()).body.result
  assert.deepEqual([s.maybe, s.sent.map((x) => x.address), s.sent[1].id !== null, p.sentTo(LUCIA)], [[], [PEDRO, LUCIA], true, 1]); assert.equal(s.sent[1].id, nameOf(boxOf(HQ.id, OWN), (await jobRows(HQ.id, KEY, p.env)).find((r) => r.address === LUCIA).letter))
  const none = await start(); none.post.state.by = { [MARCOS]: { do: 'refuse' } }; await none.post2(THREE, { input: { ...THREE.input, to: [{ address: MARCOS }] } }); const f = await none.over(); assert.deepEqual({ ...f }, no('not one of them took it'))
})
await test('🔒 the power goes off before and after each of three: every address gets one letter or `maybe`, and nobody gets two; the state not written first — two letters', async () => {
  const fall = async (p, where, n) => {
    let dead = false; p.cut = async (w) => { if (w === where && --n === 0) { dead = true; await new Promise(() => {}) } }; void p.post2(); for (let i = 0; !dead && i < 500; i++) await new Promise((ok) => setTimeout(ok, 5)); assert.ok(dead); p.cut = () => {}
    writeFileSync(p.file(), JSON.stringify({ ...JSON.parse(readFileSync(p.file(), 'utf8')), owner: 999_999_999 })); p.open2(); p.jobs.pump(); return p.over()
  }
  await Promise.all([1, 2, 3].flatMap((n) => [['before', false], ['after', false], ['after', true]].map(async ([where, slow]) => {
    const p = await start({ knows: true }), hit = [PEDRO, LUCIA, MARCOS][n - 1], what = `${where} ${n} ${slow}`; if (slow) p.post.state.by = { [hit]: { seen: false } }
    const { state, result } = await fall(p, where, n), maybe = where === 'before' || slow
    assert.deepEqual([state, result.maybe.map((x) => x.address), result.failed], ['waiting', maybe ? [hit] : [], []], what); assert.equal(result.sent.length, maybe ? 2 : 3, what)
    assert.deepEqual([PEDRO, LUCIA, MARCOS].map(p.sentTo), [PEDRO, LUCIA, MARCOS].map((a) => (a === hit && where === 'before' ? 0 : 1)), what)
  })))
  const forgets = (t) => ({ ...t, run: (ctx) => t.run({ ...ctx, keep: (k) => { if (!Object.values(k.to).some((x) => x.state === 'sending')) ctx.keep(k) } }) }), p = await start({ wrap: forgets }); p.post.state.slow = true
  await fall(p, 'after', 2); assert.equal(p.sentTo(LUCIA), 2, 'the negative must send two')
})
await test('stopped by the caller in the middle: what did not go does not go, each address in one list; the base falls silent and the password is gone: said, and nobody is told that nobody answered', async () => {
  const p = await start(); let go; p.cut = async (w) => { if (w === 'after' && !go) await new Promise((ok) => { go = ok }) }; void p.post2(); while (!go) await new Promise((ok) => setTimeout(ok, 5))
  p.jobs.stop(HQ.id, KEY); go(); await new Promise((ok) => setTimeout(ok, 150)); const { state, result } = (await p.see()).body; assert.deepEqual([state, p.post.taken.length, result.sent.map((x) => x.address), result.failed.map((x) => x.address)], ['cancelled', 1, [PEDRO], [LUCIA, MARCOS]])
  const q = await start(); await q.post2(); await q.over(); q.base.state.silent = true; const s = await q.see(); assert.deepEqual([s.status, s.body.error], [503, 'store_silent']); q.base.heal()
  q.post.state.shut = true; await q.post2(THREE, { key: 'k2' }); const f = await q.over('k2'); assert.deepEqual([f.state, f.needs, 'result' in f], ['failed', 'box', false])
  await q.vault(PASSWORD); q.post.state.shut = false; q.post.state.by = {}; let k = 0; q.cut = (w) => { if (w === 'after' && ++k === 1) q.post.state.shut = true }; await q.post2(THREE, { key: 'k3' }); const h = await q.over('k3'); assert.deepEqual([h.state, h.result.sent.length, h.result.failed.length], ['waiting', 1, 2])
  await q.shut({ value: '@lucia-muebles.example', name: 'Lucía' }); q.post.state.shut = false; await q.post2(THREE, { key: 'k4', input: { ...THREE.input, to: [{ address: LUCIA }, { address: 'no-reply@x.example' }, { address: PEDRO.toUpperCase() }, { address: PEDRO }] } }); const c = await q.over('k4'); assert.deepEqual([c.result.sent.map((x) => x.address), c.result.failed.map((x) => x.address)], [[PEDRO], [LUCIA, 'no-reply@x.example']])
})
await endAll()
console.log('===TEST_MAIL_LETTERS_OK===')
