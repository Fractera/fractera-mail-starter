// npm run test:mail-sweep — THE WORDS OF A LETTER STAND NOWHERE (step 10.8). Made-up words that occur nowhere else are laid into letters and then looked for in every column of every table, every statement, every file of the element, every line of the log,
// every request that left it and every answer of the doors that open no letter — as they are, in base64 and in hex. They may stand in the input of the pack that reads the letter and nowhere else; the words of a letter that a job sent — nowhere at all.
// What is kept on purpose is named here too: the name of an attached file, one line of a mailing. The negative: the word put into a column, a file, a line of the log, a request — each is found by its place.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, relative } from 'node:path'
import { createJobs } from '../jobs/jobs.mjs'
import { mailTool } from './letters.mjs'
import { beside, isLocked, locked, RULES } from './lock.mjs'
import { HQ, lettersOf } from './office.test-server.mjs'
import { replyTool } from './send.mjs'
import { think } from './think.mjs'
import { cutAt, endAll, g, person, test } from './world.test-kit.mjs'

const log = [], requests = [], put = (...a) => log.push(a.map((x) => (x instanceof Error ? `${x.stack} ${JSON.stringify(x)}` : typeof x === 'string' ? x : JSON.stringify(x))).join(' '))
const say = console.log; for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = (...a) => { put(...a); if (k === 'log' && /^(?:ok|===)/.test(String(a[0]))) say(...a) }
const net = globalThis.fetch; globalThis.fetch = (url, o = {}) => { requests.push({ url: String(url), text: `${url} ${JSON.stringify(o.headers ?? {})} ${o.body ?? ''}` }); return net(url, o) }

/** A word as it is, whatever its letters' size, and as it looks inside base64 (it may begin at any of three places) and hex. */
const formsOf = (word) => [(t) => t.toLowerCase().includes(word.toLowerCase()), ...[0, 1, 2].map((n) => { const x = Buffer.from('\0'.repeat(n) + word).toString('base64').replace(/=+$/, '').slice(n ? n + 1 : 0, -1); return (t) => t.includes(x) }), (t) => t.toLowerCase().includes(Buffer.from(word).toString('hex'))]
const filesIn = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(join(dir, e.name)) : [join(dir, e.name)]))
/** Where this word stands. @returns {string[]} the places by name, each once */
function places(p, word, answers = {}) {
  const has = (t) => formsOf(word).some((f) => f(t)), out = new Set(), at = (place, t) => { if (has(String(t ?? ''))) out.add(place) }
  for (const { name } of p.base.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) for (const row of p.base.db.prepare(`SELECT * FROM ${name}`).all()) for (const [c, v] of Object.entries(row)) at(`table ${name}.${c}`, v)
  for (const s of p.base.said) at('statement', JSON.stringify(s))
  for (const v of p.base.vectors.values()) at('vectors', v.text)
  for (const f of filesIn(p.dir)) at(`file ${relative(p.dir, f)}`, readFileSync(f, 'latin1'))
  for (const l of log) at('log', l)
  for (const r of requests) if (!r.url.startsWith(p.env.REMOTE_DATA_URL)) at(`request ${/"pack":"([^"]+)"/.exec(r.text)?.[1] ?? new URL(r.url).pathname}`, r.text)
  at('line to the mailbox', p.post.state.lines.join(''))
  for (const [k, v] of Object.entries(answers)) at(`door ${k}`, JSON.stringify(v))
  return [...out].sort()
}
/** The caller's own server, over the wire: it takes everything; `silent` — it does not answer. */
async function callerOf(p) {
  const hand = { silent: false, told: 0 }, server = createServer((req, res) => { let t = ''; req.on('data', (c) => { t += c }).on('end', () => { if (hand.silent) return void res.destroy(); hand.told++; const b = JSON.parse(t || '{}'); res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, ours: [], matters: [], taken: (b.letters ?? []).map((l) => l.id) })) }) })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); server.unref(); p.mind.door = server.address().port
  return hand
}
const look = (p, more = {}) => p.look({ hand: undefined, tell: undefined, ...more }).catch((e) => { put(e); return e })
const doors = async (p) => ({ mailbox: await p.state(), threads: await p.list(), day: await p.day(), topics: await p.topics(), rules: await p.rules('GET'), find: await p.find({ addresses: [A.address] }), group: await p.group('asked') })

const A = { name: 'Colegio Sur', address: 'secretaria@colegiosur.example' }, BANK = { name: 'Banco', address: 'avisos@banco.example' }, SHOP = { name: 'Tienda', address: 'news@tienda.example' }, KEYS = { name: 'Portal', address: 'no-reply@portal.example' }
const W = { text: 'Zorblatt', subject: 'Quixtrel', tail: 'Vemblode', file: 'Yompligar', inside: 'SECRETFILE', shut: 'Krazzimut', code: 'Plofendor', ad: 'Wubbertax', later: 'Dronkimel' }
const BOX = [
  { id: 'a', from: A, subject: `${W.subject} reunión`, text: `${W.text} ¿vendrán el martes?\n\nEl dom, 20 dic 2026, Ana <ana@x.example> escribió:\n> ${W.tail}`, file: `${W.file}.pdf`, at: '2026-12-20T10:00:00Z', talk: 1 },
  { id: 'b', from: BANK, subject: W.shut, text: `${W.shut} ¿?`, at: '2026-12-20T11:00:00Z', talk: 2 },
  { id: 'c', from: KEYS, subject: `${W.code}: su código`, text: `${W.code}. Su código es 482913`, headers: { 'Auto-Submitted': 'auto-generated' }, at: '2026-12-20T12:00:00Z', talk: 3 },
]
/** Where the name of a file may stand: on the card, and in what the two thoughts of the sorting read. */
const KEPT = new Set(['request mail-gate', 'request mail-route', 'table mail_letters.files', 'statement', 'door threads', 'door day', 'door group', 'door find', 'request /api/mail-letters'])

await test('a first look cut twice, one with a silent caller, one with a silent base, an answer, a sender closed after: the words stand in the inputs of the sorting alone, those of an advertisement in that of the entry; the tail, the inside of a file, a closed sender and a code — nowhere', async () => {
  requests.length = log.length = 0
  const p = await person({ box: { all: BOX } }), hand = await callerOf(p); await p.shut({ value: BANK.address, name: 'Мой банк' }); await p.name()
  for (const where of ['before the mark', 'after the answer']) assert.match(String((await look(p, { cut: cutAt(where) })).message), /power/, where)
  p.base.state.silent = true; assert.equal((await look(p)).code, 'store_silent'); p.base.heal()
  hand.silent = true; await look(p); hand.silent = false; await look(p)
  p.post.deliver({ id: 'a2', from: A, refs: ['a'], subject: `Re: ${W.subject} reunión`, text: `${W.later} ¿a las nueve?`, at: new Date(), talk: 1 })
  p.post.deliver({ id: 'd', from: SHOP, subject: 'Rebajas', text: `${W.ad} 20 %`, headers: { 'List-Unsubscribe': '<mailto:x@y.example>' }, at: new Date(Date.now() + 5000), talk: 4 }); await look(p)
  assert.ok(hand.told > 1 && p.mind.inputs.length > 1); const cards = await p.cards(); assert.equal(cards.length, 3)
  const all = async () => { const answers = await doors(p); return Object.fromEntries(Object.entries(W).map(([k, w]) => [k, places(p, w, answers)])) }, first = await all(), only = ['request mail-gate', 'request mail-route']
  const { file, ...words } = first; assert.deepEqual(words, { text: only, subject: only, tail: [], inside: [], shut: [], code: [], ad: ['request mail-gate'], later: only })
  assert.ok(file.includes('table mail_letters.files') && file.every((x) => KEPT.has(x)), `the name of a file stands in ${file}`)
  // opened by its person, asked about and answered: the words go into these thoughts and stay nowhere
  assert.ok(JSON.stringify((await p.open(1)).body).includes(W.text)); p.think = () => ({ do: 'tell', letters: [1], answer: '', find: '', words: '' }); await p.ask('Что хочет школа?', { threads: [g('1')] })
  p.write = () => ({ language: 'es', text: 'Sí', meaning: 'Да', day: '', lines: [], ask: '' }); await p.draft('1', 'да'); await p.ads()
  await p.shut({ value: A.address }); await look(p); assert.equal((await p.cards()).some((c) => c.address === A.address), false)
  const then = await all(), may = new Set([...only, 'request mail-ask', 'request mail-draft']); for (const k of ['text', 'subject', 'later']) assert.ok(then[k].length && then[k].every((x) => may.has(x)), `${k}: ${then[k]}`)
  assert.deepEqual([then.tail, then.inside, then.shut, then.code, then.ad], [[], [], [], [], ['request mail-gate', 'request mail-offers']]); assert.ok(!then.file.includes('table mail_letters.files'), 'a closed sender left the name of a file')

  // the negative: this very search sees the word wherever it is put, also when it is hidden in base64
  const were = places(p, W.tail); p.base.db.prepare("UPDATE mail_letters SET about = ? WHERE letter = (SELECT letter FROM mail_letters LIMIT 1)").run(`x ${W.tail}`); writeFileSync(join(p.dir, 'left.json'), Buffer.from(`ab${W.tail} and more`).toString('base64')); console.warn(`[mail] ${W.tail}`)
  await fetch(`${p.env.ARCHITECT_URL}/api/somewhere`, { method: 'POST', body: W.tail }).catch(() => {}); assert.deepEqual([were, places(p, W.tail, { state: { x: W.tail } })], [[], ['door state', 'file left.json', 'log', 'request /api/somewhere', 'table mail_letters.about']])
})

await test('a letter sent by the word `mail` — one taken, one refused, one broken on the line — and a reply by `mail-reply`: the words are in the letters that went and nowhere else, and no model reads them when a look finds them', async () => {
  requests.length = log.length = 0
  const T = { text: 'Glimforne', subject: 'Brastelow', reply: 'Snorvexil' }, [PEDRO, LUCIA, MARCOS] = ['pedro@taller.example', 'lucia@muebles.example', 'marcos@madera.example']
  const p = await person({ box: { smtp: true, all: [{ id: 'q', from: A, subject: 'Reunión', text: '¿Vendrán?', at: '2026-12-20T10:00:00Z', talk: 1 }] } }); await callerOf(p); await p.name({ name: 'Анна' }); await look(p)
  const dir = join(p.dir, 'jobs'), jobs = createJobs({ dir, log: put, tools: { mail: mailTool({ env: p.env, again: [10, 10] }), 'mail-reply': replyTool({ env: p.env, again: [10, 10] }) } }), take = (tool, key, input) => jobs.take(HQ.id, { tool, key, lang: 'ru', answers: tool === 'mail', input })
  const over = async (key) => { for (let i = 0; i < 1500; i++) { const { body } = await jobs.see(HQ.id, key); if (!['queued', 'running'].includes(body.state)) return body; await new Promise((ok) => setTimeout(ok, 10)) } throw new Error('it never came') }
  p.post.state.by = { [LUCIA]: { do: 'refuse' }, [MARCOS]: { do: 'break', seen: false } }
  await take('mail', 'one', { to: [PEDRO, LUCIA, MARCOS].map((address) => ({ address })), subject: `${T.subject} cómoda`, text: `${T.text}: ¿cuánto cuesta?`, meaning: 'Спрашиваем цену' }); const b = await over('one')
  assert.deepEqual([b.state, b.result.sent.length, b.result.failed.length, b.result.maybe.length], ['waiting', 1, 1, 1]); p.post.state.by = {}
  await take('mail-reply', 'two', { thread: g('1'), to: [{ address: A.address }], subject: 'Re: Reunión', text: `${T.reply}: iremos dos` }); assert.equal((await over('two')).state, 'done')
  const none = async (when) => { const answers = { ...await doors(p), one: await jobs.see(HQ.id, 'one'), two: await jobs.see(HQ.id, 'two') }; for (const [k, w] of Object.entries(T)) assert.deepEqual(places(p, w, answers), [], `${when}: ${k}`) }
  const sent = p.post.taken.map((t) => t.raw).join('\n'); for (const w of Object.values(T)) assert.ok(formsOf(w).some((f) => f(sent.replace(/=\r?\n|(?<=\S)\r\n(?=\S)/g, ''))), `${w} did not go out at all`)
  await none('after the end'); const asked = p.mind.inputs.length; p.post.appear(); await look(p); assert.equal(p.mind.inputs.length, asked, 'a model was asked about a letter that a job sent')
  assert.equal((await over('one')).result.maybe.length, 0); assert.ok((await p.cards()).some((c) => c.line === 'Спрашиваем цену')); await none('after the look')
})
// ——— the secrets of a letter (step 9.2): six ways to a model, every table, file, line of the log and door ———
const S = { login: 'Qx7vorpalLk2', html: 'Rt5snarkolB8', code: '739184', file: 'Zt9mulkinP4', own: 'Kp4drostenW6', alone: 'Wz8brindleN5', subject: 'Hs3quorbleT9', ad: 'Bd6flumoxV2', old: 'Jm2tarvishC7', beside: 'Cv5trambleX3', before: 'Ny8gristleD6', asked: 'Fw4plonkerH9' }
/** The person's own words are theirs: they go to the thought as they are said. */
const SAID = 'Lb6wexfordG3'
const LETTERS = [
  { id: 's0', from: A, subject: 'El portal del colegio', text: `Buenos días.\nUsuario: anna\nContraseña: ${S.old}`, at: '2026-12-19T09:00:00Z', talk: 1 },
  { id: 's1', from: A, subject: 'Wifi del colegio', text: `La red es COLEGIO, contraseña: ${S.alone}. ¿Vendrán el martes?`, refs: ['s0'], at: '2026-12-20T09:00:00Z', talk: 1 },
  { id: 's2', from: BANK, subject: 'Acceso', text: `Panel nuevo.\nUsuario: anna\nContraseña: ${S.login}`, at: '2026-12-20T10:00:00Z', talk: 2 },
  { id: 's3', from: { name: 'Taller', address: 'luis@taller.example' }, subject: 'Los accesos', html: `<style>p{}</style><p>Usuario: <b>anna</b></p><p>Contraseña: <b>${S.html}</b></p>`, at: '2026-12-20T11:00:00Z', talk: 3 },
  { id: 's4', from: KEYS, subject: `Su código ${S.code}`, text: `Su código es ${S.code}`, headers: { 'Auto-Submitted': 'auto-generated' }, at: '2026-12-20T12:00:00Z', talk: 4 },
  { id: 's5', from: { name: 'Marta', address: 'marta@amiga.example' }, subject: 'Las fotos', text: '¿Las miras?', file: `contraseña ${S.file}.pdf`, at: '2026-12-20T13:00:00Z', talk: 5 },
  { id: 's6', to: 'pedro@taller.example', me: true, subject: 'Te lo paso', text: `Hola Pedro, usuario: anna, contraseña: ${S.own}`, at: '2026-12-20T14:00:00Z', talk: 6 },
  { id: 's7', from: { name: 'Vecino', address: 'juan@vecino.example' }, subject: `Contraseña: ${S.subject}`, text: '¿Te vale así?', at: '2026-12-20T15:00:00Z', talk: 7 },
]
/** A mailing that came after the first pass: only such a one is read for the group of mailings. */
const AD = () => ({ id: 's8', from: SHOP, subject: 'Su club', text: `Bienvenida. Contraseña provisional: ${S.ad}`, headers: { 'List-Unsubscribe': '<mailto:x@y.example>' }, at: new Date(Date.now() + 5000), talk: 8 })
/** Every way there is, one after another. → where each value stands, what the doors said, and the inputs of each pack */
async function everyWay() {
  requests.length = log.length = 0
  const p = await person({ box: { all: LETTERS }, answer: (i) => ({ letters: lettersOf(i).map((l) => ({ n: l.n, topic: 'work', state: 'wait_me', request: true, urgent: false, line: '', proof: '', sure: false })) }) }); await callerOf(p); await p.name()
  await p.asked({ key: 'k', how: 'form', host: 'foro.example', line: `Alta en el foro, contraseña: ${S.asked}` }); await look(p)
  const said = {}, tell = (letters, find = '') => ({ do: 'tell', letters, answer: '', find, words: '' }); let n = 0
  // a question of a matter, then its letters in full; a question of the day, then the whole box searched
  p.think = () => tell([1]); said.matter = await p.ask(`¿Qué quiere el colegio? ${SAID}`, { threads: [1, 2, 3, 4, 5, 6, 7].map((x) => g(x)), before: [{ q: '¿Y antes?', a: `Le dieron la contraseña: ${S.before}` }] })
  p.think = () => (n++ ? tell([1]) : tell([], 'usuario')); said.day = await p.ask('¿Quién mandó los accesos?')
  p.write = () => ({ language: 'es', text: 'Sí', meaning: 'Да', day: '', lines: [], ask: '' }); for (const x of [1, 7]) said[`draft ${x}`] = await p.draft(String(x), 'да', { lines: [`Дело: школа, пароль: ${S.beside}`] })
  // a rule: the draft reads the cards, and what came between the draft and «keep» is read by the next look
  p.rule = () => ({ name: 'Личное', letters: 'x', text: 'Личные', label: 'Личное', color: 'green', people: false, fits: [1], unclear: '' }); const d = (await p.rules({ text: 'личные письма' })).body
  p.post.deliver({ id: 's9', from: { name: 'Vecina', address: 'ana@vecina.example' }, subject: `Contraseña: ${S.subject}`, text: '¿Vale?', at: new Date(), talk: 9 }); p.post.deliver(AD()); await look(p); said.rule = await p.rules({ keep: d.draft.id }); await look(p)
  said.ads = await p.ads(); for (let x = 1; x < 10; x++) said[`letter ${x}`] = await p.open(x)
  const answers = { ...await doors(p), ...said }
  return { p, said, at: Object.fromEntries(Object.entries({ ...S, SAID }).map(([k, v]) => [k, places(p, v, answers)])), inputs: { entry: p.mind.gates, router: p.mind.inputs, ask: p.mind.asks.map((x) => x.input), draft: p.mind.drafts.map((x) => x.input), rule: p.mind.rules.map((x) => x.input), offers: p.mind.ads.map((x) => x.input) } }
}
await test('🔒 a secret in a letter goes every way there is, and its value is found nowhere: no request, table, statement, file, line of the log, door; the letter that has another matter lives with `[hidden]`; the words of the person go as they are', async () => {
  const { p, said, at, inputs } = await everyWay(), { SAID: mine, ...secrets } = at
  assert.deepEqual(secrets, Object.fromEntries(Object.keys(S).map((k) => [k, []]))); assert.deepEqual(mine, ['request mail-ask'])
  // each way was truly gone, and what it was given is the locked letter
  for (const [k, list] of Object.entries(inputs)) assert.ok(list.length && list.some((x) => x.includes('[hidden]')), `${k}: ${list.length} thoughts, none with a hidden value`)
  assert.equal(inputs.rule.length, 2, 'the draft of a rule and the past held against it')
  const text = (x) => said[`letter ${x}`].body.letters.map((l) => l.text), cards = new Map((await p.cards()).map((c) => [c.id, c])), kind = (x) => said[`letter ${x}`].body.letters.map((l) => (l.text === null ? 'closed' : l.text.includes('[hidden]') ? 'hidden' : 'open'))
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(kind), [['hidden', 'closed'], ['closed'], ['closed'], ['closed'], ['open'], ['closed'], ['open'], ['hidden']]); assert.equal(text(1)[0], 'La red es COLEGIO, contraseña: [hidden]. ¿Vendrán el martes?')
  assert.deepEqual([2, 3, 4, 6].map((x) => [cards.get(g(x)).code, cards.get(g(x)).line]), Array(4).fill([true, null])); assert.equal(cards.get(g(6)).state, 'wait_them', 'the person waits for the answer to their own letter, closed or not')
  assert.deepEqual([cards.get(g(7)).line, cards.get(g(5)).files], ['Contraseña: [hidden]', ['contraseña [hidden].pdf']])
})
await test('🔒 the negative: the lock is off, and the same way finds every one of the letters\' secrets in a request; a letter built by hand, a copy of a locked one and words put beside the lock are refused before a request', async () => {
  const all = RULES.splice(0); let at, inputs
  try { ({ at, inputs } = await everyWay()) } finally { RULES.push(...all) }
  for (const k of Object.keys(S)) assert.ok(at[k].some((x) => x.startsWith('request ')), `${k} stands in ${at[k]}`)
  for (const [k, list] of Object.entries(inputs)) assert.ok(list.some((x) => Object.values(S).some((v) => x.includes(v))), `no secret went the way ${k}`)
  const l = locked({ from: { name: 'A', address: 'a@b.example' }, subject: 'x', text: 'y' }), went = []; const go = (letters) => think({ letters, build: () => 'x' }, { ask: async (i) => { went.push(i); return { decision: {} } } })
  assert.ok(isLocked(l) && isLocked(beside(l, { at: 1 })) && !isLocked({ ...l })); for (const bad of [[{ ...l }], [l, { from: {}, subject: '', text: '' }], 'a ready string', undefined]) await assert.rejects(go(bad), /lock|takes letters/)
  assert.throws(() => beside(l, { text: 'z' }), /beside the lock/); assert.throws(() => beside({ ...l }, { at: 1 }), /without the mark/); assert.throws(() => { l.text = 'z' }, TypeError); assert.deepEqual(went, []); await go([l]); assert.deepEqual(went, ['x'])
})
await endAll()
console.log('===TEST_MAIL_SWEEP_OK===')
process.exit(0)
