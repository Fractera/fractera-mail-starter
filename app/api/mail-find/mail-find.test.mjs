// npm run test:mail-find — looking back (step 10.7), and one letter by the examples of the contract: the answers are those of `examples.json`, field by field. Every letter and address is made up.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import example from '../../../lib/mail/examples.json' with { type: 'json' }
import { numberIn } from '../../../lib/mail/names.mjs'
import { HQ, plainAnswer } from '../../../lib/mail/office.test-server.mjs'
import { letters, now, putBox, putClosed, putHeads, putJob, putTalks, setHold, setLetters } from '../../../lib/mail/store.mjs'
import { isJunk } from '../../../lib/mail/tell.mjs'
import { endAll, g, person, test } from '../../../lib/mail/world.test-kit.mjs'

process.env.TZ = 'UTC'
const byName = (name) => { const e = example.examples.find((x) => x.name === name); assert.ok(e, name); return structuredClone(e) }
const K = example.names.box, OF = { caller: HQ.id, box: K }, n = (x) => numberIn(K, x), ADDRESS = 'anna.example@gmail.com'
const past = byName('look back by thread and address'), one = byName('one letter with its text'), around = byName('the talk around a letter')

/** The talk of the examples: its rows as the looks have left them, its letters in the made-up Gmail under the very numbers. */
async function lay() {
  const p = await person({ box: { all: past.answer.letters.map((l) => ({ number: n(l.id), talk: n(l.thread), at: new Date(l.at * 1000), subject: 'Cómoda', text: l.id === one.query.id ? one.answer.letters[0].text : 'x', ...(l.mine ? { me: true, from: { address: ADDRESS }, to: l.to[0] } : { from: { name: l.from.name, address: l.from.address } }) })) } }), list = past.answer.letters
  p.post.imap.users[ADDRESS] = { password: p.post.state.password }
  await putBox(OF, { address: ADDRESS, account: { name: 'Анна', google: true, lang: 'ru', on: true, ...await p.home(), provider: 'Gmail', since: new Date(past.answer.since * 1000).toISOString().slice(0, 10) } }, p.env); await setHold(OF, false, p.env)
  await putJob(OF, { job: list[0].job, address: list[0].to[0], mid: 'm0', state: 'sent', at: list[0].at }, p.env)
  await putHeads(OF, list.map((l, i) => ({ letter: n(l.id), thread: n(l.thread), mid: `m${i}`, folder: '[Gmail]/All Mail', uid: i + 1, head: 'letter', mine: l.mine, spam: false, re: i > 0, at: l.at, got_at: now(), address: l.from.address, sent_to: l.to, proven: l.from.proven, job: l.job ?? null, answers: l.answers ?? null })), p.env)
  await setLetters(OF, ['kind', 'language', 'who', 'gist', 'term', 'amount', 'topic', 'state', 'request', 'urgent', 'sure', 'sorted_at', 'told_at'], list.map((l) => ({ letter: n(l.id), kind: l.kind, language: l.language, who: l.who, gist: l.gist, term: l.term, amount: l.amount, topic: l.topic, state: l.state, request: l.request, urgent: l.urgent, sure: l.sure, sorted_at: 5, told_at: 6 })), {}, p.env)
  await putTalks(OF, [{ thread: n(list[0].thread), at: list.at(-1).at, refs: null, touched: 1 }], p.env)
  return p
}

await test('looking back answers the very examples: by a talk and an address, by meaning before the vectors, for nothing', async () => {
  const p = await lay()
  for (const e of [past, byName('look back by meaning, before the vectors')]) assert.deepEqual(await p.find(e.body), { status: e.status, body: e.answer }, e.name)
  const none = byName('look back for nothing'), got = await p.find(none.body); assert.deepEqual([got.status, got.body.ok, got.body.error], [none.status, false, none.answerHas.error])
})
await test('one letter and the talk around it answer the very examples; a letter that is no more, an old name, the pause, a silent base', async () => {
  const p = await lay(), ask = (e) => p.letter(e.query.id, e.query)
  assert.deepEqual(await ask(one), { status: 200, body: one.answer })
  const { body } = await ask(around), { card, ...has } = around.answerHas; for (const [k, v] of Object.entries(has)) assert.deepEqual(body[k], v, k)
  // `who` and `address` of a card are the talk's own row, and no look has sorted this one
  assert.deepEqual([body.card.id, body.card.letter, body.letters.map((l) => l.id).sort()], [card.id, card.letter, around.lettersAre])
  const code = async (name, change = () => {}) => { const e = byName(name); await change(); const r = await ask(e); assert.deepEqual([r.status, r.body.ok, r.body.error], [e.status, false, e.answerHas.error], name); assert.ok(r.body.why.length > 5) }
  await code('a letter that is no more'); await code('an old name of a talk'); await code('the mail is on hold', () => setHold(OF, true, p.env))
  assert.equal((await p.find(past.body)).body.letters.length, 3, 'looking back needs no mailbox, so the pause does not stop it')
  await p.base.close(); await code('the base of the node is silent')
})

await test('a letter the lock closed and one with a value cut out answer the very examples', async () => {
  const shut = byName('one letter the lock closed'), cut = byName('one letter with a value cut out'), list = [shut.answer.record, cut.answerHas.record], words = ['Su código de acceso es 482913', cut.lettersHave[0].text.replace('[hidden]', 'Zorro42xk')]
  const p = await person({ box: { all: list.map((r, i) => ({ number: n(r.id), talk: n(r.thread), at: new Date(r.at * 1000), subject: 'x', text: words[i], from: { name: r.from.name, address: r.from.address } })) } }); p.post.imap.users[ADDRESS] = { password: p.post.state.password }
  await putBox(OF, { address: ADDRESS, account: { name: 'Анна', google: true, lang: 'ru', on: true, ...await p.home(), provider: 'Gmail', since: '2026-12-14' } }, p.env); await setHold(OF, false, p.env)
  await putHeads(OF, list.map((r, i) => ({ letter: n(r.id), thread: n(r.thread), mid: `x${i}`, folder: '[Gmail]/All Mail', uid: i + 1, head: 'letter', mine: false, spam: false, re: false, at: r.at, got_at: now(), address: r.from.address, sent_to: r.to, proven: true })), p.env)
  await setLetters(OF, ['kind', 'language', 'who', 'gist', 'topic', 'state', 'request', 'urgent', 'sure', 'sorted_at', 'told_at'], list.map((r) => ({ ...r, letter: n(r.id), sorted_at: 5, told_at: 6 })), {}, p.env)
  assert.deepEqual(await p.letter(shut.query.id, shut.query), { status: 200, body: shut.answer })
  const { status, body } = await p.letter(cut.query.id, cut.query); assert.equal(status, 200); for (const [k, v] of Object.entries(cut.answerHas)) assert.deepEqual(body[k], v, k); assert.deepEqual(body.letters.map(({ id, text }) => ({ id, text })), cut.lettersHave)
})
const at = (d, h) => `2026-12-${d}T${h}:00:00Z`, L = (id, address, talk, when, more = {}) => ({ id, from: { name: address.split('@')[0], address }, subject: id, text: `¿${id}?`, at: when, talk, ...more }), names = (r) => r.body.letters.map((l) => l.from.address.split('@')[0])
const BOX = { all: [L('a1', 'pedro@taller.example', 1, at(20, '09')), L('a2', 'pedro@taller.example', 1, at(20, '10'), { me: true, from: undefined, to: 'pedro@taller.example' }), L('a3', 'luz@taller.example', 1, at(20, '11')), L('b1', 'pedro@taller.example', 2, at(21, '09')), L('c1', 'news@shop.example', 3, at(22, '09'), { headers: { 'List-Unsubscribe': 'x' } }), L('d1', 'x@closed.example', 4, at(22, '10')), L('e1', 'ana@casa.example', 5, at(23, '09'))], spam: [L('s1', 'pedro@taller.example', 6, at(22, '11'))] }
await test('the latest of them, oldest first, `more` when there are older ones; from an address and to it; up to a moment; junk and a closed sender never, just as nobody is told of them', async () => {
  const p = await person({ box: structuredClone(BOX), answer: (i) => plainAnswer(i, (l) => (/shop/.test(l.address) ? { topic: 'mailings', state: 'noise' } : {})) }); await p.name(); await putClosed(HQ.id, { id: 'c0c0c0c0', kind: 'domain', value: '@closed.example', name: 'x', on: true, closedAt: now() }, p.env); await p.look()
  const P = 'Pedro@taller.example', all = await p.find({ threads: [g('1')], addresses: [P] })
  assert.deepEqual([names(all), all.body.more], [['pedro', 'anna.example', 'luz', 'pedro'], false]); assert.deepEqual(names(await p.find({ addresses: [P] })), ['pedro', 'anna.example', 'pedro'])
  const two = await p.find({ threads: [g('1')], limit: 2 }); assert.deepEqual([names(two), two.body.more], [['anna.example', 'luz'], true])
  assert.deepEqual(names(await p.find({ addresses: [P], until: Date.parse(at(20, '10')) / 1000 })), ['pedro', 'anna.example'])
  // an earlier letter of a talk has a record of its own; the person's own one that is of no matter is read by no model: its subject stands in it
  const [first, mine] = all.body.letters; assert.deepEqual([first.gist, first.topic, first.text, mine.who, mine.text], ['Просят ответить', 'work', 'pedro. Просят ответить.', 'pedro@taller.example', 'Вы для pedro@taller.example. a2.'])
  const rows = await letters({ caller: HQ.id, box: g('1').split('-')[0] }, {}, p.env), junk = rows.filter(isJunk); assert.equal(junk.length, 2)
  const every = await p.find({ threads: rows.map((r) => g(r.thread)), addresses: ['x@closed.example', ...rows.map((r) => r.address).filter(Boolean)] }); assert.deepEqual(every.body.letters.map((l) => l.id), rows.filter((r) => !isJunk(r)).map((r) => g(r.letter)))
  assert.deepEqual((await p.find({ threads: ['aaaaaa-1'] })).body.letters, [], 'a talk of another mailbox')
})
await test('a letter still owed is not given: `here` was silent, took nothing or refused it; what is never told, the own one that `whose` did not name, stays; once it is taken, it is given', async () => {
  const p = await person({ box: { all: [...structuredClone(BOX.all), L('o1', 'pedro@taller.example', 7, at(23, '10'), { me: true, from: undefined, to: 'pedro@taller.example' })] } }), q = { threads: [g('1')], addresses: ['pedro@taller.example'] }, of = { caller: HQ.id, box: g('1').split('-')[0] }
  let here = () => ({ silent: true }); p.whose = (b) => (b.do === 'whose' ? { said: { ok: true, ours: [], matters: [] } } : here(b)); await p.name()
  // sorted and owed at once: only then is it this rule that keeps the letter back
  const owed = async () => (await letters(of, { owed: 'told_at' }, p.env)).filter((r) => r.sorted_at).map((r) => r.address.split('@')[0]).sort()
  for (const [name, say] of [['silent', () => ({ silent: true })], ['nothing taken', () => ({ said: { ok: true, taken: [] } })], ['refused', (b) => ({ said: { ok: true, taken: [], refused: b.letters.map((l) => ({ id: l.id })) } })]]) {
    here = say; await p.look(); const r = await p.find({ ...q, limit: 3 })
    assert.ok((await owed()).includes('luz') && (await owed()).includes('pedro'), name); assert.deepEqual([names(r), r.body.more], [['anna.example', 'anna.example'], false], name)
  }
  await setLetters(of, ['refused_at'], (await letters(of, { owed: 'told_at' }, p.env)).map((r) => ({ letter: r.letter, refused_at: null })), {}, p.env)
  here = (b) => ({ said: { ok: true, taken: b.letters.map((l) => l.id) } }); await p.look()
  assert.deepEqual([await owed(), names(await p.find(q))], [[], ['pedro', 'anna.example', 'luz', 'pedro', 'anna.example']])
})
await test('a letter that is on its way to the caller is not given twice; whatever cannot be taken is named; another caller has no box here', async () => {
  const p = await person({ box: structuredClone(BOX) }); await p.name(); p.whose = () => ({ silent: true }); await p.look(); assert.deepEqual((await p.find({ threads: [g('1')] })).body.letters, [])
  for (const [bad, what] of [[{ threads: ['g1'] }, 'threads'], [{ threads: 'x' }, 'threads'], [{ addresses: ['pedro'] }, 'addresses'], [{ addresses: Array(51).fill('a@b.example') }, 'addresses'], [{ about: ' ' }, 'about'], [{ about: 'x', until: 'now' }, 'until'], [{ about: 'x', limit: 51 }, 'limit'], [{ about: 'x', limit: 0 }, 'limit']]) { const r = await p.find(bad); assert.deepEqual([r.status, r.body.why], [422, `это не подходит: ${what}`]) }
  assert.equal((await p.find({ about: 'x' }, { kind: 'element', id: 'other' })).status, 404)
})
await test('a letter keeps its language through `here`, the record of a card and looking back; closed, unread or said wrongly it is null, and nobody is asked anew', async () => {
  const p = await person({ box: { all: [L('ola', 'pedro@taller.example', 1, at(20, '09')), L('hello', 'ivan@dom.example', 2, at(20, '10')), L('code', 'bank@safe.example', 3, at(20, '11'), { text: 'Su código de acceso es 482913' }), L('odd', 'x@odd.example', 4, at(20, '12')), L('mine', 'x', 5, at(20, '13'), { me: true, from: undefined, to: 'ana@casa.example' })] }, answer: (i) => plainAnswer(i, (l) => ({ language: { ola: 'es', hello: 'ru', odd: 'Spanish' }[l.subject] })) }), told = []
  p.whose = (b) => { if (b.do === 'here') told.push(...b.letters); return { said: b.do === 'whose' ? { ok: true, ours: [] } : { ok: true, taken: b.letters.map((l) => l.id) } } }; await p.name(); await p.look(); const asked = p.mind.inputs.length; await p.look(); assert.equal(p.mind.inputs.length, asked)
  const by = (list) => Object.fromEntries(list.map((r) => [r.thread.split('-')[1], r.language])), want = { 1: 'es', 2: 'ru', 3: null, 4: null }
  assert.deepEqual([by(told), by((await p.list()).list.map((c) => c.record)), by((await p.find({ threads: [1, 2, 3, 4, 5].map((x) => g(String(x))) })).body.letters)], [want, { ...want, 5: null }, { ...want, 5: null }])
})
if (!process.argv.includes('--only')) {
  const SPOILS = [['threads.mjs', 'language: bare ? null : set.language, ', ''], ['tell.mjs', 'language: bare ? null : r.language', 'language: null']]
  const red = await Promise.all(SPOILS.map(([file, from, to]) => new Promise((ok) => {
    const hook = `import { registerHooks } from 'node:module'; registerHooks({ load(url, c, next) { const r = next(url, c); if (!url.endsWith('/lib/mail/${file}')) return r; const s = String(r.source), at = ${JSON.stringify(from)}; if (s.split(at).length !== 2) throw new Error('nothing to spoil'); return { ...r, source: s.replace(at, () => ${JSON.stringify(to)}) } } })`
    let out = ''; const c = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, fileURLToPath(import.meta.url), '--only', 'a letter keeps its language'], { windowsHide: true }); c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { out += d }); c.on('close', (code) => ok({ code, out }))
  })))
  await test('negative: the language forgotten where a letter is kept, or where its record is made — red', () => { for (const [i, r] of red.entries()) assert.ok(r.code !== 0 && r.out.includes('AssertionError'), `${SPOILS[i][0]}: ${r.out.slice(0, 900)}`) })
}
await endAll()
console.log('===TEST_MAIL_FIND_OK===')
process.exit(0)
