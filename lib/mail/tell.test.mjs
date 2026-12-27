// npm run test:mail-tell — a letter is told to whoever keeps the matters (step 10.5): `whose` before its words are fetched, `here` after the sorting. The bodies are those of `examples.json`, field by field. Every letter and address is made up.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import example from './examples.json' with { type: 'json' }
import { nameOf, numberIn, boxOf } from './names.mjs'
import { HQ, OWN, plainAnswer } from './office.test-server.mjs'
import { letters, putBox, putClosed, putHeads, putJob, putTalks, setLetters, now } from './store.mjs'
import { askWhose, callHand, recordOf, sumOf, tellHere } from './tell.mjs'
import { cutAt, endAll, g, person, test } from './world.test-kit.mjs'

const said = [], warn = console.warn
console.warn = (...a) => said.push(a.join(' '))
const byName = (name) => { const e = example.examples.find((x) => x.name === name); assert.ok(e, name); return structuredClone(e) }
const K = example.names.box, OF = { caller: HQ.id, box: K }, OK = { ok: true }
/** An answer of a caller that takes everything; `mine(letter)` — what stands in its matters. */
const takes = (mine = () => false) => (body) => ({ said: body.do === 'whose' ? { ...OK, ours: body.letters.filter(mine).map((l) => ({ id: l.id, by: 'thread' })), matters: [] } : { ...OK, taken: body.letters.map((l) => l.id) } })
const silent = () => ({ silent: true })
const calls = (p, what) => p.heard.filter((b) => b.do === what)
const told = (p) => calls(p, 'here').flatMap((b) => b.letters)
const rows = (p) => letters({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, {}, p.env)
const at = (d, h = '09:00') => `2026-12-${d}T${h}:00Z`
const L = (id, address, talk, when, more = {}) => ({ id, from: { name: address.split('@')[0], address }, subject: `Тема ${id}`, text: `Скажите про ${id}?`, at: when, talk, ...more })
const ME = { me: true, to: 'pedro@taller.example' }
const AD = { 'List-Unsubscribe': '<mailto:x@y.example>' }

/** The letters of an example stand in the base just as a look would have left them. */
async function lay(list, { record = false, jobs = [] } = {}) {
  const p = await person(), box = byName('whose: six letters of one look').body
  await putBox(OF, { address: 'anna.example@gmail.com', account: { name: 'Анна', google: true, lang: box.lang, on: true, imap: { host: 'x' }, since: '2026-12-01' } }, p.env)
  for (const j of jobs) await putJob(OF, { state: 'sent', at: 1, ...j }, p.env)
  const n = (x) => numberIn(K, x)
  await putHeads(OF, list.map((l, i) => ({ letter: n(l.id), thread: n(l.thread), mid: jobs.find((j) => j.letter === l.id)?.mid ?? `m${i}`, folder: 'All', uid: i + 1, head: 'letter', mine: l.mine, spam: l.spam === true, re: false, at: l.at, got_at: now(), address: l.from.address, sent_to: l.to, proven: l.from.proven, answers: l.answers ?? null })), p.env)
  await putTalks(OF, [...new Set(list.map((l) => l.thread))].map((t) => ({ thread: n(t), at: Math.max(...list.filter((l) => l.thread === t).map((l) => l.at)), refs: null, touched: 1 })), p.env)
  if (record) await setLetters(OF, ['kind', 'language', 'who', 'gist', 'term', 'amount', 'topic', 'state', 'request', 'urgent', 'sure', 'sorted_at'], list.map((l) => ({ letter: n(l.id), kind: l.kind, language: l.language, who: l.who, gist: l.gist, term: l.term, amount: l.amount, topic: l.topic ?? 'home', state: l.state ?? 'wait_them', request: l.request ?? false, urgent: l.urgent, sure: l.sure ?? true, sorted_at: 5 })), {}, p.env)
  return p
}

await test('`whose` sends the very bodies of the examples: six letters, a job and its answer, a tag, a sender nobody proved', async () => {
  for (const [name, jobs] of [['whose: six letters of one look'], ['whose: a letter this node sent, and its answer, in one call', [{ job: 'act7f3a0c1b2d', address: 'pedro@carpinteria-santana.example', mid: 'sent-1', letter: 'k7m2qa-1850001000000000001' }]], ['whose: an address with a tag'], ['whose: a sender whose server did not prove it']]) {
    const e = byName(name), p = await lay(e.body.letters, { jobs }), got = await askWhose(HQ.id, { env: p.env, hand: async (c, b) => { p.heard.push(b); return { said: e.answer } } })
    assert.deepEqual(p.heard, [e.body], name); assert.deepEqual([...got.ours].sort(), e.answer.ours.map((x) => [numberIn(K, x.id), x.asked ?? '']).sort(), name)
  }
})
await test('`here` sends the very bodies of the examples: four letters, a letter with a key; what was taken is owed no more, a second telling tells nothing', async () => {
  for (const name of ['here: four letters, all taken', 'here: a letter with a key or a code']) {
    const e = byName(name), jobs = e.body.letters.filter((l) => l.job).map((l) => ({ job: l.job, address: l.to[0], mid: 'sent-1', letter: l.id })), p = await lay(e.body.letters, { record: true, jobs }), ours = new Map(e.body.letters.map((l) => [numberIn(K, l.id), '']))
    const hand = async (c, b) => { p.heard.push(structuredClone(b)); return { said: b.do === 'whose' ? { ...OK, ours: [], matters: [] } : e.answer } }
    await askWhose(HQ.id, { env: p.env, hand }); p.heard.length = 0
    assert.deepEqual(await tellHere(HQ.id, { env: p.env, hand, ours }), { told: e.body.letters.length }); assert.deepEqual(p.heard, [e.body], name)
    assert.deepEqual([await tellHere(HQ.id, { env: p.env, hand, ours }), p.heard.length], [{ told: 0 }, 1])
  }
})
await test('one of two is refused: the other is taken, the refused one waits for its day and is told again; the hand is busy — all stays owed', async () => {
  const e = byName('here: one of two is refused'), good = e.body.letters.map((l) => ({ ...l, at: l.at ?? 1798463700 })), p = await lay(good, { record: true }), hand = async (c, b) => { p.heard.push(b); return { said: e.answer } }, o = { env: p.env, hand, ours: new Map() }
  const busy = { ...o, hand: async () => ({ silent: true }) }
  assert.deepEqual(await tellHere(HQ.id, busy), { told: 0, silent: true }); assert.deepEqual((await letters(OF, {}, p.env)).map((r) => r.told_at), [null, null])
  assert.deepEqual(await tellHere(HQ.id, o), { told: 1 }); const [a, b] = await letters(OF, {}, p.env); assert.ok(a.told_at && !b.told_at && b.refused_at)
  await tellHere(HQ.id, o); assert.equal(p.heard.length, 1)
  await setLetters(OF, ['refused_at'], [{ letter: b.letter, refused_at: now() - 86_401 }], {}, p.env)
  assert.deepEqual(await tellHere(HQ.id, { ...o, hand: (c, b) => takes()(b) }), { told: 1 }); assert.ok(!said.join().includes('@'))
})
await test('one bad letter among fifty: forty-nine are told, no other waits for it; fifty-six go in two calls, in the order of time', async () => {
  const p = await person({ box: { all: Array.from({ length: 56 }, (_, i) => L(`f${i}`, `p${i}@x.example`, 100 + i, new Date(Date.UTC(2026, 11, 20, 9, i)))) } }), bad = (l) => l.from.address === 'p7@x.example'
  p.whose = (b) => ({ said: b.do === 'whose' ? { ...OK, ours: [] } : { ...OK, taken: b.letters.filter((l) => !bad(l)).map((l) => l.id), refused: b.letters.filter(bad).map((l) => ({ id: l.id, why: 'bad' })) } })
  await p.name(); await p.look()
  assert.deepEqual([calls(p, 'whose').map((b) => b.letters.length), calls(p, 'here').map((b) => b.letters.length), (await rows(p)).filter((r) => !r.told_at).map((r) => r.address)], [[50, 6], [50, 6], ['p7@x.example']])
  assert.deepEqual(told(p).map((l) => l.at), told(p).map((l) => l.at).sort((a, b) => a - b))
  p.heard.length = 0; await p.look(); assert.deepEqual(p.heard, [])
})

const BOX = { all: [L('a1', 'pedro@taller.example', 1, at(20)), L('a2', OWN, 1, at(21), { ...ME, refs: ['a1'] }), L('a3', 'pedro@taller.example', 1, at(22), { refs: ['a2'] }), L('b1', OWN, 2, at(22, '10:00'), { me: true, to: 'casa@muebles.example' }), L('c1', 'luz@power.example', 3, at(23)), L('d1', 'news@shop.example', 4, at(23, '10:00'), { headers: AD }), L('e1', 'x@closed.example', 5, at(24))] }
const noise = (i) => plainAnswer(i, (l) => (/shop/.test(l.address) ? { topic: 'mailings', state: 'noise' } : {}))
const start = async (more = {}) => { const p = await person({ box: structuredClone(BOX), answer: noise, ...more }); await p.name(); await putClosed(HQ.id, { id: 'c0c0c0c0', kind: 'domain', value: '@closed.example', name: 'x', on: true, closedAt: now() }, p.env); return p }
const brief = (l) => [l.id, l.mine, l.from.address, l.topic]

await test('no matter named: every letter that came is told, an earlier one of a talk too; junk and own letters are closed without telling, a closed sender is nowhere', async () => {
  const p = await start(); p.whose = takes(); const fetched = () => p.post.state.lines.join('').match(/BODY\.PEEK\[(?!HEADER)[^\]]*\]/g)?.length ?? 0
  p.whose = (b) => { if (b.do === 'whose') assert.equal(fetched(), 0, 'words were fetched before `whose`'); return takes()(b) }
  await p.look()
  assert.deepEqual(calls(p, 'whose').flatMap((b) => b.letters).map((l) => [l.from.address, l.mine]), [['pedro@taller.example', false], [OWN, true], ['pedro@taller.example', false], [OWN, true], ['luz@power.example', false], ['news@shop.example', false]])
  assert.deepEqual(told(p).map((l) => [l.from.address, l.topic, l.guess]), [['pedro@taller.example', 'work', null], ['pedro@taller.example', 'work', null], ['luz@power.example', 'work', null]])
  assert.ok((await rows(p)).every((r) => r.told_at)); assert.ok(!JSON.stringify(p.heard).includes('closed.example')); assert.ok(fetched() > 0)
  for (const x of ['Тема', 'Скажите']) assert.ok(!JSON.stringify(calls(p, 'whose')).includes(x), 'a word of a letter in `whose`')
  p.heard.length = 0; await p.look(); assert.deepEqual(p.heard, [])
})
await test('a matter has the talk: every letter of it has a record of its own and is told in order, the card stays that of the last one', async () => {
  const p = await start(); p.answer = (i) => plainAnswer(i, (l) => ({ line: `Суть ${l.subject}` })); p.whose = takes((l) => l.thread === g('1')); await p.look()
  const mine = told(p).filter((l) => l.thread === g('1')), [c] = (await p.cards()).filter((x) => x.id === g('1'))
  assert.deepEqual(mine.map((l) => [l.mine, l.gist, l.state]), [[false, 'Суть Тема a1', 'wait_me'], [true, 'Суть Re: Тема a2'.replace('Re: ', ''), null], [false, 'Суть Тема a3', 'wait_me']])
  assert.match(mine[1].text, /^Вы для .+\. Суть Тема a2\.$/); assert.deepEqual([c.line, c.state, c.todo], ['Суть Тема a3', 'wait_me', undefined])
})
await test('a letter of a matter with the header of a mailing: it is thought about, it is no junk, and its sender stays', async () => {
  const p = await start(); p.whose = takes((l) => l.from.address === 'news@shop.example'); await p.look()
  const l = told(p).find((x) => x.from.address === 'news@shop.example'), r = (await rows(p)).find((x) => x.address === 'news@shop.example')
  assert.deepEqual([l.kind, l.state, l.gist, r.state], ['letter', 'know', 'Просят ответить', 'know']); assert.ok(p.mind.inputs.join().includes('news@shop.example'))
})
await test('a sender closed inside a matter: nothing more of theirs is told, whoever named it; closed before the letter was sorted, it goes to no model either', async () => {
  const p = await start(); p.whose = silent; await p.look(); p.whose = takes(() => true); p.heard.length = 0
  assert.equal((await p.shut({ value: 'pedro@taller.example' })).ok, true); const count = (await p.shut({}, 'GET')).list.find((c) => c.value === 'pedro@taller.example').count
  p.post.deliver(L('a4', 'pedro@taller.example', 1, at(24, '12:00'), { refs: ['a3'] })); await p.look()
  assert.equal(count, 3, 'two of theirs and one to them'); assert.ok(!/pedro@/.test(JSON.stringify([p.heard, p.mind.inputs])), 'a closed sender was told of'); assert.ok(told(p).some((l) => l.from.address === 'luz@power.example'))
  assert.ok(!(await rows(p)).some((r) => r.address === 'pedro@taller.example'))
  // sorted and told once, then closed: the next letter of the same talk is nowhere
  const q = await start(); q.whose = takes((l) => l.thread === g('1')); await q.look(); q.heard.length = 0; await q.shut({ value: '@taller.example' }); q.post.deliver(L('a4', 'pedro@taller.example', 1, at(24, '12:00'), { refs: ['a3'] })); await q.look(); assert.deepEqual(q.heard, [])
})
await test('the caller is off for a day: nothing is thought, said or lost; it comes back, and every letter is told once', async () => {
  const p = await start(); p.whose = silent
  for (let i = 0; i < 3; i++) assert.deepEqual(await p.look(), { came: i ? 0 : 7, asked: 0 })
  assert.deepEqual([p.mind.inputs, p.told, told(p), (await rows(p)).filter((r) => r.told_at || r.sorted_at).length, (await p.state()).state, (await p.state()).reasons], [[], [], [], 0, 'first_pass', []])
  p.whose = takes(); await p.look(); assert.equal(told(p).length, 3); assert.equal((await p.state()).state, 'working')
  // it is there for `whose` and gone for `here`: the letters are sorted once and told at the next look, and no word is said before that
  p.post.deliver(L('n1', 'mama@family.example', 9, new Date())); p.heard.length = 0; p.told.length = 0; p.whose = (b) => (b.do === 'whose' ? takes()(b) : silent())
  const n = p.mind.inputs.length; await p.look(); await p.look(); assert.deepEqual([p.mind.inputs.length - n, p.told, (await rows(p)).filter((r) => !r.told_at).length], [1, [], 1])
  p.whose = takes(); p.heard.length = 0; await p.look(); assert.deepEqual([p.mind.inputs.length - n, told(p).map((l) => l.from.address)], [1, ['mama@family.example']])
})
await test('an older caller, 404: the mail goes on as before, and nothing is owed to anybody', async () => {
  const p = await start(); await p.look(); assert.deepEqual([calls(p, 'whose').length, calls(p, 'here').length, (await rows(p)).filter((r) => !r.told_at).length, (await p.state()).state], [1, 0, 0, 'working'])
})
await test('the same letter twice, out of the spam into the box, is told once', async () => {
  const s = L('s1', 'lost@spam.example', 20, at(24, '13:00')), p = await start({ box: { ...structuredClone(BOX), spam: [s] } }); p.whose = takes(); await p.look(); p.post.deliver(structuredClone(s)); await p.look(); await p.look()
  assert.equal(calls(p, 'whose').flatMap((b) => b.letters).filter((l) => l.from.address === 'lost@spam.example').length, 1); assert.equal(told(p).filter((l) => l.from.address === 'lost@spam.example').length, 0)
})
await test('the power goes off around the answer: what was taken is told once more, never lost; `told_at` before the answer — a letter is lost', async () => {
  for (const where of ['after whose', 'after here']) {
    const p = await start(); p.whose = takes(); await assert.rejects(p.look({ cut: cutAt(where) })); assert.ok((await rows(p)).some((r) => !r.told_at)); await p.look()
    assert.deepEqual([[...new Set(told(p).map((l) => l.from.address))], (await rows(p)).filter((r) => !r.told_at).length], [['pedro@taller.example', 'luz@power.example'], 0], where)
  }
  // negative: a hand that writes the debt off as it is called, and then the power
  const p = await start(), of = { caller: HQ.id, box: boxOf(HQ.id, OWN) }, got = new Set()
  p.whose = async (b) => { if (b.do === 'here') { await setLetters(of, ['told_at'], b.letters.map((l) => ({ letter: numberIn(of.box, l.id), told_at: 1 })), {}, p.env); throw new Error('the power went off') } return takes()(b) }
  await assert.rejects(p.look()); p.whose = (b) => { if (b.do === 'here') for (const l of b.letters) got.add(l.id); return takes()(b) }; await p.look(); assert.equal(got.size, 0, 'nothing was lost: this check sees nothing')
})
await test('a letter that answers one a job sent: it is known by the number of that letter, and `job` stands on the sent one', async () => {
  const p = await start(), of = { caller: HQ.id, box: boxOf(HQ.id, OWN) }, { mid } = await (async () => { p.whose = silent; await p.look(); return (await rows(p)).find((r) => r.mine && r.sent_to.includes('casa@muebles.example')) })()
  await putJob(of, { job: 'act1', address: 'casa@muebles.example', mid, state: 'sent', at: now(), thread: '2' }, p.env)
  p.post.deliver(L('b2', 'casa@muebles.example', 2, at(25), { refs: ['b1'] })); p.heard.length = 0; p.whose = takes((l) => l.job || l.answers); await p.look()
  assert.deepEqual(told(p).filter((l) => l.thread === g('2')).map((l) => [l.job, l.answers]), [['act1', undefined], [undefined, { job: 'act1', address: 'casa@muebles.example' }]])
})
await test('the real call: the body, its key and its way; 404 is a page, 5xx and a line that breaks are silence, the node itself is nobody', async () => {
  const p = await person(), got = []
  let say = { status: 200, body: { ok: true, ours: [] } }
  const server = createServer((req, res) => { let text = ''; req.on('data', (c) => { text += c }).on('end', () => { got.push([req.method, req.url, req.headers['x-node-key'], JSON.parse(text)]); if (!say) return void res.destroy(); res.writeHead(say.status, { 'Content-Type': 'text/html' }).end(typeof say.body === 'string' ? say.body : JSON.stringify(say.body)) }) })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); p.mind.door = server.address().port
  const old = byName('an older HQ has no such door'), busy = byName('here: the hand is busy'), other = byName('another element calls'), body = byName('whose: the empty probe').body, call = () => callHand(HQ.id, body, p.env)
  assert.deepEqual(await call(), { said: say.body }); assert.deepEqual(got, [['POST', '/api/mail-letters', 'pair-key', body]])
  say = { status: old.status, body: old.answerText }; assert.deepEqual(await call(), { none: true })
  for (const x of [{ status: busy.status, body: busy.answer }, { status: other.status, body: other.answer }]) { say = x; assert.deepEqual(await call(), { silent: true, there: true }) }
  for (const x of [{ status: 200, body: '<html>' }, { status: 502, body: '<html>' }, null]) { say = x; assert.deepEqual(await call(), { silent: true }) }
  assert.deepEqual(await callHand('node', body, p.env), { none: true }); server.closeAllConnections(); server.close()
})
await test('🔒 «nobody to tell» is the word of the caller\'s own server alone: the core does not name the caller, calls it off or is gone, the caller sleeps — silence, and every letter stays owed; it wakes, and all is told', async () => {
  let say = [404, { ok: false, reason: 'no such element in the registry' }]
  const core = createServer((req, res) => { res.writeHead(say[0], { 'Content-Type': 'application/json' }).end(JSON.stringify(say[1])) }), hq = createServer((req, res) => { let t = ''; req.on('data', (c) => { t += c }).on('end', () => { const b = JSON.parse(t); res.writeHead(200).end(JSON.stringify(b.do === 'whose' ? { ok: true, ours: [] } : { ok: true, taken: b.letters.map((l) => l.id) })) }) })
  await Promise.all([core, hq].map((s) => new Promise((ok) => s.listen(0, '127.0.0.1', ok)))); const { port } = hq.address(), dead = createServer(); await new Promise((ok) => dead.listen(0, '127.0.0.1', ok)); const gone = dead.address().port; await new Promise((ok) => dead.close(ok))
  const p = await person({ box: { all: [L('a', 'x@y.example', 1, at(20))] } }); await p.name(); const env = { ...p.env, ARCHITECT_URL: `http://127.0.0.1:${core.address().port}` }
  // the addresses of neighbours are remembered for the life of a process, so each time it is asked under another name of the caller
  let n = 0; const look = () => { const who = `asleep${n++}`; return p.look({ hand: (_c, body) => callHand(who, body, env) }) }
  for (const x of [say, [200, { ok: false, reason: 'the element is off by the word of its person' }], [404, '<html>'], [200, { ok: true, to: 'x', port: gone, key: 'k' }]]) { say = x; const r = await look(); assert.deepEqual([r.asked, (await rows(p)).filter((l) => l.told_at === null).length], [0, 1], JSON.stringify(x)) }
  const none = { ...env, ARCHITECT_URL: '' }; assert.deepEqual(await callHand('asleep9', { do: 'whose', letters: [] }, none), { silent: true })
  say = [200, { ok: true, to: 'x', port, key: 'k' }]; await look(); assert.equal((await rows(p)).filter((l) => l.told_at === null).length, 0); for (const s of [core, hq]) { s.closeAllConnections(); s.close() }
})
await test('a sum is read as it was written, and nothing is made up', async () => {
  for (const [s, sum, currency] of [['180 €', 180, 'EUR'], ['1.200 €', 1200, 'EUR'], ['1.234,56 EUR', 1234.56, 'EUR'], ['12,50 €', 12.5, 'EUR'], ['$40', 40, null], ['US$40', 40, 'USD'], ['3 000 ₽', 3000, 'RUB'], ['100-200 €', null, 'EUR'], ['бесплатно', null, null], ['1,234.5 GBP', 1234.5, 'GBP']]) assert.deepEqual(sumOf(s), { sum, currency }, s)
})
console.warn = warn
await endAll()
console.log('===TEST_MAIL_TELL_OK===')
process.exit(0)
