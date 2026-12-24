// npm run test:mail — the mail against a real IMAP and a real SMTP server of this machine (core step 1011-7; Roma, 2026-12-24, Telegram 4167). `--only <n>` — one sample.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createJobs } from '../jobs/jobs.mjs'
import { name, state } from '../../app/api/mailbox/mailbox.mjs'
import { headersOf, lookNow, lookSoon, talkWith } from './look.mjs'
import { hostsOf, namedHosts } from './hosts.mjs'
import { OWN, PASSWORD, postOffice } from './post-office.test-server.mjs'
import { nothingWent, send, wrongLetter } from './send.mjs'
import { ownWords } from './whose.mjs'
import { readBox, saveBox } from './box.mjs'

const only = process.argv.includes('--only') ? Number(process.argv[process.argv.indexOf('--only') + 1]) : null
const PEDRO = 'pedro@taller.test', VASYA = 'vasya@muebles.test', HQ = { kind: 'element', id: 'kub97' }
const LETTER = { to: [{ address: PEDRO }, { address: VASYA }], subject: 'Reparación de un cajón', text: 'Buenos días.\n¿Cuánto costaría arreglar un cajón y qué día podría venir?' }
const until = async (f, ms = 8000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error('it never came'); await new Promise((r) => setTimeout(r, 25)) } }

async function world({ office = {}, judge = async () => null, box = {}, cut, password = PASSWORD } = {}) {
  const post = await postOffice(office), dir = mkdtempSync(join(tmpdir(), 'mail-')), env = { SERVICE_DATA_DIR: dir, MAIL_LOCAL: '1' }, told = []
  if (password) { mkdirSync(join(dir, 'callers', 'kub97'), { recursive: true }); writeFileSync(join(dir, 'callers', 'kub97', 'secrets.env'), `MAIL_PASSWORD=${password}\n`) }
  saveBox('kub97', { address: OWN, name: 'Roman', hosts: { ...namedHosts(post.box, { local: true }), ...box }, moves: box.moves }, env)
  const w = { post, env, told, judge, cut }
  w.open = () => createJobs({ dir: join(dir, 'jobs'), log: () => {}, call: async (c, k) => { told.push(k) }, tools: { mail: { seats: 3, check: wrongLetter, run: (ctx) => send(ctx, { env, judge: w.judge, again: [30, 30], cut: (...a) => w.cut?.(...a), talk: (c, a, k) => talkWith(c, a, k, ctx.jobs) }) } } })
  w.jobs = w.open()
  w.ask = (key, input = LETTER) => w.jobs.submit('kub97', { tool: 'mail', key, input, answers: true, lang: 'ru' })
  w.at = (key) => w.jobs.look('kub97', key).body
  w.end = (key) => until(() => { const j = w.at(key); return ['waiting', 'done', 'failed'].includes(j.state) ? j : null })
  w.look = () => lookNow('kub97', w.jobs, { env, judge: w.judge })
  w.tag = (address) => readRaw(w, address).match(/reply-to:.*?<?(shtab\+[a-z0-9]+@nash-dom\.test)/i)[1]
  w.id = (address) => readRaw(w, address).match(/message-id: (<[^>]+>)/i)[1]
  w.over = async () => { await post.close(); rmSync(dir, { recursive: true, force: true }) }
  return w
}
const readRaw = (w, address) => w.post.taken.findLast((x) => x.to === address).raw
const from = (address, more = {}, text = 'Hola') => ({ headers: { From: address, To: OWN, Subject: 'Re: cajón', 'Message-ID': `<${Math.random().toString(36).slice(2)}@x.test>`, Date: new Date().toUTCString(), 'Content-Type': 'text/plain; charset=utf-8', ...more }, text })
const JUNK = 'Correo no deseado'

const SAMPLES = [
  ['a letter goes to each alone, and a copy stands in Sent', async () => {
    const w = await world(); w.ask('a1')
    assert.equal((await w.end('a1')).state, 'waiting')
    assert.deepEqual(w.post.taken.map((x) => x.to), [PEDRO, VASYA])
    assert.ok(!readRaw(w, PEDRO).includes(VASYA) && !readRaw(w, VASYA).includes(PEDRO), 'one sees the other')
    assert.notEqual(w.tag(PEDRO), w.tag(VASYA)); assert.equal(w.post.count('Enviados'), 2)
    w.ask('a1'); await w.end('a1'); assert.equal(w.post.taken.length, 2, 'the same key went out twice')
    await w.over()
  }],
  ['unreadable words in the spam, to the correspondent\'s own address, from another one → that very master', async () => {
    const w = await world(); w.ask('a1'); await w.end('a1')
    w.post.deliver(JUNK, from('noreply@wixforms.test', { To: w.tag(VASYA) }, '¿¿%% form-id 8812 // campo_3: si'))
    assert.deepEqual(await w.look(), { found: 1 })
    const [x] = w.at('a1').items
    assert.equal(x.to, VASYA); assert.equal(x.spam, true); assert.match(x.text, /campo_3/)
    assert.equal(w.post.count(JUNK), 0); assert.equal(w.post.count('INBOX'), 1)
    // seen again in the inbox: one fact
    assert.deepEqual(await w.look(), { found: 0 }); assert.equal(w.at('a1').items.length, 1)
    await w.over()
  }],
  ['the same words with no mark of ours → never applied: a question when it may be an answer, nothing when it may not', async () => {
    let said = { may: true, which: 2 }
    const w = await world({ judge: async (pack) => (pack === 'mail-in' ? said : null) }); w.ask('a1'); await w.end('a1')
    w.post.deliver(JUNK, from('noreply@wixforms.test', {}, 'campo_3: si'))
    await w.look()
    assert.deepEqual(w.at('a1').items.map((x) => [x.to, x.from]), [[null, 'noreply@wixforms.test']])
    assert.equal(w.post.count(JUNK), 1, 'an unproven letter was taken out of the spam')
    said = { may: false }
    w.post.deliver('INBOX', from('friend@casa.test', {}, 'Nos vemos el sábado?'))
    await w.look(); assert.equal(w.at('a1').items.length, 1)
    await w.over()
  }],
  ['a stranger who calls himself Pedro, out of the spam → a question, his domain proven → Pedro', async () => {
    const w = await world({ judge: async () => ({ may: true, which: 1 }) }); w.ask('a1'); await w.end('a1')
    w.post.deliver(JUNK, from(`Pedro <${PEDRO}>`, {}, 'Pague 200 EUR por adelantado'))
    w.post.deliver(JUNK, from('Pedro <pedro@evil.test>', { 'Authentication-Results': 'mx.nash-dom.test; dmarc=pass header.from=evil.test' }, 'Soy Pedro'))
    await w.look()
    assert.deepEqual(w.at('a1').items.map((x) => x.to), [null, null])
    w.post.deliver(JUNK, from(`Pedro <${PEDRO}>`, { 'Authentication-Results': 'mx.nash-dom.test; dkim=pass header.d=taller.test' }, 'Puedo el jueves'))
    await w.look()
    assert.equal(w.at('a1').items.at(-1).to, PEDRO)
    await w.over()
  }],
  ['a robot and a mailing are no answer; a real one after them is found by our letter\'s number', async () => {
    const w = await world({ judge: async () => { throw new Error('a model was asked') } })
    w.judge = async () => null; w.ask('a1'); await w.end('a1')
    w.judge = async () => { throw new Error('a model was asked') }
    w.post.deliver('INBOX', from(PEDRO, { To: w.tag(PEDRO), 'Auto-Submitted': 'auto-replied' }, 'Hemos recibido su solicitud'))
    w.post.deliver('INBOX', from('news@shop.test', { 'List-Unsubscribe': '<https://shop.test/u>' }, 'Rebajas'))
    assert.deepEqual(await w.look(), { found: 0 }); assert.equal(w.at('a1').items, undefined)
    w.post.deliver('INBOX', from('Taller <info@otro.test>', { 'In-Reply-To': w.id(PEDRO) }, 'Sí, 60 euros.\n\nEl jue, 24 dic 2026 a las 13:40, Roman\n<shtab@nash-dom.test> escribió:\n> Buenos días.\n> ¿Cuánto costaría'))
    assert.deepEqual(await w.look(), { found: 1 })
    assert.deepEqual(w.at('a1').items.map((x) => [x.to, x.text]), [[PEDRO, 'Sí, 60 euros.']])
    await w.over()
  }],
  ['the folder a provider made for the mark is looked into too', async () => {
    const w = await world(); w.ask('a1'); await w.end('a1')
    const mark = w.tag(PEDRO)
    w.post.make(mark.split(/[+@]/)[1]); w.post.deliver(mark.split(/[+@]/)[1], from('p@otro.test', { To: 'hidden', 'Delivered-To': mark }, 'Vale'))
    assert.deepEqual(await w.look(), { found: 1 }); assert.equal(w.at('a1').items[0].to, PEDRO)
    await w.over()
  }],
  ['the power off before a letter and after it: never a second one, the person is told', async () => {
    for (const where of ['before', 'after']) {
      const w = await world(); let dead = false
      w.cut = async (at, a) => { if (at === where && a === PEDRO && !dead) { dead = true; await new Promise(() => {}) } }
      w.ask('a1', { ...LETTER, to: [{ address: PEDRO }] }); await until(() => dead)
      const file = join(w.env.SERVICE_DATA_DIR, 'jobs', 'kub97', 'a1.json'), job = JSON.parse(readFileSync(file, 'utf8'))
      writeFileSync(file, JSON.stringify({ ...job, owner: 999999 })); w.jobs = w.open(); w.jobs.pump()
      const end = await w.end('a1')
      assert.equal(w.post.taken.length, where === 'before' ? 0 : 1); assert.equal(end.state, 'failed'); assert.match(end.why, /могло уйти, а могло и нет/)
      await w.over()
    }
  }],
  ['the same with a box that keeps what went out: before — it goes, after — it is known to have gone', async () => {
    for (const where of ['before', 'after']) {
      const w = await world({ box: { keepsSent: true } }); let dead = false
      w.cut = async (at, a) => { if (at === where && !dead) { dead = true; if (at === 'after') w.post.deliver('Enviados', from(OWN, { 'Message-ID': w.id(a) })); await new Promise(() => {}) } }
      w.ask('a1', { ...LETTER, to: [{ address: PEDRO }] }); await until(() => dead)
      const file = join(w.env.SERVICE_DATA_DIR, 'jobs', 'kub97', 'a1.json')
      writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), owner: 999999 })); w.jobs = w.open(); w.jobs.pump()
      assert.equal((await w.end('a1')).state, 'waiting'); assert.equal(w.post.taken.length, 1)
      await w.over()
    }
  }],
  ['the line breaks at the last word: not sent again', async () => {
    const w = await world({ office: { breakAfter: PEDRO } }); w.ask('a1')
    const end = await w.end('a1'); assert.equal(end.state, 'waiting'); assert.deepEqual(w.post.taken.map((x) => x.to), [PEDRO, VASYA])
    assert.match(end.items[0].text, /могло уйти/); assert.equal(end.items[0].to, PEDRO)
    const broke = { code: 'ECONNECTION', command: 'CONN', message: 'Connection closed unexpectedly' }, never = { code: 'ESOCKET', command: 'CONN', message: 'connect ECONNREFUSED 127.0.0.1:9' }
    assert.deepEqual([broke, never, { responseCode: 550 }, { code: 'ETIMEDOUT', command: 'CONN', message: 'Timeout' }, null].map(nothingWent), [false, true, true, false, false], 'only what is proven')
    await w.over()
  }],
  ['an address that does not exist, «come later», a notice hours after', async () => {
    const w = await world({ office: { noSuch: [PEDRO], later: { [VASYA]: 1 } } }); w.ask('a1')
    const end = await w.end('a1'); assert.equal(end.state, 'waiting'); assert.deepEqual(w.post.taken.map((x) => x.to), [VASYA])
    assert.deepEqual(end.items.map((x) => [x.from, x.to]), [[null, PEDRO]]); assert.match(end.items[0].text, /не доставлено/)
    w.post.deliver('INBOX', from('MAILER-DAEMON@mx.test', { 'Content-Type': 'multipart/report; report-type=delivery-status; boundary=b1' }, `--b1\n\nSorry\n--b1\nContent-Type: message/delivery-status\n\nAction: failed\nStatus: 5.1.1\n--b1\nContent-Type: message/rfc822\n\nMessage-ID: ${w.id(VASYA)}\n\nhola\n--b1--`))
    await w.look(); assert.equal(w.at('a1').items.at(-1).to, VASYA)
    await w.over()
    const none = await world({ office: { noSuch: [PEDRO] } }); none.ask('a1', { ...LETTER, to: [{ address: PEDRO }] })
    const bad = await none.end('a1'); assert.equal(bad.state, 'failed'); assert.match(bad.why, /письмо не принято: pedro@taller\.test — /); await none.over()
  }],
  ['a letter that sells is refused with the name of the law; a silent core stops nothing', async () => {
    const w = await world({ judge: async (pack, text) => (pack === 'mail-out' ? { sells: /oferta/i.test(text), why: 'предлагает услуги' } : null) })
    w.ask('a1', { ...LETTER, text: '¡Oferta! Compre nuestras cómodas' })
    const end = await w.end('a1'); assert.equal(end.state, 'failed'); assert.match(end.why, /LSSI, статья 21/); assert.equal(w.post.taken.length, 0)
    w.ask('a2'); assert.equal((await w.end('a2')).state, 'waiting'); await w.over()
  }],
  ['the next letter to the same person goes on with the talk', async () => {
    const w = await world(); w.ask('a1'); await w.end('a1')
    w.post.deliver('INBOX', from(PEDRO, { 'Message-ID': '<his-1@taller.test>', 'In-Reply-To': w.id(PEDRO) }, '60 euros')); await w.look()
    w.ask('a2', { to: [{ address: PEDRO }], subject: 'Re: cajón', text: 'De acuerdo, le espero el jueves.' }); await w.end('a2')
    assert.match(readRaw(w, PEDRO), /in-reply-to: <his-1@taller\.test>/i)
    // both letters have one mark: the last one is answered
    w.post.deliver('INBOX', from(PEDRO, { To: w.tag(PEDRO) }, 'Perfecto')); await w.look()
    assert.equal(w.at('a2').items.length, 1); await w.over()
  }],
  ['no box, no password, a wrong one: in words, and the window where it is typed', async () => {
    const w = await world({ password: null })
    const none = await state(HQ, { env: w.env, lang: 'ru' }); assert.equal(none.status, 412); assert.match(none.body.window, /--secret MAIL_PASSWORD --for/)
    w.ask('a1'); assert.match((await w.end('a1')).why, /ещё нет почтового ящика/); await w.over()
    const wrong = await world({ password: 'not-it' }), r = await state(HQ, { env: wrong.env, lang: 'ru' })
    assert.equal(r.body.error, 'box_refused'); assert.ok(!JSON.stringify(r.body).includes('not-it')); wrong.ask('a1'); assert.match((await wrong.end('a1')).why, /не принимает свой пароль/); await wrong.over()
    const live = await world(), n = await name({ address: OWN, imap: live.post.box.imap, smtp: live.post.box.smtp }, HQ, { env: live.env })
    assert.deepEqual([n.status, n.body.spam], [200, true]); assert.equal(readBox('kub97', live.env).secret.length, 48); await live.over()
    assert.equal(namedHosts({ imap: { host: '127.0.0.1', port: 6379 }, smtp: { host: 'localhost', port: 25 } }), null)
    assert.equal(namedHosts({ imap: { host: '10.0.0.4', port: 993 }, smtp: { host: 'mail.example.com', port: 465 } }), null)
  }],
  ['the servers of an address, the headers, the words without the quote', async () => {
    const dns = { mx: async (d) => (d === 'taller.example' ? [{ exchange: 'aspmx2.migadu.com' }] : []), srv: async (n) => (n === '_imaps._tcp.own.example' ? [{ name: 'in.own.example', port: 993, priority: 1, weight: 1 }] : n === '_submission._tcp.own.example' ? [{ name: 'out.own.example', port: 587, priority: 1, weight: 1 }] : []) }
    assert.equal((await hostsOf('a@gmail.com', dns)).keepsSent, true); assert.equal((await hostsOf('a@taller.example', dns)).imap.host, 'imap.migadu.com')
    assert.deepEqual((await hostsOf('a@own.example', dns)).smtp, { host: 'out.own.example', port: 587, secure: false }); assert.equal(await hostsOf('a@nowhere.example', dns), null)
    const h = headersOf('Authentication-Results: mx.ours; dmarc=fail\r\nAuthentication-Results: evil; dmarc=pass\r\nReferences: <a@b>\r\n <c@d>\r\n'); assert.match(h.get('authentication-results'), /fail/); assert.equal(h.get('references'), '<a@b> <c@d>')
    assert.equal(ownWords('Vale.\n\nOn Thu, Dec 24, 2026 at 1:40 PM Roman <a@b.c> wrote:\n> hola\n>\n> más'), 'Vale.'); assert.equal(ownWords('> hola\n60 euros\n> cuando\njueves'), '> hola\n60 euros\n> cuando\njueves')
  }],
  ['nobody waits — the box is not opened; it is not opened twice in nine minutes', async () => {
    const w = await world(); assert.deepEqual(await w.look(), { found: 0 }); w.ask('a1'); await w.end('a1'); await w.look()
    let t = Math.floor(Date.now() / 1000), asked = 0; const deps = { env: w.env, now: () => t, judge: async () => { asked++; return { may: true, which: 1 } } }
    w.post.deliver('INBOX', from('x@casa.test', {}, 'cajón?')); assert.ok(lookSoon('kub97', w.jobs, deps).looked); await new Promise((r) => setTimeout(r, 200)); assert.equal(asked, 0)
    t += 600; lookSoon('kub97', w.jobs, deps); await until(() => asked); await until(() => lookSoon('kub97', w.jobs, deps).looked === t); assert.equal(w.at('a1').items.length, 1); await w.over()
  }],
]

let bad = 0
for (const [i, [title, run]] of SAMPLES.entries()) {
  if (only !== null && only !== i + 1) continue
  try { await run(); console.log(`  ✓ ${i + 1} ${title}`) } catch (e) { bad++; console.log(`  ✗ ${i + 1} ${title}\n    ${String(e?.stack ?? e).split('\n').slice(0, 12).join('\n    ')}`) }
}
console.log(bad ? `===MAIL_FAILED=== ${bad}` : `===MAIL_OK=== ${only ? 1 : SAMPLES.length} samples, a real IMAP and a real SMTP server, never a letter twice`)
process.exit(bad ? 1 : 0)
