// THE POST OFFICE OF THE TESTS (step 2.2; from the draft of core step 1011-7): a real IMAP server on this machine that imitates Gmail's extensions, and a stand-in of the core's door. Nothing leaves the
// computer; every address is made up. `hoodiecrow-imap` is a devDependency and never comes into the built server.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MAILBOX_KEY } from '../callers/mailbox-key.mjs'
import { hash } from './names.mjs'

const hoodiecrow = createRequire(import.meta.url)('hoodiecrow-imap')
export const OWN = 'anna.example@gmail.test', PASSWORD = 'abcd efgh ijkl mnop', HQ = { kind: 'element', id: 'hq001' }
export const ALL = '[Gmail]/All Mail', SPAM = '[Gmail]/Spam', SENT = '[Gmail]/Sent Mail'

// a folder and a label travel in modified UTF-7 (RFC 3501, 5.1.3), and so the server keeps them
const wire = (s) => s.replace(/&/g, '&-').replace(/[^\x20-\x7e]+/g, (x) => `&${Buffer.from(x, 'utf16le').swap16().toString('base64').replace(/=+$/, '').replace(/\//g, ',')}-`)
const plain = (s) => s.replace(/&([^-]*)-/g, (_, x) => (x ? Buffer.from(x.replace(/,/g, '/'), 'base64').swap16().toString('utf16le') : '&'))

let serial = 0
/** The number of a letter in a head: a short name of a test, or a whole `<…>` as another letter bears it. */
const named = (r) => (/^<.+>$/.test(r) ? r : `<${r}@test.example>`)
const word = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`)
/** One letter as the wire has it. @param {{ id?: string, from?: { name?: string, address: string }, to?: string, at?: string | Date, subject?: string, text?: string, html?: string, plain?: boolean, file?: string, headers?: Record<string, string>, refs?: string[], server?: string, both?: boolean }} l — `server`: the line of the box's own server, above all; `both`: the words and the HTML in one letter */
export function letter(l) {
  const n = ++serial, at = new Date(l.at ?? '2026-12-26T09:00:00'), from = l.from ?? { address: OWN }, mark = `b${n}`
  const head = { 'Message-ID': `<${l.id ?? `m${n}`}@test.example>`, From: `${from.name ? `${word(from.name)} ` : ''}<${from.address}>`, To: `<${l.to ?? OWN}>`, Date: at.toUTCString(), Subject: word(l.subject ?? ''), ...(l.refs ? { References: l.refs.map(named).join(' '), 'In-Reply-To': named(l.refs.at(-1)) } : {}), ...Object.fromEntries(Object.entries(l.headers ?? {}).map(([k, v]) => [k, v])) }
  const body = (type, text) => `Content-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(text).toString('base64').replace(/.{76}/g, '$&\r\n')}\r\n`
  // `plain`: the words travel as they are, in UTF-8 — the server's search looks at the raw bytes and sees no base64 (step 3)
  const open = (type, text) => `Content-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${text.replace(/\r?\n/g, '\r\n')}\r\n`
  if (l.plain) head.Subject = l.subject ?? ''
  const two = `t${mark}`, main = l.both ? `Content-Type: multipart/alternative; boundary="${two}"\r\n\r\n--${two}\r\n${body('text/plain', l.text ?? '')}--${two}\r\n${body('text/html', l.html ?? '')}--${two}--\r\n` : l.plain ? open('text/plain', l.text ?? '') : l.html ? body('text/html', l.html) : body('text/plain', l.text ?? '')
  const rest = l.file ? `Content-Type: multipart/mixed; boundary="${mark}"\r\n\r\n--${mark}\r\n${main}--${mark}\r\nContent-Type: application/pdf; name="${l.file}"\r\nContent-Disposition: attachment; filename="${l.file}"\r\nContent-Transfer-Encoding: base64\r\n\r\nSECRETFILE\r\n--${mark}--\r\n` : main
  return { raw: `${l.server ? `Authentication-Results: ${l.server}\r\n` : ''}${Object.entries(head).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\nMIME-Version: 1.0\r\n${rest}`, internaldate: at }
}

const stamp = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${p(d.getUTCDate())}-${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]}-${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0000` }
/** Gmail's number of a letter is the same wherever the letter lies: one `id` of a test — one number. */
const numberOf = (l) => (l.number ? { 'X-GM-MSGID': l.number } : l.id ? { 'X-GM-MSGID': String(1_850_000_000_000_000_000n + BigInt(`0x${hash(l.id)}`) % 1_000_000_000_000_000n) } : {})
const stored = (l) => { const x = letter(l); return { raw: Buffer.from(x.raw).toString('latin1'), internaldate: stamp(x.internaldate), ...numberOf(l), ...(l.talk ? { 'X-GM-THRID': String(l.talk) } : {}), 'X-GM-LABELS': [...(l.labels ?? []).map(wire), ...(l.me ? ['\\Sent'] : [])], ...(l.flags ? { flags: l.flags } : {}) } }

/**
 * The half that takes letters (step 5.4): SMTP on this machine. `taken` — every letter that came in whole. Gmail puts a copy into the box by itself; `state.rewrites` — it gives it a number of its own,
 * `state.slow` — the copy does not appear (till `appear()`), `state.by[address]` — `{ do: 'refuse' | 'break', seen?: false }` for this address alone, `seen: false` — its copy does not appear, `state.breaks` — the line breaks after the last word, `state.shut` — the password is refused, `state.says` — an answer to every address: { responseCode, message }.
 */
async function smtpOffice(state, copy) {
  const { SMTPServer } = createRequire(import.meta.url)('smtp-server'), taken = [], held = [], refuse = (o) => Object.assign(new Error(o.message), { responseCode: o.responseCode })
  const smtp = new SMTPServer({ disabledCommands: ['STARTTLS'], allowInsecureAuth: true, logger: false,
    onAuth: (a, _s, done) => (!state.shut && a.username === OWN && a.password === state.password ? done(null, { user: OWN }) : done(refuse({ responseCode: 535, message: 'bad password' }))),
    onRcptTo: (a, _s, done) => { const x = state.says?.shift?.() ?? (state.by?.[a.address]?.do === 'refuse' ? { responseCode: 550, message: '5.1.1 no such user' } : null); return x ? done(refuse(x)) : done() },
    onData: (stream, session, done) => { const parts = []; stream.on('data', (c) => parts.push(c)).on('end', () => {
      const raw = Buffer.concat(parts); taken.push({ from: session.envelope.mailFrom.address, to: session.envelope.rcptTo.map((x) => x.address), raw: raw.toString('utf8') })
      const by = session.envelope.rcptTo.map((x) => state.by?.[x.address]).find(Boolean)
      if (state.slow || by?.seen === false) held.push(raw); else copy(raw)
      if (state.breaks || by?.do === 'break') { if (state.breaks) state.breaks--; smtp.connections.forEach((c) => c._socket.destroy()); return }
      done()
    }) } })
  smtp.on('error', () => {})
  await new Promise((ok) => smtp.listen(0, '127.0.0.1', ok))
  return { taken, appear: () => held.splice(0).map(copy).length, smtpPort: smtp.server.address().port, closeSmtp: () => new Promise((ok) => { smtp.close(ok); setTimeout(ok, 300).unref() }) }
}

/** @param {{ all?: any[], spam?: any[], inbox?: any[], sent?: any[], labels?: string[], gmail?: boolean, port?: number, smtp?: boolean }} o `labels` — folders the person has made */
export async function postOffice({ all = [], spam = [], inbox = [], sent = [], labels = [], gmail = true, port = 0, smtp = false } = {}) {
  const state = { password: PASSWORD.replace(/\s/g, ''), lines: [] }, users = { [OWN]: { password: state.password } }
  const system = gmail
    ? { '[Gmail]': { flags: ['\\Noselect'], folders: { 'All Mail': { 'special-use': '\\All', messages: all.map(stored) }, Spam: { 'special-use': '\\Junk', messages: spam.map(stored) } } } }
    : { Sent: { 'special-use': '\\Sent', messages: sent.map(stored) }, Junk: { 'special-use': '\\Junk', messages: spam.map(stored) } }
  const imap = hoodiecrow({ plugins: [...(gmail ? ['X-GM-EXT-1'] : []), 'SPECIAL-USE', 'UIDPLUS', 'LITERALPLUS'], users, storage: { INBOX: { messages: inbox.map(stored) }, '': { separator: '/', folders: { ...system, ...Object.fromEntries(labels.filter((l) => !l.includes('/')).map((l) => [wire(l), { folders: Object.fromEntries(labels.filter((x) => x.startsWith(`${l}/`)).map((x) => [wire(x.slice(l.length + 1)), {}])) }])) } } } })
  await new Promise((ok) => imap.listen(port, '127.0.0.1', ok))
  const server = imap.server ?? imap, sockets = new Set()
  server.on('connection', (s) => { sockets.add(s); state.opened = (state.opened ?? 0) + 1; s.on('data', (d) => state.lines.push(d.toString('utf8'))); s.on('close', () => sockets.delete(s)) })
  const folder = (path) => imap.getMailbox(path)
  const copy = (raw) => {
    if (!gmail) return
    const text = state.rewrites ? raw.toString('latin1').replace(/^Message-ID: .*$/im, 'Message-ID: <google-made@mail.gmail.test>') : raw.toString('latin1'), parent = /^In-Reply-To: (<[^>]+>)/im.exec(text)?.[1]
    imap.appendMessage(folder(ALL), ['\\Seen'], stamp(new Date()), Buffer.from(text, 'latin1'))
    const list = folder(ALL).messages, got = list.at(-1), mother = parent && list.find((m) => m !== got && Buffer.from(m.raw).toString('latin1').includes(`Message-ID: ${parent}`))
    if (mother) got['X-GM-THRID'] = mother['X-GM-THRID']
    got['X-GM-LABELS'].push('\\Sent')
  }
  const out = smtp ? await smtpOffice(state, copy) : { closeSmtp: async () => {} }
  return {
    state, port: server.address().port, imap, ...out,
    deliver: (l, path = gmail ? ALL : 'INBOX') => { const x = stored(l), m = imap.appendMessage(folder(path), x.flags ?? [], x.internaldate, Buffer.from(x.raw, 'latin1')); const got = folder(path).messages.at(-1); if (x['X-GM-MSGID']) { if (got['X-GM-THRID'] === got['X-GM-MSGID']) got['X-GM-THRID'] = x['X-GM-MSGID']; got['X-GM-MSGID'] = x['X-GM-MSGID'] } if (x['X-GM-THRID']) got['X-GM-THRID'] = x['X-GM-THRID']; if (gmail) got['X-GM-LABELS'].push(...x['X-GM-LABELS'].filter((y) => !got['X-GM-LABELS'].includes(y))); return m },
    /** The person moves a letter to another folder: a new place and number of the place, the same letter. `drop` — they delete it for good. */
    move: (from, to, i = 0) => { const [m] = folder(from).messages.splice(i, 1); imap.appendMessage(folder(to), m.flags ?? [], m.internaldate, Buffer.from(m.raw, 'latin1')); const got = folder(to).messages.at(-1); for (const k of ['X-GM-MSGID', 'X-GM-THRID']) if (m[k]) got[k] = m[k] },
    drop: (from, i = 0) => { folder(from).messages.splice(i, 1) },
    change: (password) => { imap.users[OWN].password = password },
    /** Labels, flags and folders: the whole of what a person could notice. */
    picture: () => JSON.stringify({ folders: Object.keys(imap.folderCache).sort(), letters: [ALL, SPAM].map((p) => folder(p)?.messages.map((m) => [m.uid, [...m['X-GM-LABELS']].sort(), [...(m.flags ?? [])].sort()])) }),
    labelsOf: (uid, path = ALL) => folder(path).messages.find((m) => m.uid === uid)['X-GM-LABELS'].map(plain),
    folders: () => Object.keys(imap.folderCache).map(plain).sort(),
    make: (path) => imap.createMailbox(wire(path)),
    close: () => out.closeSmtp().then(() => new Promise((ok) => { for (const s of sockets) s.destroy(); server.close(() => ok()); setTimeout(ok, 300).unref() })),
  }
}

/** The core's door `/api/agents/decide`. `answer(input, n)` → the body of a decision, or `{ status, body }`. Keeps every input it was given. */
export async function thinker(answer, think = () => ({}), write = () => ({}), rule = () => ({}), offers = () => ({}), gate = (input) => plainGate(input)) {
  const inputs = [], gates = [], asks = [], drafts = [], rules = [], ads = [], server = createServer((req, res) => {
    // the core's door of keys: `mind.door` is the port of the stand-in of the caller's own server (step 4.3); none — an older caller, whose every door is this server's 404
    if (req.url.startsWith('/api/node/pair-key?')) return void res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, to: HQ.id, port: mind.door || server.address().port, key: 'pair-key' }))
    if (req.url !== '/api/agents/decide') return void res.writeHead(404).end('{}')
    let text = ''
    req.on('data', (c) => { text += c }).on('end', async () => {
      const body = JSON.parse(text), { pack, input } = body
      const a = pack === 'mail-gate' ? await gate(input, gates.push(input)) : pack === 'mail-route' ? routed(await answer(input, inputs.push(input))) : pack === 'mail-ask' ? await think(input, asks.push(body), body) : pack === 'mail-draft' ? await write(input, drafts.push(body), body) : pack === 'mail-rule' ? await rule(input, rules.push(body), body) : pack === 'mail-offers' ? await offers(input, ads.push(body), body) : { status: 400, body: { ok: false, reason: 'pack' } }
      res.writeHead(a.status ?? 200, { 'Content-Type': 'application/json' }).end(JSON.stringify(a.status ? a.body : { ok: true, decision: a, model: 'stand-in', ms: 1, usd: 0 }))
    })
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const mind = { inputs, gates, asks, drafts, rules, ads, door: 0, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok) }) }
  return mind
}
/** The letters of an input, by number: what a model would read. */
export const lettersOf = (input) => input.split(/^=== \d+ ===$/m).slice(1).map((x, i) => ({ n: i + 1, bulk: /^BULK yes$/m.test(x), address: /^FROM .*<(.*)>$/m.exec(x)?.[1], subject: /^SUBJECT (.*)$/m.exec(x)?.[1] ?? '', at: /^AT (.*)$/m.exec(x)?.[1] ?? '', text: [...x.matchAll(/^\| (.*)$/gm)].map((m) => m[1]).join('\n') }))
/** The tests may say `line` for the gist. */
const routed = (a) => (Array.isArray(a?.letters) ? { ...a, letters: a.letters.map(({ line, ...d }) => ({ ...(line ? { gist: line } : {}), ...d })) } : a)
/** A quiet stand-in of the entry: a mailing that speaks of no loss is junk, everything else is a letter. */
export const plainGate = (input, want = () => ({})) => ({ letters: lettersOf(input).map((l) => ({ n: l.n, kind: l.bulk && !/отключ|отмен|просроч|истека|срочно|cancel|overdue|suspend|urgent/i.test(`${l.subject} ${l.text}`) ? 'junk' : 'letter', secret: false, urgent: false, sure: true, ...want(l) })) })
/** A quiet stand-in: everything is work and waits for an answer; the proof is the letter's own words. */
export const plainAnswer = (input, want = () => ({})) => ({ letters: lettersOf(input).map((l) => ({ n: l.n, topic: 'work', state: 'wait_me', request: true, urgent: false, line: 'Просят ответить', term: null, amount: null, proof: (l.text || l.subject).split(/\s+/).slice(0, 4).join(' '), sure: true, ...want(l) })) })

/** A quiet stand-in for the mailings: «N %» in a letter is a deal, `until:…` its last day; the count and the phrase follow from that and from STANDS. */
export const plainOffers = (input, want = () => ({})) => {
  const offers = lettersOf(input).map((l) => { const s = `${l.subject} ${l.text}`, until = /until:(\S+)/.exec(s)?.[1]; return { n: l.n, line: `Суть: ${l.subject.replace(/until:\S+/, '').trim()}`, deal: s.includes('%'), rules: [], ...(until ? { until } : {}), ...want(l) } })
  const deals = offers.filter((o) => o.deal).length + (input.match(/^\d{4}-\d{2}-\d{2} deal: /gm) ?? []).length
  return { offers, deals, phrase: `Срочного нет, со скидками: ${deals}` }
}

/** A caller's world on the disk: the vault as the core's window leaves it, and the tests' servers let in. */
export function world({ core, base, password = PASSWORD, caller = HQ.id, dir = mkdtempSync(join(tmpdir(), 'mail-')) } = {}) {
  const env = { SERVICE_DATA_DIR: dir, MAIL_LOCAL: '1', ...base?.env, ...(core ? { ARCHITECT_URL: core, SETTINGS_SECRET: 'a-test-key' } : {}) }
  const vault = (value, who = caller) => { mkdirSync(join(dir, 'callers', who), { recursive: true }); writeFileSync(join(dir, 'callers', who, 'secrets.env'), `OTHER_KEY=stays\n${value ? `${MAILBOX_KEY.name}=${value}\n` : ''}`) }
  if (password) vault(password)
  return { dir, env, vault }
}
