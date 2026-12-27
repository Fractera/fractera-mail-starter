// npm run test:mail-letter — one correspondence opened (step 3.2), on a made-up box.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { ALL, HQ, SPAM } from '../../../lib/mail/office.test-server.mjs'
import { boxIn, nameOf, numberIn } from '../../../lib/mail/names.mjs'
import { setLetters } from '../../../lib/mail/store.mjs'
import { endAll, person, test, g } from '../../../lib/mail/world.test-kit.mjs'

const A = { name: 'Colegio Sur', address: 'secretaria@colegiosur.example' }, BANK = { name: 'Banco', address: 'avisos@banco.example' }
const said = []; for (const k of ['log', 'warn', 'error']) { const was = console[k]; console[k] = (...a) => { said.push(a.join(' ')); was(...a) } }
const kept = (p) => p.kept()
const talk = [
  ...Array.from({ length: 6 }, (_, i) => ({ id: `q${i}`, from: A, subject: 'Reunión', text: `Estimadas familias, TEXTOSECRETO ${i}`, at: `2026-12-20T1${i}:00:00Z`, talk: 255 })),
  { id: 'mine', me: true, to: A.address, refs: ['q5'], subject: 'Re: Reunión', text: 'Sí, vendremos.\n\nEl dom, 20 dic 2026, Colegio Sur <a@b.example> escribió:\n> Estimadas', at: '2026-12-21T09:00:00Z', talk: 255, file: 'dni.pdf' },
]

await test('the five newest, the newest first, mine among them, without the quote; no file is fetched, nothing becomes read, no word is kept or logged', async () => {
  const p = await person({ box: { all: talk } }); await p.name(); await p.look(); const before = p.post.picture(), from = p.post.state.lines.length
  const { status, body: b } = await p.open(255)
  assert.deepEqual([status, b.letters.map((l) => l.mine), b.letters[0].text, b.letters[0].files, b.letters[1].text, b.letters[1].from, b.letters[1].address, b.gmail === b.record.gmail && /#all\/[0-9a-f]{16}$/.test(b.gmail)], [200, [true, false, false, false, false], 'Sí, vendremos.', ['dni.pdf'], 'Estimadas familias, TEXTOSECRETO 5', A.name, A.address, true])
  assert.deepEqual([b.letters[1].at, b.letters[1].cut, b.letters[1].spam, b.card.id, b.card.letters], [Date.parse('2026-12-20T15:00:00Z') / 1000, false, false, g('255'), 7])
  assert.equal(p.post.picture(), before); assert.ok(!/BODY(\.PEEK)?\[2/i.test(p.post.state.lines.slice(from).join('')), 'the attached file was asked for')
  assert.ok(!kept(p).includes('TEXTOSECRETO')); assert.ok(!said.join('\n').includes('TEXTOSECRETO'))
})
await test('a letter with 27 KB of styles before its first word has its words, in the door and for the sorting; a long one is cut and says so', async () => {
  const css = '.x{color:red;margin:0 auto}'.repeat(1000)
  const p = await person({ box: { all: [{ from: A, subject: 'Factura', html: `<html><head><style>${css}</style></head><body><p>Son 38,20 &euro;, ¿lo paga hoy?</p></body></html>`, at: '2026-12-20T10:00:00Z', talk: 1 }, { from: A, subject: 'Largo', text: 'Слово '.repeat(1500), at: '2026-12-20T11:00:00Z', talk: 2 }, { from: A, subject: 'Огромное', text: 'Слово '.repeat(9000), at: '2026-12-20T12:00:00Z', talk: 3 }] } })
  await p.name(); await p.look()
  assert.ok(p.mind.inputs.join('\n').includes('38,20 €'), 'the sorting saw no words')
  const [a, b, c] = [(await p.open(1)).body.letters[0], (await p.open(2)).body.letters[0], (await p.open(3)).body.letters[0]]
  assert.deepEqual([a.text, a.cut, b.text.length, b.cut, c.text.length, c.cut], ['Son 38,20 €, ¿lo paga hoy?', false, 6000, true, 6000, true])
})
await test('a closed sender: 403 with the reason, the subject and the text never asked for — closed before, or closed after the card was made', async () => {
  const p = await person({ box: { all: [{ from: BANK, subject: 'SALDO', text: 'SALDO 99', at: '2026-12-20T10:00:00Z', talk: 1 }, { from: A, subject: 'x', text: '¿?', at: '2026-12-20T10:00:00Z', talk: 2 }, { from: { address: 'other@shut.example' }, subject: 'x', text: 'CERRADO', at: '2026-12-20T11:00:00Z', talk: 2 }] } })
  await p.name(); await p.look(); const shut = await p.last(1); await p.shut({ value: '@banco.example', name: 'Мой банк' }); const from = p.post.state.lines.length
  const r = await p.letter(shut); assert.deepEqual([r.status, r.body.error, r.body.why], [403, 'closed', 'Есть письмо, читать его вы запретили'])
  assert.ok(!/ENVELOPE|BODYSTRUCTURE|BODY\.PEEK\[1|BODY\[1|BODY\.PEEK\[TEXT/i.test(p.post.state.lines.slice(from).join('')), 'more than a head was asked for')
  // a talk with one closed voice in it: the others are shown, that one is not
  await p.cards(); await p.shut({ value: 'nobody@else.example' }); const w = await p.open(2); assert.equal(w.body.letters.length, 2)
  await p.shut({ value: '@shut.example' }); const after = await p.open(2); assert.ok(!JSON.stringify(after.body).includes('CERRADO'))
})
await test('a talk older than the box is opened with no card kept; an id that is none, another caller, a box that is off, a wrong password, a silent server — each its own refusal', async () => {
  const p = await person({ box: { all: [{ from: A, subject: 'Старое', text: 'Давнее письмо', at: '2026-11-02T10:00:00Z', talk: 77, number: '7700' }, { from: A, subject: 'x', text: '¿?', at: '2026-12-20T10:00:00Z', talk: 2 }] } }); await p.name(); await p.look()
  const old = (await p.letter(g('7700'), { talk: '1' })).body; assert.deepEqual([old.record.thread, old.record.who, old.record.gist, old.record.topic, old.record.from.proven], [g('77'), A.name, null, null, null]); assert.deepEqual([old.letters[0].text, old.card.state, old.card.topic, old.card.line, old.card.who, (await p.cards()).length], ['Давнее письмо', null, null, 'Старое', A.name, 1])
  const code = async (r) => { const x = await r; assert.ok(x.body.why?.length > 10 || x.body.error === 'bad_input'); return [x.status, x.body.error] }
  assert.deepEqual([await code(p.open(999)), await code(p.letter('g1850001')), await code(p.letter(g('1'), { talk: 'x' })), await code(p.letter('aaaaaa-1')), await code(p.open(2, { kind: 'element', id: 'other' }))], [[404, 'gone'], [422, 'bad_input'], [422, 'bad_input'], [404, 'gone'], [404, 'no_box']])
  p.post.change('another'); assert.deepEqual(await code(p.open(2)), [412, 'no_password']); const lines = p.post.state.opened
  assert.deepEqual(await code(p.open(2)), [412, 'no_password']); assert.equal(p.post.state.opened, lines, 'a refused password was tried again')
  await p.set({ on: false }); assert.deepEqual(await code(p.open(2)), [412, 'off'])
  const q = await person({ box: { all: [{ from: A, subject: 'x', text: '¿?', at: '2026-12-20T10:00:00Z', talk: 2 }] } }); await q.name(); await q.look(); await q.post.close(); assert.deepEqual(await code(q.open(2)), [503, 'server_silent'])
})
await test('a server that is not Gmail: the letter opens, and there is no address in Gmail; moved by its person to another folder it is found, in the bin it is gone', async () => {
  const p = await person({ box: { gmail: false, inbox: [{ id: 'i', from: A, subject: 'x', text: 'Son 70 €', at: '2026-12-20T12:00:00Z' }] } }); await p.name(); await p.look()
  const [c] = await p.cards(), id = nameOf(boxIn(c.id), c.mails[0].n), open = async (more) => { const r = await p.letter(id, more); return [r.status, r.body.letters?.[0].text ?? r.body.error, r.body.gmail, r.body.card?.id] }
  assert.deepEqual([await open(), await open({ talk: '1' }), (await p.letter(c.id)).body.error], [[200, 'Son 70 €', null, undefined], [200, 'Son 70 €', null, c.id], 'gone'])
  for (const [from, to, want] of [['INBOX', 'Archivo', [[200, 'Son 70 €', null, undefined], [200, 'Son 70 €', null, c.id]]], ['Archivo', 'Trash', [[404, 'gone', undefined, undefined], [404, 'gone', undefined, undefined]]]]) { await p.post.make(to); p.post.move(from, to); assert.deepEqual([await open(), await open({ talk: '1' })], want, to) }
})
await test('Gmail: one letter of a talk alone, an earlier one too; moved to the spam it is found by its number and says so, deleted it is `gone`, and from that second its row too', async () => {
  const p = await person({ box: { all: talk } }); await p.name(); await p.look(); const [c] = await p.cards(), id = nameOf(boxIn(c.id), c.mails[2].n), { status, body: b } = await p.letter(id)
  assert.deepEqual([status, Object.keys(b), b.letters.map((l) => l.id), b.letters[0].text, b.record.id, b.record.thread, b.gmail === b.record.gmail], [200, ['ok', 'record', 'letters', 'gmail'], [id], 'Estimadas familias, TEXTOSECRETO 2', id, c.id, true])
  p.post.move(ALL, SPAM, 2); const moved = (await p.letter(id, { talk: '1' })).body; assert.deepEqual([(await p.letter(id)).body.letters[0].spam, moved.record.spam, moved.letters.length, moved.card.id], [true, true, 5, c.id])
  p.post.drop(SPAM); assert.deepEqual([(await p.letter(id)).body.error, (await p.letter(id, { talk: '1' })).status, (await p.find({ threads: [c.id] })).body.letters.some((l) => l.id === id)], ['gone', 404, false])
})
await test('a letter with a key or a code gives no word at any door, alone or in its talk, to a screen or to a thought: who and when, and the way to Gmail; its text is not even asked for', async () => {
  const MARK = 'MARKWORD', say = (l) => ({ from: A, subject: 'Reunión', ...l })
  for (const gmail of [true, false]) {
    const letters = [say({ id: 'one', text: '¿Vendrán ustedes?', at: '2026-12-20T10:00:00Z', talk: 5 }), say({ id: 'key', subject: `${MARK} 1`, text: `Su clave: ${MARK} 2`, plain: true, file: `${MARK}3.pdf`, at: '2026-12-20T11:00:00Z', talk: 5, refs: ['one'] })]
    const p = await person({ box: { gmail, [gmail ? 'all' : 'inbox']: letters } }); await p.name(); await p.look()
    const [c] = await p.cards(), [one, key] = c.mails.map((x) => nameOf(boxIn(c.id), x.n)), of = { caller: HQ.id, box: boxIn(c.id) }
    // the negative, by the same doors: an ordinary letter gives its words, so the word is truly looked for where it would stand
    const doors = async () => { const from = p.mind.asks.length + p.mind.drafts.length; p.think = () => ({ do: 'tell', letters: [1], answer: '', find: 'clave', words: '' }); p.write = () => ({ language: 'es', text: 'Sí', meaning: 'Да', day: '', lines: [], ask: '' }); return { alone: await p.letter(key), talk: await p.letter(one, { talk: '1' }), ask: await p.ask('Что написала школа?', { threads: [c.id] }), day: await p.ask('Что написала школа?'), draft: await p.draft(c.id, 'да'), list: await p.list(), find: await p.find({ threads: [c.id] }), thoughts: [...p.mind.asks, ...p.mind.drafts].slice(from).length ? [p.mind.asks, p.mind.drafts] : null } }
    const open = await doors(); for (const k of ['alone', 'talk', 'draft', 'list', 'thoughts']) assert.ok(JSON.stringify(open[k]).includes(MARK), `${k}: the mark is not there to be hidden`)
    // the first part of the plan has no lock that names such a letter by its text: the kind is put into the base itself
    await setLetters(of, ['kind'], [{ letter: numberIn(boxIn(c.id), key), kind: 'access' }], {}, p.env); p.mind.asks.length = p.mind.drafts.length = 0
    const lines = p.post.state.lines.length, shut = await doors(), row = (b) => b.letters.find((l) => l.id === key)
    for (const [k, v] of Object.entries(shut)) assert.ok(!JSON.stringify(v).includes(MARK), `${k} gives a word`)
    assert.ok(JSON.stringify(shut.thoughts).includes('it is not shown'), 'the thought does not know that a letter came')
    for (const { status, body: b } of [shut.alone, shut.talk]) assert.deepEqual([status, row(b)], [200, { id: key, mine: false, from: A.name, address: A.address, at: Date.parse('2026-12-20T11:00:00Z') / 1000, text: null, cut: false, files: [], spam: false }])
    const { record: r, gmail: way } = shut.alone.body; assert.deepEqual([r.kind, r.who, r.gist, r.text, r.topic, r.at, way === r.gmail, Boolean(way)], ['access', A.name, null, null, null, row(shut.alone.body).at, true, gmail])
    assert.equal(shut.talk.body.letters.find((l) => l.id === one).text, '¿Vendrán ustedes?')
    const asked = p.post.state.lines.slice(lines).join(''), uid = c.mails[1].u; assert.ok(!new RegExp(`UID FETCH ${uid} [^\\r]*BODY(\\.PEEK)?\\[(1|TEXT)`, 'i').test(asked), 'its text was asked for')
  }
})
const M = 'MARKWORD', KEYS = { name: 'Portal', address: 'no-reply@portal.example' }, ROBOT = { 'Auto-Submitted': 'auto-generated' }
/** The same letter, with a code and without one: the word is truly looked for where it would stand. */
const coded = (code, l = {}) => ({ from: KEYS, headers: ROBOT, subject: `${M} aviso`, text: code ? `${M}. Su código es 482913` : `${M}. ¿Vendrán ustedes?`, file: `${M}.pdf`, ...l })
await test('🔒 the lock stands above the rule of the person: a code from a sender they have a rule for is `access`; the rule puts its label, and no word of the letter stands in a table, a statement, a card, a record, a call to the caller or a thought', async () => {
  for (const code of [false, true]) {
    const p = await person({ box: { all: [{ from: KEYS, headers: ROBOT, subject: 'Hola', text: '¿Vendrán?', at: '2026-12-20T10:00:00Z', talk: 1 }] } }); p.whose = (b) => (b.do === 'whose' ? { said: { ok: true, ours: [], matters: [] } } : { said: { ok: true, taken: b.letters.map((l) => l.id) } })
    await p.name(); await p.look(); await p.fix({ id: g('1'), topic: 'home', state: 'act', remember: 'sender' }); p.heard.length = p.mind.asks.length = p.mind.inputs.length = 0; const from = p.base.said.length
    p.post.deliver(coded(code, { at: new Date(), talk: 2 })); await p.look(); const c = (await p.cards()).find((x) => x.id === g('2')), [told] = p.heard.filter((x) => x.do === 'here').flatMap((x) => x.letters)
    const found = [p.kept(), p.base.said.slice(from), await p.list(), await p.day(), p.heard, (await p.find({ addresses: [KEYS.address] })).body, p.mind.inputs].map((x) => JSON.stringify(x).includes(M))
    assert.deepEqual([c.code, c.line, told.kind, told.gist === null && told.text === null, told.who, c.topic], code ? [true, null, 'access', true, KEYS.name, 'home'] : [undefined, 'Просят ответить', 'letter', false, KEYS.name, 'home'])
    assert.deepEqual(found, Array(7).fill(!code)); assert.ok(p.post.labelsOf(2).some((l) => l.startsWith('Почта узла/Дом')), JSON.stringify(p.post.labelsOf(2)))
  }
})
await test('🔒 a letter with no row in the base is judged the minute it is opened: older than the box, alone and in its talk, asked about, found by a question, drafted: no word of it, `access`, and the way to Gmail', async () => {
  for (const code of [false, true]) {
    const old = [{ id: 'q', from: A, subject: 'Reunión', text: '¿Pueden venir?', at: '2026-11-02T10:00:00Z', talk: 77, number: '7700' }, coded(code, { from: { ...KEYS, address: 'avisos@portal.example' }, refs: ['q'], at: '2026-11-02T11:00:00Z', talk: 77, number: '7701' })]
    const p = await person({ box: { all: [...old, { from: A, subject: 'Otra', text: '¿?', at: '2026-12-20T10:00:00Z', talk: 2 }] } }); await p.name(); await p.look(); p.write = () => ({ language: 'es', text: 'Sí', meaning: 'Да', day: '', lines: [], ask: '' })
    const thoughts = async (f) => { p.mind.asks.length = p.mind.drafts.length = 0; const r = await f(); return [r, structuredClone([p.mind.asks, p.mind.drafts])] }
    const alone = await p.letter(g('7701')), talk = await p.letter(g('7700'), { talk: '1' }); p.think = () => ({ do: 'tell', letters: [1], answer: '', find: '', words: '' }); const matter = await thoughts(() => p.ask('Что там?', { threads: [g('77')] }))
    let n = 0; p.think = () => (n++ ? { do: 'tell', letters: [1], answer: '', find: '', words: '' } : { do: 'tell', letters: [], answer: '', find: 'aviso', words: '' }); const found = await thoughts(() => p.ask('Что писал портал?')), draft = await thoughts(() => p.draft('77', 'да'))
    const row = (r) => r.body.letters.find((l) => l.id === g('7701')); assert.deepEqual([alone.status, alone.body.record.kind, row(alone).text === null, row(alone).files.length, row(talk).text === null, talk.body.letters.find((l) => l.id === g('7700')).text, alone.body.gmail === alone.body.record.gmail && Boolean(alone.body.gmail), alone.body.record.who], code ? [200, 'access', true, 0, true, '¿Pueden venir?', true, KEYS.name] : [200, 'letter', false, 1, false, '¿Pueden venir?', true, KEYS.name])
    assert.ok(found[1][0].length === 2 && matter[1][0].length > 0, 'no thought was asked'); assert.equal(draft[0].status, 200); assert.deepEqual([alone, talk, matter, found, draft[0], draft[1]].map((x) => JSON.stringify(x).includes(M)), Array(6).fill(!code)); assert.ok(!JSON.stringify([p.kept(), said]).includes(M))
  }
})
await endAll()
console.log('===TEST_MAIL_LETTER_OK===')
process.exit(0)
