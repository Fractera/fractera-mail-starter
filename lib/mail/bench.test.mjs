// npm run test:mail-bench — the bench for the HQ, driven as the HQ drives it: a process of its own, over HTTP alone. The base is a door that answers as the node's own (`base.test-server.mjs`) with rows of a living mail in it; `--real` does the same
// on the REAL base of this element, by hand. Either way the living tables and the living folder are the same before and after.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { storeHeaders } from '../fractera/store-key.mjs'
import { baseOffice } from './base.test-server.mjs'
import example from './examples.json' with { type: 'json' }
import { boxes, putBox, putHeads } from './store.mjs'

const REAL = process.argv.includes('--real'), dir = mkdtempSync(join(tmpdir(), 'mail-bench-')), office = REAL ? null : await baseOffice()
let file = '.env.local'
if (!REAL) {
  const life = join(dir, 'life'), of = { caller: 'hq001', box: 'k7m2qa' }
  mkdirSync(join(life, 'mail', 'hq001'), { recursive: true }); writeFileSync(join(life, 'mail', 'hq001', 'box.json'), '{"address":"anna@x.example"}')
  await putBox(of, { address: 'anna@x.example', account: { on: true } }, office.env)
  await putHeads(of, [{ letter: '1', thread: '1', mid: 'm', folder: 'All', uid: 1, head: 'letter', mine: false, spam: false, re: false, at: 1, got_at: 1, address: 'a@b.example', sent_to: [], proven: null, job: null, answers: null }], office.env)
  file = join(dir, 'env'); writeFileSync(file, Object.entries({ ...office.env, SERVICE_DATA_DIR: life, NODE_DOMAIN_FILE: join(dir, 'none', 'x'), SETTINGS_SECRET: 'the-living-key' }).map(([k, v]) => `${k}=${v}`).join('\n'))
}
const env = parseEnv(readFileSync(file, 'utf8')), life = env.SERVICE_DATA_DIR
const sql = async (text) => { const r = await fetch(`${env.REMOTE_DATA_URL.replace(/\/+$/, '')}/db/migrate`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...storeHeaders(env) }, body: JSON.stringify({ sql: text, params: [] }) }), b = await r.json(); assert.ok(r.ok, JSON.stringify(b)); return b.rows }
const tables = async (like) => (await sql(`SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '${like}~_%' ESCAPE '~' ORDER BY name`)).map((r) => r.name)
const files = (d) => (existsSync(d) ? readdirSync(d, { recursive: true }).sort().map((n) => { const s = statSync(join(d, n)); return [n, s.isDirectory() ? 'folder' : s.size, s.mtimeMs] }) : [])
/** What is alive and must not be touched. */
const living = async () => ({ rows: await Promise.all((await tables('mail')).map(async (t) => [t, (await sql(`SELECT count(*) AS n FROM ${t}`))[0].n])), files: files(join(life, 'mail')) })
const ours = async (b) => (await tables('bench')).filter((t) => t.startsWith(b.tables.slice(0, -1)))

const procs = []
async function bench(...args) {
  const child = spawn(process.execPath, ['lib/mail/bench.test-server.mjs', '--env', file, ...args], { env: { ...process.env, SERVICE_DATA_DIR: life }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] }), b = { child, err: '', out: '' }
  procs.push(child)
  b.over = new Promise((ok) => child.on('close', (code) => ok(code)))
  child.stderr.on('data', (d) => { b.err += d })
  const line = await Promise.race([new Promise((ok) => child.stdout.on('data', (d) => { b.out += d; if (b.out.includes('\n')) ok(b.out.split('\n')[0]) })), b.over.then(() => null)])
  if (!line) return b
  Object.assign(b, JSON.parse(line))
  b.ask = async (method, path, body, key = b.key) => { const r = await fetch(`http://127.0.0.1:${b.port}${path}`, { method, headers: { 'X-Node-Key': key, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); return { status: r.status, body: await r.json() } }
  b.do = async (what, body = {}) => { const r = await b.ask('POST', `/bench/${what}`, body); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body }
  b.see = async () => (await b.ask('GET', '/bench')).body
  return b
}
/** The hand of an HQ: `answer(body, door)` → [status, body], or null — the line breaks. */
async function hq() {
  const h = { heard: [], answer: (b) => [200, b.do === 'whose' ? { ok: true, ours: [], matters: [] } : b.do === 'here' ? { ok: true, taken: b.letters.map((l) => l.id) } : { ok: true, said: true }] }
  h.server = createServer((req, res) => { let t = ''; req.on('data', (c) => { t += c }).on('end', () => { const body = JSON.parse(t), a = h.answer(body, req.url); h.heard.push({ door: req.url, key: req.headers['x-node-key'], body }); if (a) res.writeHead(a[0], { 'Content-Type': 'application/json' }).end(JSON.stringify(a[1])); else res.destroy() }) })
  await new Promise((ok) => h.server.listen(0, '127.0.0.1', ok))
  h.name = { url: `http://127.0.0.1:${h.server.address().port}`, key: 'hq-key' }
  h.calls = (what) => h.heard.filter((x) => x.body?.do === what).map((x) => x.body)
  return h
}
/** The names and the kinds inside a value: null fits any kind, for an example shows one of its letters. */
const shape = (v) => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : 1)
const letterOf = (name, i = 0) => example.examples.find((x) => x.name === name).body.letters[i]
let n = 0
const test = async (name, run) => { await run(); console.log(`ok   ${++n} ${name}`) }
const began = await living()

try {
  const b = await bench(), h = await hq()
  assert.ok(b.port, b.err)
  await test('the first line says where and with which key; the page alone is enough: every control has a sample, every door its method; without the key nothing is told', async () => {
    const page = await b.see()
    assert.deepEqual([b.caller, b.header, page.hand.now, page.sent, page.told, page.owed], ['hq001', 'X-Node-Key', null, [], [], []])
    assert.deepEqual(page.controls.map((c) => `${c.method} ${c.path}`), ['GET /bench', 'POST /bench/hand', 'POST /bench/letters', 'POST /bench/look', 'POST /bench/move', 'POST /bench/hold', 'POST /bench/model', 'POST /bench/smtp', 'POST /bench/vectors', 'DELETE /bench'])
    assert.ok(page.controls.every((c) => c.method !== 'POST' || c.body) && page.hand.must.map((x) => x.door).join() === '/api/mail-letters,/api/mail-word,/api/job-done' && page.doors.list.some((d) => d.door === '/api/jobs' && d.body.tool === 'mail-reply'))
    for (const path of ['/bench', '/api/mailbox', '/api/mail-letters']) assert.equal((await b.ask('GET', path, undefined, 'another')).status, 401)
    assert.equal((await b.ask('GET', '/api/mail-nothing')).status, 404); assert.equal((await b.ask('GET', '/api/mailbox')).body.state, 'working')
  })
  await test('what the stand-ins of the model say is given with the letter: junk, a secret, several steps, a matter guessed by its `ref`, the facts, a file', async () => {
    const hand = await hq(), usual = hand.answer; hand.answer = (x, d) => (x.do === 'whose' ? [200, { ok: true, ours: [], matters: [{ ref: 'mt1', line: 'Школа' }, { ref: 'mt2', line: 'Ремонт комода' }] }] : usual(x, d)); await b.do('hand', hand.name)
    const from = (n) => ({ name: 'Maderas', address: `${n}@maderas.example` }), { letters: [one, two, three, four] } = await b.do('letters', { letters: [
      { from: from('a'), subject: 'Pedido', text: 'Pedido MN-20418 listo en Calle del Puerto 12', file: 'pedido.pdf', want: { topic: 'shopping', state: 'act', about: 'Доска для комода', line: 'Заказ готов', firm: 'Maderas', place: 'Calle del Puerto 12', numbers: [{ kind: 'order', value: 'MN-20418' }], case: true, guess: { ref: 'mt2', why: 'доска для комода', sure: false } } },
      { from: from('b'), subject: 'Oferta', text: 'Todo barato', want: { junk: true } }, { from: from('c'), subject: 'Palabra', text: 'Diga la palabra naranja', want: { secret: true } }, { from: from('d'), subject: 'Acceso', text: 'Su código de acceso es 482913' }] })
    await b.do('look'); const told = new Map(hand.calls('here').flatMap((x) => x.letters).map((l) => [l.id, l])), l = told.get(one.letter)
    assert.deepEqual([l.about, l.gist, l.firm, l.place, l.numbers, l.case, l.guess, l.files.map((f) => [f.name, f.kind])], ['Доска для комода', 'Заказ готов', 'Maderas', 'Calle del Puerto 12', [{ kind: 'order', value: 'MN-20418' }], true, { ref: 'mt2', why: 'доска для комода', sure: false }, [['pedido.pdf', 'pdf']]])
    assert.deepEqual([told.has(two.letter), told.get(three.letter).kind, told.get(four.letter).kind, told.get(four.letter).gist], [false, 'access', 'access', null]); assert.equal((await b.ask('POST', '/bench/letters', { from: from('e'), want: { guess: { ref: 1 } } })).status, 400)
    const find = async () => { const r = (await b.ask('POST', '/api/mail-find', { about: 'доска для комода' })).body; return [r.letters.map((x) => x.id), r.meaning] }
    assert.deepEqual(await find(), [[one.letter], true], 'found by its meaning'); await b.do('vectors', { silent: true }); assert.deepEqual(await find(), [[], false]); await b.do('vectors', { silent: false })
    hand.server.close(); await b.do('hand', { url: null })
  })
  await test('four letters of one sender with one subject, in one talk and in four: each has the gist of its own `want`; two that no model could tell apart are refused', async () => {
    const hourAgo = (await b.see()).now - 3600, hand = await hq(), days = ['lunes', 'martes', 'jueves', 'viernes'], of = (talk) => days.map((d, i) => ({ id: `${talk}${i}`, from: { name: 'Olga', address: 'olga@taller.example' }, subject: 'Re: Su cómoda', text: `Puedo el ${d}, mi número es ${i + 1}${i + 1}0.\nhttps://taller.example/${d}\n\n> El lunes escribió:\n> hola`, at: hourAgo + i, ...(talk === 'one' && i ? { talk: 'one0' } : {}), want: { about: `Комод, ${talk === 'one' ? 'один' : 'разные'}`, line: `Может в день ${i + 1}${i + 1}0` } }))
    await b.do('hand', hand.name)
    for (const talk of ['one', 'four']) {
      const { letters } = await b.do('letters', { letters: of(talk) }); assert.equal(new Set(letters.map((l) => l.thread)).size, talk === 'one' ? 1 : 4); hand.heard.length = 0; await b.do('look')
      const told = new Map(hand.calls('here').flatMap((x) => x.letters).map((l) => [l.id, l.gist])); assert.deepEqual(letters.map((l) => told.get(l.letter)), ['Может в день 110', 'Может в день 220', 'Может в день 330', 'Может в день 440'], talk)
    }
    const twin = { from: 'olga@taller.example', subject: 'Re: Su cómoda', text: 'Vale' }; assert.equal((await b.ask('POST', '/bench/letters', { letters: [{ ...twin, want: { line: 'Один' } }, { ...twin, want: { line: 'Два' } }] })).status, 400)
    hand.server.close(); await b.do('hand', { url: null })
  })
  const sample = (await b.see()).controls.find((c) => c.path === '/bench/letters').body
  let names
  await test('the hand is silent: the letters stay owed, whether its line breaks, nobody listens or it is busy; when it speaks, it hears `whose` and `here` in the shape of the examples', async () => {
    await b.do('hand', h.name); names = (await b.do('letters', sample)).letters
    assert.deepEqual([names.length, names[0].thread === names[1].thread, names[0].letter !== names[1].letter], [2, true, true])
    h.answer = () => null; const cut = await b.do('look'); assert.deepEqual([cut.silent, cut.asked, cut.owed, cut.told[0].broken], [true, 0, 2, true])
    h.answer = () => [503, { ok: false, error: 'busy' }]; assert.deepEqual([(await b.do('look')).owed, (await b.see()).owed.map((x) => x.id)], [2, names.map((x) => x.letter)])
    await b.do('hand', { url: 'http://127.0.0.1:9' }); assert.equal((await b.do('look')).silent, true)
    await b.do('hand', h.name); h.heard.length = 0
    h.answer = (x) => [200, x.do === 'whose' ? { ok: true, ours: x.letters.map((l) => ({ id: l.id, by: 'thread' })), matters: [] } : { ok: true, taken: x.letters.map((l) => l.id) }]
    const r = await b.do('look'), [whose] = h.calls('whose'), here = h.calls('here').flatMap((x) => x.letters)
    assert.deepEqual([r.owed, whose.letters.map((l) => l.id), here.map((l) => l.id)], [0, names.map((x) => x.letter), names.map((x) => x.letter)])
    assert.deepEqual(whose.letters.map(shape), [letterOf('whose: six letters of one look'), letterOf('whose: six letters of one look', 2)].map(shape)); for (const l of here) assert.deepEqual(shape(l), shape(letterOf('here: one of two is refused')))
    assert.deepEqual([here[0].gist, here[0].sum, here[0].currency, here[0].from.proven, here[1].mine], ['Ремонт 180 €, предлагает четверг', 180, 'EUR', true, true]); assert.equal(h.heard[0].key, 'hq-key')
    h.heard.length = 0; await b.do('look'); assert.deepEqual(h.heard, [])
  })
  await test('a refused letter waits its day and is told again; the clock goes ahead by `at` and never back; the digest comes at its hour', async () => {
    const [x] = (await b.do('letters', { from: 'casa@muebles.example', subject: 'Precio', text: 'Hola', want: { line: 'Спрашивает цену' } })).letters
    h.answer = (y) => [200, y.do === 'whose' ? { ok: true, ours: [] } : y.do === 'here' ? { ok: true, taken: [], refused: y.letters.map((l) => ({ id: l.id, why: 'at' })) } : { ok: true, said: true }]
    const no = await b.do('look'); assert.equal(no.owed, 1); h.heard.length = 0; await b.do('look'); assert.deepEqual(h.calls('here'), [])
    const again = (await b.see()).owed[0]; assert.deepEqual([again.id, again.againAt - again.refusedAt], [x.letter, 86_400])
    h.answer = (y) => [200, y.do === 'whose' ? { ok: true, ours: [] } : y.do === 'here' ? { ok: true, taken: y.letters.map((l) => l.id) } : { ok: true, said: true }]
    const day = new Date((no.now + 2 * 86_400) * 1000); day.setHours(8, 5, 0, 0); const at = Math.floor(day / 1000), r = await b.do('look', { at })
    assert.ok(r.now >= at && r.owed === 0 && r.told.some((t) => t.do === 'here') && r.told.some((t) => t.kind === 'digest'), JSON.stringify(r))
    const back = await b.ask('POST', '/bench/look', { at: at - 86_400 }); assert.equal(back.status, 400)
  })
  await test('looking back and one letter by its name; moved to the spam it is found, deleted it is `gone`, and nothing waits for it any more', async () => {
    const [first, mine] = names, find = async (body) => (await b.ask('POST', '/api/mail-find', body)).body, open = (q = '') => b.ask('GET', `/api/mail-letter?id=${first.letter}&lang=ru${q}`), all = await find({ threads: [first.thread] })
    assert.deepEqual([all.letters.map((l) => l.id), all.more, all.meaning, all.letters[0].gist], [[first.letter, mine.letter], false, false, 'Ремонт 180 €, предлагает четверг']); assert.deepEqual((await find({ addresses: ['pedro@taller.example'], limit: 1 })).letters.map((l) => l.id), [mine.letter])
    const one = (await open()).body, talk = (await open('&talk=1')).body; assert.deepEqual([one.record, one.letters.map((l) => l.id), one.card, talk.card.id, talk.letters.map((l) => l.id)], [all.letters[0], [first.letter], undefined, first.thread, [mine.letter, first.letter]])
    await b.do('move', { letter: first.letter, to: 'spam' }); assert.deepEqual([(await open()).status, (await open()).body.letters[0].spam], [200, true]); await b.do('move', { letter: first.letter, to: 'mail' })
    const [x] = (await b.do('letters', { from: 'luz@power.example', subject: 'Aviso', text: '¿?' })).letters; await b.do('look'); await b.do('move', { letter: x.letter, to: 'nowhere' })
    const gone = await b.ask('GET', `/api/mail-letter?id=${x.letter}`); assert.deepEqual([gone.status, gone.body.error, (await find({ threads: [x.thread] })).letters.length], [404, 'gone', 0])
  })
  await test('a reply goes by the job, the hand is told of its end, and the answer to it names the job and the address; the pause shuts the box', async () => {
    const job = { tool: 'mail-reply', key: 'act-1', lang: 'ru', input: { thread: names[0].thread, to: [{ address: 'pedro@taller.example' }], subject: 'Re: Su cómoda', text: 'De acuerdo.' } }
    assert.equal((await b.ask('POST', '/bench/letters', { answers: { to: 'pedro@taller.example' }, text: 'Vale' })).status, 409)
    const done = await b.ask('POST', '/api/jobs', job); assert.equal(done.body.state, 'done', JSON.stringify(done.body)); assert.equal((await b.ask('GET', '/api/jobs/act-1')).body.state, 'done')
    for (let i = 0; i < 100 && !h.heard.some((x) => x.door === '/api/job-done'); i++) await new Promise((ok) => setTimeout(ok, 20))
    assert.deepEqual(h.heard.filter((x) => x.door === '/api/job-done').map((x) => x.body), [{ key: 'act-1' }]); assert.deepEqual((await b.see()).sent.map((s) => s.to), [['pedro@taller.example']])
    const [ans] = (await b.do('letters', { answers: { to: 'pedro@taller.example' }, text: 'Perfecto' })).letters; h.heard.length = 0; await b.do('look')
    const seen = h.calls('whose').flatMap((x) => x.letters); assert.deepEqual([seen.find((l) => l.id === ans.letter).answers, seen.find((l) => l.mine).job, ans.thread], [{ job: 'act-1', address: 'pedro@taller.example' }, 'act-1', names[0].thread])
    await b.do('hold', { hold: true }); assert.deepEqual([(await b.do('look')).hold, (await b.ask('POST', '/api/mail-ask', { text: 'Кто писал?' })).status], [true, 412]); await b.do('hold', { hold: false })
    assert.equal((await b.ask('POST', '/api/mailbox', { address: 'somebody.example@gmail.com', since: '2026-12-15', consent: true, imap: { host: 'imap.gmail.com' } })).status, 422)
  })
  await test('a letter to three: one is taken, of one the line breaks, one is refused; the hidden copy comes and `maybe` is `sent`; the box shuts its door and opens again', async () => {
    const page = await b.see(), { body } = page.doors.mail.begins, [pedro, lucia, marcos] = body.input.to.map((x) => x.address), see = async (key) => (await b.ask('GET', `/api/jobs/${key}`)).body
    const over = async (key) => { for (let i = 0; i < 300; i++) { const r = await see(key); if (r.state !== 'running') return r; await new Promise((ok) => setTimeout(ok, 20)) } throw new Error('it never came') }
    assert.match(page.controls[0].what, /TRIED/); await b.do('smtp', page.controls.find((c) => c.path === '/bench/smtp').body); await b.do('smtp', { address: marcos, do: 'refuse' })
    h.heard.length = 0; const r = await b.ask('POST', '/api/jobs', body); assert.deepEqual([r.status, h.heard[0].body], [200, { do: 'whose', lang: 'ru', letters: [] }]); const one = await over(body.key), want = page.doors.mail.later.answer
    assert.ok(one.result, JSON.stringify([one, b.err])); assert.deepEqual([one.state, one.result.sent.map((x) => x.address), one.result.maybe, one.result.failed], ['waiting', [pedro], want.result.maybe, want.result.failed], JSON.stringify(one))
    assert.equal((await b.do('smtp', { appear: true })).appeared, 1); await b.do('look'); const two = await see(body.key); assert.deepEqual([two.result.maybe, two.result.sent.map((x) => [x.address, x.id !== null]), two.looked !== null], [[], [[pedro, true], [lucia, true]], true])
    h.answer = () => null; await b.do('letters', { answers: { to: lucia }, text: 'Son 200 €' }); await b.do('look'); assert.equal((await see(body.key)).untold, 1); h.answer = (y) => [200, y.do === 'whose' ? { ok: true, ours: [] } : y.do === 'here' ? { ok: true, taken: y.letters.map((l) => l.id) } : { ok: true, said: true }]
    await b.do('look'); assert.equal((await see(body.key)).untold, 0); await b.do('smtp', { shut: true }); await b.do('look'); assert.match((await see(body.key)).trouble, /пароль/)
    await b.ask('POST', '/api/jobs', { ...body, key: 'act-shut' }); assert.equal((await over('act-shut')).needs, 'box'); await b.do('smtp', { shut: false }); await b.do('look'); assert.equal('trouble' in await see(body.key), false)
    assert.equal((await b.ask('DELETE', `/api/jobs/${body.key}`)).body.state, 'cancelled'); await b.do('hand', { url: null }); assert.deepEqual([(await b.ask('POST', '/api/jobs', { ...body, key: 'act-old' })).status], [422]); await b.do('hand', h.name)
  })
  await test('a whole trial: answered letters, a lost one, a doubtful, a closed, a dropped; it stands still in words and goes on; a press, the press taken back, the end, and the box reads again', async () => {
    const from = (n) => `${n}@prueba.example`, L = (n, want, more = {}) => ({ id: `t-${n}`, from: from(n), subject: n, text: `Hola ${n}`, want, ...more }), trial = (x) => b.ask(x ? 'POST' : 'GET', `/api/mail-group${x ? '' : '?id=trial&lang=ru'}`, x && { id: 'trial', lang: 'ru', ...x })
    assert.equal((await trial({ begin: true })).body.error, 'no_hold'); assert.equal((await trial()).body.error, 'no_trial')
    const at = (await b.see()).now - 600, { letters: laid } = await b.do('letters', { letters: [L('lost', { junk: true }, { at }), { me: true, to: from('lost'), talk: 't-lost', text: 'Vale' }, L('doubt', { doubt: true }), L('shut', { secret: true }), L('drop', { junk: true })] }), id = (n) => laid[n].letter
    await b.do('hold', { hold: true }); assert.equal((await trial()).body.state, 'waiting'); await b.do('model', { do: 'limit', after: 1 }); assert.deepEqual((await trial({ begin: true })).body.state, 'running')
    const still = await b.do('look'), s = (await trial()).body; assert.deepEqual([still.hold, still.trial.state, s.state, s.total === still.trial.total], [true, 'running', 'running', true]); assert.match(s.trouble, /Лимит Claude/); await b.do('model', { do: 'answer' })
    assert.equal((await b.do('look', { at: still.now + 3700 })).trial.state, 'ready'); const { body: r } = await trial(), of = (n) => r.list.find((l) => l.id === id(n))
    assert.deepEqual([0, 2, 3, 4].map((n) => [of(n).part, of(n).why]), [['lost', 'you_answered_it'], ['doubtful', 'unsure'], ['access', 'password_found_by_entry'], ['doubtful', 'no_header_yet_junk']]); assert.equal((await trial({ letter: id(4), wrong: true })).body.counts.wrong, 1); assert.equal((await trial({ letter: id(4), wrong: null })).body.counts.wrong, 0)
    const over = (await trial({ end: true })).body; assert.deepEqual([over.state, over.hold, over.counts], ['ended', false, r.counts]); assert.deepEqual([(await b.do('look')).came, (await trial()).body.list], [5, []]); assert.equal((await b.ask('GET', '/api/mailbox')).body.trial.state, 'ended')
  })
  await test('a wrong call is refused with its reason and lays nothing', async () => {
    const had = (await b.see()).owed.length
    for (const bad of [{ letters: [{ from: 'a@b.example' }, { from: 'nobody' }] }, { from: 'a@b.example', nose: 1 }, { from: 'a@b.example', want: { state: 'odd' } }, { id: 'l1', from: 'a@b.example' }, { me: true }]) assert.equal((await b.ask('POST', '/bench/letters', bad)).status, 400)
    await b.do('look'); assert.equal((await b.see()).owed.length, had)
    assert.deepEqual([(await b.ask('POST', '/bench/hand', { url: 'https://hq.example' })).status, (await b.ask('POST', '/bench/look', { at: 'soon' })).status, (await b.ask('POST', '/bench/smtp', {})).status, (await b.ask('POST', '/bench/smtp', { address: 'a@b.example', do: 'eat' })).status], [400, 400, 400, 400])
  })
  await test('no hand is an older HQ: 404, and the letters are closed', async () => {
    await b.do('hand', { url: null }); await b.do('letters', { from: 'x@y.example', subject: 'Z', text: 'z' }); const r = await b.do('look'); assert.deepEqual([r.owed, r.told[0].status], [0, 404])
  })
  await test('DELETE and a word of the parent leave no table; SIGKILL leaves them, and the next start sweeps them', async () => {
    assert.ok((await ours(b)).length > 5); assert.equal((await b.ask('DELETE', '/bench')).status, 200); assert.deepEqual([await b.over, await ours(b)], [0, []])
    const t = await bench(); assert.ok((await ours(t)).length > 5); t.child.send('end'); assert.deepEqual([await t.over, await ours(t)], [0, []])
    const k = await bench(); k.child.kill('SIGKILL'); await k.over; const left = (await ours(k)).length; assert.ok(left > 5)
    const next = await bench(); assert.match(next.err, new RegExp(`${left} tables of a dead bench`)); assert.deepEqual(await ours(k), []); assert.ok((await ours(next)).length > 5)
    // two side by side: the living one is not swept
    const two = await bench(); assert.ok((await ours(next)).length > 5); for (const x of [two, next]) { await x.ask('DELETE', '/bench'); await x.over }
  })
  await test('a prefix without `bench_` starts nothing', async () => {
    for (const bad of ['mail_', 'bench', 'xbench_', 'bench_; DROP']) { const x = await bench('--prefix', bad); assert.deepEqual([await x.over, x.out], [1, '']); assert.match(x.err, /begin with «bench_»/) }
  })
  await test('the living tables and the living folder are what they were, and no table of a bench is left', async () => {
    assert.deepEqual(await living(), began); if (!REAL) assert.equal((await boxes('hq001', office.env)).length, 1)
    assert.deepEqual((await tables('bench')).filter((t) => procs.some((c) => t.includes(`_${c.pid}_`))), [])
    if (REAL) console.log(`the living mail: tables ${JSON.stringify(began.rows)}, files ${JSON.stringify(began.files.map(([f, s]) => [f, s]))}`)
  })
  h.server.close(); h.server.closeAllConnections()
} finally { for (const c of procs) if (c.exitCode === null && c.signalCode === null) { const over = new Promise((ok) => c.on('close', ok)); if (c.connected) c.send('end'); else c.kill(); await over } await office?.close(); rmSync(dir, { recursive: true, force: true }) }
console.log('===TEST_MAIL_BENCH_OK===')
