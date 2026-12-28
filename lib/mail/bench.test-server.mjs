// npm run bench:mail — THE BENCH FOR THE HQ (between the steps 10.5 and 10.6): the whole mail of one made-up person on this machine, with its real doors, its real look and the REAL base under tables of its own, `bench_<pid>_…`. No model,
// no real mailbox. Whoever builds the other side of the contract drives it over HTTP alone: `GET /bench` tells the rest. The first line of its output is one JSON: the address, the key and how to end it.
//   --port <n>     a port of one's own (else a free one)      --stay        it outlives whoever began it; `DELETE /bench` ends it
//   --prefix <p>   must begin with «bench_», or nothing starts --env <file>  where the base and its key are read from (`.env.local`)
// 🔒 IT NEVER COMES NEAR WHAT IS REAL: the environment it was given is emptied before anything runs and filled with the made-up one, so no default leads to the real data folder; a mailbox other than its own is not known here, for its
// password is made up; its tables cannot bear the name of a living one (`realBase`). It ends on SIGINT, SIGTERM, SIGHUP, `DELETE /bench`, the message `end` of a parent that opened a channel to it (Windows has no signal to catch) and when its parent is gone, and takes its tables and its folder with it; a killed one is swept by the next.
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { parseArgs, parseEnv } from 'node:util'
import { CONTRACT, handle as contractDoor } from '../../app/api/contract/contract.mjs'
import { createJobs } from '../jobs/jobs.mjs'
import { toolsOf } from '../jobs/tools.mjs'
import { neighbourFetch } from '../neighbour.mjs'
import { realBase } from './base.test-server.mjs'
import example from './examples.json' with { type: 'json' }
import { STATES } from './answers.mjs'
import { withoutClosed } from './closed.mjs'
import { gateInput } from './inputs.mjs'
import { beside, locked } from './lock.mjs'
import { isLooking, lookNow } from './look.mjs'
import { boxOf, nameOf, numberIn } from './names.mjs'
import { ALL, HQ, lettersOf, OWN, PASSWORD, plainAnswer, plainGate, SPAM } from './office.test-server.mjs'
import { letters as rowsOf, readBox, readTrial, setHold, trialRows, trialsDue } from './store.mjs'
import { howFar } from './trial-list.mjs'
import { trialNow } from './trial.mjs'
import { person } from './world.test-kit.mjs'

const { values: arg } = parseArgs({ options: { port: { type: 'string', default: '0' }, prefix: { type: 'string', default: 'bench_' }, env: { type: 'string', default: '.env.local' }, stay: { type: 'boolean', default: false } } })
const from = parseEnv(readFileSync(arg.env, 'utf8')), parent = process.ppid
// TEMP, TMP and SystemRoot are what os.tmpdir() stands on in Windows, where the case of a name says nothing
for (const k of Object.keys(process.env)) if (!['PATH', 'HOME', 'TMPDIR', 'TZ', 'LANG', 'TEMP', 'TMP', 'SYSTEMROOT'].includes(k.toUpperCase())) delete process.env[k]

// The clock of the bench: it goes on by itself and is moved ahead by a look that names its hour, never back. The whole process lives by it, so the mail needs no word of it.
const Real = Date
let ahead = 0
globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + ahead) } static now() { return Real.now() + ahead } }
const now = () => Math.floor(Date.now() / 1000)
const wrong = (why, status = 400) => Object.assign(new Error(why), { status })
const secondOf = (v, what) => { const t = v === undefined ? now() : typeof v === 'number' ? Math.floor(v) : Math.floor(Date.parse(v) / 1000); if (!Number.isFinite(t)) throw wrong(`${what}: unix seconds or a date like 2026-12-28T08:05:00Z`); return t }

const say = (line) => process.stderr.write(`${line}\n`)
let p = null, base = null, server = null, ending = null, failed = false
/** Its end, once: the doors close, the tables go, the folder goes. */
const end = (why) => (ending ??= (async () => {
  server?.close()
  let left = 0
  try { left = base ? await base.close() : 0; base = null } catch (e) { left = -1; say(`the base is silent (${e.message}): the next bench sweeps the tables`) }
  await p?.end().catch(() => {})
  say(`the bench is over (${why}): ${left < 0 ? 'its tables stay' : `${left} of its tables left`}`)
  process.exit(left || failed ? 1 : 0)
})())
process.on('message', (m) => { if (m === 'end') end('its parent said so') })
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { if (s !== 'SIGHUP' || !arg.stay) end(s) })
if (!arg.stay) setInterval(() => { if (process.ppid !== parent) end('its parent is gone') }, 500).unref()

const KEY = randomBytes(18).toString('base64url'), PAIR = 'pair-key', OF = { caller: HQ.id, box: boxOf(HQ.id, OWN) }, DAY = 86_400
/** The letters that were laid: `id` of the maker → its name, its talk, and what the stand-in of the model says of it. */
const laid = new Map(), heard = []
let hand = null, serial = 0

/** A letter as an input will show it: cut and locked the very way the mail does it. */
const shownOf = ({ address, letter: l }) => { const [s] = lettersOf(gateInput([beside(locked({ from: { name: l.from.name, address }, files: l.file ? [l.file] : [], ...withoutClosed([], l) }), { at: l.at.toLocaleDateString('sv'), bulk: false })], { day: '' })); return [s.address, s.subject, s.text, s.at].join('\n') }
/** An input names no letter: it is known by its sender, its subject, its words and its day. Two that are the same in all of these are one for a model too: the last word stands. */
const wantOf = (l) => [...laid.values()].findLast((x) => x.shown === [l.address, l.subject, l.text, l.at].join('\n'))?.want ?? {}
/** How the core answers the two thoughts of the sorting: as it should, «the limit», or not at all; `after` — so many more answers first. */
let core = { do: 'answer', after: 0 }
const mind = () => (core.do === 'answer' || core.after-- > 0 ? null : { status: 503, body: core.do === 'limit' ? { ok: false, reason: 'limit', until: Date.now() + core.secs * 1000 } : { ok: false, reason: 'busy' } })
function setModel({ do: what, after = 0, secs = 3600 }) {
  if (!['answer', 'limit', 'silent'].includes(what)) throw wrong('do: answer, limit or silent')
  if (![after, secs].every((n) => Number.isInteger(n) && n >= 0)) throw wrong('after, secs: whole numbers')
  core = { do: what, after, secs }; return { ok: true, ...core }
}
/** What a stand-in of the entry says: `junk` and `secret` of `want`, else what the header and the words make of it. */
const gate = (input) => mind() ?? plainGate(input, (l) => { const { junk, secret, urgent, doubt } = wantOf(l); return { ...(junk === undefined ? {} : { kind: junk ? 'junk' : 'letter' }), secret: secret === true, urgent: urgent === true, ...(doubt === true ? { sure: false } : {}) } })
/** What a stand-in of the router says: the words of `want`, else a quiet «they ask for an answer». A matter is guessed by its `ref`: its number is the place where the hand named it last. */
const answer = (input) => mind() ?? plainAnswer(input, (l) => {
  const { junk: _j, secret: _s, doubt: _d, guess, ...want } = wantOf(l), matters = heard.findLast((x) => x.body?.do === 'whose' && Array.isArray(x.answer?.matters))?.answer.matters.filter((m) => m?.ref && m.line) ?? [], i = guess ? matters.findIndex((m) => m.ref === guess.ref) : -1
  return { ...want, ...(i < 0 ? {} : { matter: { id: `m${i + 1}`, why: guess.why, sure: guess.sure === true } }) }
})
const folder = () => p.post.imap.getMailbox(ALL).messages
const headOf = (raw, name) => new RegExp(`^${name}: *([^\\r\\n]+)`, 'im').exec(raw)?.[1].trim() ?? null
const sentOf = (t) => ({ to: t.to, from: t.from, messageId: headOf(t.raw, 'Message-ID'), inReplyTo: headOf(t.raw, 'In-Reply-To'), raw: t.raw })

const ADDRESS = /^[^\s@<>"]+@[^\s@<>"]+$/, MAY = ['id', 'from', 'to', 'subject', 'text', 'at', 'talk', 'me', 'refs', 'proven', 'answers', 'file', 'want'], WANT = ['topic', 'state', 'request', 'urgent', 'language', 'line', 'about', 'firm', 'term', 'amount', 'place', 'numbers', 'case', 'guess', 'sure', 'junk', 'secret', 'doubt']
/** One letter of a call → what goes into the box. Nothing is laid before the whole call is seen to be right. */
function made(l, i, inCall) {
  const no = (why) => { throw wrong(`letters[${i}]: ${why}`) }
  if (!l || typeof l !== 'object') no('an object')
  for (const k of Object.keys(l)) if (!MAY.includes(k)) no(`«${k}» is not known; there are: ${MAY.join(', ')}`)
  for (const k of Object.keys(l.want ?? {})) if (!WANT.includes(k)) no(`want.${k} is not known; there are: ${WANT.join(', ')}`)
  if (l.want?.state !== undefined && !STATES.includes(l.want.state)) no(`want.state: ${STATES.join(', ')}`)
  if (l.want?.guess && (typeof l.want.guess.ref !== 'string' || typeof l.want.guess.why !== 'string')) no('want.guess: { ref, why, sure }')
  if (l.file !== undefined && !/^[^"\r\n]{1,120}$/.test(l.file)) no('file: the name of what is attached')
  const id = l.id ?? `b${++serial}`, at = secondOf(l.at, `letters[${i}].at`), known = (x) => laid.get(x) ?? inCall.get(x)
  if (typeof id !== 'string' || !/^[A-Za-z0-9._-]{1,40}$/.test(id)) no('id: 1–40 latin letters, digits, «.», «_», «-»')
  if (known(id)) no(`the id «${id}» was laid already`)
  let { subject, refs = [] } = l, sender = l.me ? OWN : typeof l.from === 'string' ? l.from : l.from?.address, talk = null
  if (l.answers) {
    const mine = p.post.taken.findLast((t) => t.to.includes(l.answers.to)), number = mine && headOf(mine.raw, 'Message-ID')
    if (!mine) throw wrong(`letters[${i}]: no letter went to ${l.answers.to} yet`, 409)
    const copy = folder().find((m) => headOf(Buffer.from(m.raw).toString('latin1'), 'Message-ID') === number)
    refs = [number]; talk = copy?.['X-GM-THRID'] ?? null; sender ??= l.answers.to; subject ??= 'Re:'
  }
  if (l.talk !== undefined) { talk = known(l.talk)?.talk ?? /^(?:[a-z0-9]{6}-)?(\d{1,20})$/.exec(String(l.talk))?.[1] ?? no('talk: the id of an earlier letter, the name of a talk or its number') }
  if (!ADDRESS.test(sender ?? '')) no('from: { name?, address } or an address')
  if (l.me && !ADDRESS.test(l.to ?? '')) no('to: the letter is the person\'s own (`me`), so whom it went to')
  if (!Array.isArray(refs) || refs.some((r) => typeof r !== 'string')) no('refs: a list of ids')
  const domain = sender.split('@')[1]
  const m = { id, talk, address: sender, want: l.want ?? {}, letter: { id, from: { ...(typeof l.from?.name === 'string' ? { name: l.from.name } : {}), address: sender }, ...(l.to ? { to: l.to } : {}), at: new Date(at * 1000), subject: subject ?? '', text: String(l.text ?? ''), ...(l.file ? { file: l.file } : {}), ...(l.me ? { me: true } : {}), ...(refs.length ? { refs } : {}), ...(talk ? { talk } : {}), ...(l.me || l.proven === undefined || l.proven === null ? {} : { server: `mx.google.com; dmarc=${l.proven ? 'pass' : 'fail'} header.from=${domain}` }) } }
  m.shown = shownOf(m)
  if ([...inCall.values()].some((x) => x.shown === m.shown && JSON.stringify(x.want) !== JSON.stringify(m.want))) no('the same sender, subject, words and day as another letter of this call, and another `want`: a model could not tell them apart. Give it words of its own')
  return m
}
function lay(input) {
  const list = Array.isArray(input.letters) ? input.letters : [input], inCall = new Map(), out = []
  // a talk named by a letter of the same call is known only when that letter lies in the box: so one after another, but every one is looked at first
  for (const [i, l] of list.entries()) { const m = made(l, i, inCall); inCall.set(m.id, { ...m, talk: m.talk ?? m.id }); out.push(m) }
  return { ok: true, letters: out.map((m) => {
    const mother = laid.get(m.talk), l = mother ? { ...m.letter, talk: mother.talk } : m.letter
    p.post.deliver(l)
    const got = folder().at(-1), one = { ...m, talk: String(got['X-GM-THRID']), name: nameOf(OF.box, String(got['X-GM-MSGID'])) }
    laid.set(m.id, one)
    return { id: m.id, letter: one.name, thread: nameOf(OF.box, one.talk), from: m.address }
  }) }
}

const owed = async () => (await rowsOf(OF, { owed: 'told_at' }, p.env)).map((r) => ({ id: nameOf(OF.box, r.letter), thread: nameOf(OF.box, r.thread), from: r.address, at: r.at, sorted: r.sorted_at !== null, ...(r.refused_at ? { refusedAt: r.refused_at, againAt: r.refused_at + DAY } : {}) }))
async function look({ at }) {
  if (at !== undefined) { const t = secondOf(at, 'at'); if (t < now()) throw wrong(`at: the clock of the bench stands at ${now()} and never goes back`); ahead = t * 1000 - Real.now() }
  const n = heard.length
  if (isLooking(HQ.id)) await lookNow(HQ.id, { env: p.env }).catch(() => {}) // a door began one: it may not have seen what was laid after it
  jobs.pump()
  // what the clock would do each minute: a trial whose hour has come goes on, and one that runs is waited for
  const due = (await trialsDue(p.env)).length > 0; if (due) await trialNow(HQ.id, { env: p.env }).catch(() => {})
  const r = await lookNow(HQ.id, { env: p.env }), box = await readBox(HQ.id, p.env), t = box && await readTrial(OF, p.env)
  const calls = heard.slice(n), silent = calls.some((x) => x.door === '/api/mail-letters' && (x.broken || (x.status !== 404 && x.status >= 400)))
  return { ok: true, now: now(), ...r, ...(t ? { trial: howFar(box, t, await trialRows(OF, p.env)) } : {}), ...(silent ? { silent } : {}), told: calls.map(({ door, body, status, broken }) => ({ door, ...(body?.do ? { do: body.do, letters: body.letters.map((l) => l.id) } : body?.kind ? { kind: body.kind } : body), ...(broken ? { broken } : { status }) })), owed: (await owed()).length }
}
function setHand({ url = null, key = null }) {
  if (url === null) { hand = null; return { ok: true, hand } }
  let u; try { u = new URL(url) } catch { throw wrong('url: http://127.0.0.1:<port>') }
  if (u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname)) throw wrong('url: only http on this machine')
  hand = { url: u.origin, key: typeof key === 'string' ? key : null }
  return { ok: true, hand: { url: hand.url, doors: HAND.map((h) => h.door) } }
}
/** The mail calls its caller here, and the call goes on to the hand. No hand — 404, an older HQ; a hand that does not answer — the line is broken, just as it would be. */
async function pass(req, res, door, text) {
  const one = { at: now(), door, body: JSON.parse(text || 'null'), status: 404 }
  heard.push(one); if (heard.length > 500) heard.shift()
  if (!hand) return void res.writeHead(404, { 'Content-Type': 'text/html' }).end('<!DOCTYPE html><html><body>404</body></html>')
  try {
    const r = await fetch(`${hand.url}${door}`, { method: req.method, headers: { 'Content-Type': 'application/json', ...(hand.key ? { 'X-Node-Key': hand.key } : {}) }, body: text, signal: AbortSignal.timeout(20_000), redirect: 'manual' }), said = await r.text()
    one.status = r.status; try { one.answer = JSON.parse(said) } catch { one.answer = said.slice(0, 200) }
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') ?? 'application/json' }).end(said)
  } catch { delete one.status; one.broken = true; res.destroy() }
}

/** How the mail server of the bench takes letters: by address, and the door of the whole box. */
function setPost({ address, do: what, seen, appear, shut, ...rest }) {
  const s = p.post.state, odd = Object.keys(rest)[0]
  if (odd) throw wrong(`«${odd}» is not known; there are: address, do, seen, appear, shut`)
  if (address === undefined && appear === undefined && shut === undefined) throw wrong('address with do, or appear, or shut')
  if (address !== undefined) {
    if (!ADDRESS.test(address)) throw wrong('address: whom the letter goes to')
    if (!['take', 'refuse', 'break'].includes(what)) throw wrong('do: take, refuse, break')
    s.by = { ...s.by, [address.toLowerCase()]: { do: what, ...(seen === false ? { seen: false } : {}) } }
  }
  if (shut !== undefined) {
    if (typeof shut !== 'boolean') throw wrong('shut: true or false')
    s.shut = shut; p.post.change(shut ? 'shut' : s.password)
    if (!shut) p.vault(PASSWORD) // the person has typed the password anew: only then the mail tries it again
  }
  return { ok: true, by: s.by ?? {}, shut: s.shut === true, ...(appear === true ? { appeared: p.post.appear() } : {}) }
}

/** The person moves a letter in their mail program, or deletes it for good. */
function moveLetter({ letter, to }) {
  if (!['spam', 'mail', 'nowhere'].includes(to)) throw wrong('to: spam, mail or nowhere')
  const n = numberIn(OF.box, letter), at = [ALL, SPAM].map((f) => ({ f, i: p.post.imap.getMailbox(f).messages.findIndex((m) => String(m['X-GM-MSGID']) === n) })).find((x) => x.i >= 0)
  if (!at) throw wrong(`letter: «${letter}» does not lie in the box`, 404)
  if (to === 'nowhere') p.post.drop(at.f, at.i); else p.post.move(at.f, to === 'spam' ? SPAM : ALL, at.i)
  return { ok: true, letter, to }
}

const byName = (name) => { const { call, body, status, answer: a } = example.examples.find((x) => x.name === name); return { call, body, status, answer: a } }
const HAND = [
  { door: '/api/mail-letters', what: '`whose` before a word is fetched, `here` after the sorting. 503, no answer or a broken line: all stays owed, the next look tells it. 404: there is nobody to tell, and the letters are closed for ever', whose: byName('whose: six letters of one look'), here: byName('here: one of two is refused') },
  { door: '/api/mail-word', what: 'words for the person: digest, urgent, group. After a 404 the mail says no word till the next day', group: byName('a group of a rule') },
  { door: '/api/job-done', what: '«look now» at a job: { key }; read it by GET /api/jobs/<key>', example: { body: { key: 'm-7f3a' }, status: 200, answer: { ok: true } } },
]
const MAIL = { what: 'the tool `mail`: a letter to several. Before it is taken, your door /api/mail-letters is asked with an empty list', begins: byName('a letter to three masters begins'), later: byName('one went, one may have gone, one did not') }
/** The controls. */
const CONTROLS = [
  { method: 'GET', path: '/bench', what: 'this page. `told` — every call that the mail TRIED at your hand, in the order of time, with the `status` it got or `broken`: not only what was taken; `sent` — every letter that reached the mail server of the bench, also one whose line broke after it; `owed` — what your hand has not taken yet' },
  { method: 'POST', path: '/bench/hand', body: { url: 'http://127.0.0.1:4100', key: 'the key your doors ask for in X-Node-Key' }, what: 'whom the mail calls; { url: null } — nobody, an older HQ with 404; a url where nobody listens — an HQ that is off', run: setHand },
  { method: 'POST', path: '/bench/letters', what: `letters come into the box; nothing is told before a look. One letter or { letters: [...] }. Fields: ${MAY.join(', ')}. Only \`from\` is needed (or \`me: true\` with \`to\`: the person's own). \`at\` — seconds or a date, else now; \`talk\` — the id of an earlier letter; \`answers: { to }\` — it answers the last letter that a job sent there. \`want\` — what the stand-in of the model says (${WANT.join(', ')}); a letter is known to it by its sender, its subject, its words and its day, so letters with one subject need words of their own; a number, a sum or a day that does not stand in the letter is dropped, as in life; without it: work, wait_me, a request. \`junk: true\` — the entry calls it junk, and junk is not told; \`secret: true\` — the entry closes it: \`kind: access\`. \`doubt: true\` — the entry is not sure. A password or a code in the text is closed by the real lock with no word of yours. \`guess: { ref, why, sure }\` — whose matter it may be: \`ref\` of a matter your hand named in the answer to \`whose\`. \`file\` — the name of one attached file`,
    body: { letters: [{ id: 'l1', from: { name: 'Pedro Santana', address: 'pedro@taller.example' }, subject: 'Su cómoda', text: 'Son 180 € por todo. ¿Le va bien el jueves?', proven: true, want: { topic: 'home', state: 'wait_me', request: true, line: 'Ремонт 180 €, предлагает четверг', amount: '180 €' } }, { id: 'l2', me: true, to: 'pedro@taller.example', talk: 'l1', refs: ['l1'], subject: 'Re: Su cómoda', text: 'Sí, el jueves.' }] }, run: lay },
  { method: 'POST', path: '/bench/look', body: { at: '2026-12-28T08:05:00Z' }, what: 'the mail looks now, and the answer comes when the look is over: what was told, what is owed. `at` moves the clock of the bench ahead, never back, and it goes on from there: a day of an HQ that is off, a refused letter that waits a day (`againAt`), the hour of the digest (08:00 of the person, from the day after the start). There is no look by the clock here', run: look },
  { method: 'POST', path: '/bench/move', body: { letter: 'k7m2qa-1850001000000000002', to: 'spam' }, what: 'the person moves a letter, named as /bench/letters answered: `to` — spam, mail (back), nowhere (deleted for good). GET /api/mail-letter finds it wherever it is, or says 404 `gone`. By the next look one that waited and was deleted, or any that was put into the spam, leaves the day, the groups and /api/mail-find; one that waited for nothing leaves when its page says `gone`. A box left without any letter at all is not believed: keep one more in it', run: moveLetter },
  { method: 'POST', path: '/bench/hold', body: { hold: true }, what: 'the pause of the box: the doors say 412 `hold`, and a trial can begin (`id: "trial"` of /api/mail-group). A box connected by POST /api/mailbox is born without it; in life only a box of the older version stands on it, and the end of its trial takes it off. A whole trial here: lay the letters, among them some the person answered (`me: true` in the same `talk`), { hold: true }, press `begin`, ask for a look — it waits till the trial is over or stands still, and says how far it is — then the list, a press, `end`', run: async ({ hold }) => { if (typeof hold !== 'boolean') throw wrong('hold: true or false'); await setHold(OF, hold, p.env); return { ok: true, hold } } },
  { method: 'POST', path: '/bench/model', body: { do: 'limit', after: 1, secs: 3600 }, what: 'how the core answers the two thoughts of the sorting, till it is changed: `answer`, `limit` (used up for `secs` seconds), `silent` (it does not answer); `after` — so many calls are answered first. A trial that stands still says so in `trouble`, and goes on at a look whose `at` is its hour: 3600 s after a limit, 600 after a silence', run: setModel },
  { method: 'POST', path: '/bench/smtp', body: { address: 'taller@lucia-muebles.example', do: 'break', seen: false }, what: 'how letters are taken, by address; it stands till it is changed. `do`: take (every address that was not named), refuse (the server says there is no such address → `failed`), break (the line breaks after the letter was given). The mail looks for a letter whose line broke in the box: found — `sent`; `seen: false` hides its copy, and it is `maybe`. { appear: true } — the hidden copies come into the box, and the next look makes `sent` with a number of the `maybe`. { shut: true } — the box shuts its door as after a changed password: a job that waits has `trouble` after the next look, a new one is `failed` with `needs: box`; { shut: false } — the person has typed the password anew. Letters to several are the tool `mail` of POST /api/jobs; without a hand it is refused, 422 `no_tool`: nobody would take the answers', run: setPost },
  { method: 'POST', path: '/bench/vectors', body: { silent: true }, what: 'the store of vectors: { silent: true } — it does not answer, and /api/mail-find with `about` says `meaning: false`; { silent: false } — it answers again, and the next look pays what is owed. The vectors here are the real ones of the node, under names of the bench', run: ({ silent }) => { if (typeof silent !== 'boolean') throw wrong('silent: true or false'); base.vectors.silent = silent; return { ok: true, silent } } },
  { method: 'DELETE', path: '/bench', what: 'the end: the tables and the folder go' },
]
const picture = async () => ({
  ok: true, caller: HQ.id, box: { address: OWN, name: OF.box }, now: now(), header: 'X-Node-Key', key: KEY,
  how: 'Every call here carries the header X-Node-Key with this key, JSON in and out. Name your hand, lay letters, ask for a look, read what was told. Ids of the samples are samples: take yours from the answer of /bench/letters.',
  controls: CONTROLS.map(({ run: _, ...c }) => c),
  doors: { what: 'the doors of the mail that a caller calls, the real ones. The models behind mail-ask, mail-draft and mail-rules are silent stand-ins here. The mailbox is this one alone; its password is there without the window of the core', list: [...CONTRACT.doors.map(({ door, method, query, body }) => ({ method, door, ...(query ? { query } : {}), ...(body ? { body } : {}) })), { method: 'GET', door: '/api/jobs/<key>' }, { method: 'DELETE', door: '/api/jobs/<key>' }, { method: 'GET', door: '/api/contract' }], mail: MAIL },
  hand: { now: hand && { url: hand.url }, must: HAND },
  sent: p.post.taken.map(sentOf), told: heard, owed: await owed(),
})

let jobs = null
const doors = new Map()
for (const { door } of CONTRACT.doors) { const n = /^\/api\/(mail[a-z-]*)$/.exec(door)?.[1]; if (n && !doors.has(door)) doors.set(door, await import(`../../app/api/${n}/${n}.mjs`)) }
/** A door of the mail, called as its route calls it. */
async function doorOf(method, path, input) {
  const key = /^\/api\/jobs\/([^/]+)$/.exec(path)?.[1]
  if (key) return method === 'GET' ? jobs.see(HQ.id, key) : method === 'DELETE' ? jobs.see(HQ.id, key, jobs.stop(HQ.id, key)) : null
  if (path === '/api/jobs') return method === 'GET' ? { status: 200, body: { ok: true, tools: jobs.names() } } : method === 'POST' ? jobs.take(HQ.id, input) : null
  if (path === '/api/contract') return method === 'GET' ? contractDoor() : null
  const d = doors.get(path)
  if (!d || !CONTRACT.doors.some((x) => x.door === path && x.method === method)) return null
  if (path !== '/api/mailbox') return d.handle(input, HQ, { method, env: p.env })
  if (method === 'GET') return d.state(HQ, input.lang, { env: p.env })
  p.vault(PASSWORD) // what the window of the core leaves
  const { imap: _, ...rest } = input // no server but ours is ever called
  return d.handle(rest, HQ, { env: p.env, home: async (a) => (a === OWN ? p.home() : null) })
}
const json = (res, status, body) => void res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body))
async function take(req, res, text) {
  const { pathname: path, searchParams } = new URL(req.url, 'http://bench'), given = req.headers['x-node-key']
  if (given === PAIR && HAND.some((h) => h.door === path)) return pass(req, res, path, text)
  if (given !== KEY) return json(res, 401, { ok: false, error: 'no_key', reason: 'the header X-Node-Key with the key of this bench' })
  let body = {}
  if (text) { try { body = JSON.parse(text) } catch { return json(res, 400, { ok: false, reason: 'the body is not JSON' }) } }
  try {
    if (path === '/bench' && req.method === 'GET') return json(res, 200, await picture())
    if (path === '/bench' && req.method === 'DELETE') { res.on('close', () => end('DELETE /bench')); return json(res, 200, { ok: true, over: true }) }
    const c = CONTROLS.find((x) => x.path === path && x.method === req.method)
    if (c) return json(res, 200, await c.run(body ?? {}))
    const r = await doorOf(req.method, path, { ...Object.fromEntries(searchParams), ...(body && typeof body === 'object' ? body : {}) })
    return r ? json(res, r.status, r.body) : json(res, 404, { ok: false, reason: `no such door here: ${req.method} ${path}. GET /bench names them all` })
  } catch (e) { if (!e.status) say(`${req.method} ${path}: ${e.stack}`); return json(res, e.status ?? 500, { ok: false, reason: String(e.message) }) }
}

try {
  base = await realBase({ prefix: arg.prefix, from })
  if (base.swept) say(`${base.swept} tables of a dead bench were swept`)
  p = await person({ box: { smtp: true }, answer, gate, base: { ...base, close: async () => {} } })
  Object.assign(process.env, p.env)
  jobs = createJobs({ dir: join(p.dir, 'jobs'), tools: toolsOf(p.env), log: say, call: async (caller, key) => { const r = await neighbourFetch(caller, '/api/job-done', { method: 'POST', body: JSON.stringify({ key }), signal: AbortSignal.timeout(10_000) }, { env: p.env }); if (!r.ok) throw new Error(`HTTP ${r.status}`) } })
  await p.name({ since: new Real(Real.now() - 30 * DAY * 1000).toISOString().slice(0, 10) })
  // the first pass is over an empty box: whatever is laid after it is news. Its words go nowhere, or an older caller's 404 would silence the mail for the day
  await lookNow(HQ.id, { env: p.env, tell: async () => 'end' })
  server = createServer((req, res) => { let text = ''; req.setEncoding('utf8').on('data', (c) => { text += c }).on('end', () => take(req, res, text)) })
  await new Promise((ok, no) => server.once('error', no).listen(Number(arg.port), '127.0.0.1', ok))
  const { port } = server.address(), url = `http://127.0.0.1:${port}`
  p.mind.door = port
  console.log(JSON.stringify({ ok: true, bench: `${url}/bench`, port, header: 'X-Node-Key', key: KEY, caller: HQ.id, address: OWN, tables: `${base.tables}*`, pid: process.pid, begin: `curl -H 'X-Node-Key: ${KEY}' ${url}/bench`, end: `curl -X DELETE -H 'X-Node-Key: ${KEY}' ${url}/bench` }))
} catch (e) { if (!ending) say(`the bench did not start: ${e.message}`); failed = true; await end('it did not start') }
