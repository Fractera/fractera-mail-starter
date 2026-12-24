// THE MAILBOX OF ONE CALLER (core step 1011-7). Each element that writes letters writes from its own box: the address and its servers stand in `<data>/mail/<caller>/box.json`, the password — in
// this element's vault, typed by the person in the core's window (`paidCall`, README «Callers»). One look of a box and one sending never hold a connection open between them.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImapFlow } from 'imapflow'
import nodemailer from 'nodemailer'
import { paidCall } from '../callers/callers.mjs'
import { isPublic } from './hosts.mjs'
import { wordsOf } from './words.mjs'

/** @typedef {{ address: string, name: string | null, imap: import('./hosts.mjs').Server, smtp: import('./hosts.mjs').Server, plus: boolean, keepsSent: boolean, moves: boolean, perDay: number, secret: string, at: number }} Box
 *  `moves` — a proven answer is taken out of the spam: by itself in the element's own box, in a person's own one only when they allowed it */

const CALLER = /^[a-z0-9][a-z0-9-]{0,39}$/
export const dataDir = (env = process.env) => env.SERVICE_DATA_DIR?.trim() || join(process.cwd(), 'data')
export const callerDir = (caller, env = process.env) => { if (!CALLER.test(caller)) throw new Error('no such caller'); return join(dataDir(env), 'mail', caller) }
export const readJson = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return null } }
export function writeJson(dir, name, value) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, name), next = `${file}.${process.pid}.tmp`
  writeFileSync(next, JSON.stringify(value), { mode: 0o600 })
  renameSync(next, file)
}

/** @returns {Box | null} */
export const readBox = (caller, env = process.env) => readJson(join(callerDir(caller, env), 'box.json'))
/** The box is named; the secret of its marks is born once and stays, or the answers under way would be lost. @returns {Box} */
export function saveBox(caller, { address, name = null, hosts, moves, perDay }, env = process.env) {
  const had = readBox(caller, env), own = address.trim().toLowerCase()
  const box = { address: own, name: name ? String(name).replace(/[\r\n"<>]+/g, ' ').trim().slice(0, 80) || null : null, imap: hosts.imap, smtp: hosts.smtp, plus: hosts.plus === true, keepsSent: hosts.keepsSent === true,
    moves: typeof moves === 'boolean' ? moves : !isPublic(own), perDay: Number.isInteger(perDay) && perDay > 0 ? Math.min(perDay, 200) : 20, secret: had?.address === own ? had.secret : randomBytes(24).toString('hex'), at: Math.floor(Date.now() / 1000) }
  writeJson(callerDir(caller, env), 'box.json', box)
  return box
}

const TIMES = { connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000 }
const wire = (s) => ({ host: s.host, port: s.port, secure: s.secure })
/** Without encryption a password goes to this very machine alone (the tests' server). */
const bare = (s) => !s.secure && s.host === '127.0.0.1'

export async function openImap(box, password) {
  const client = new ImapFlow({ ...wire(box.imap), ...(box.imap.secure ? {} : { doSTARTTLS: !bare(box.imap) }), auth: { user: box.address, pass: password }, logger: false, ...TIMES })
  client.on('error', () => {}) // a line that breaks fails the command under way; by itself it must not bring the server down
  await client.connect()
  return client
}
export const smtpOf = (box, password) => nodemailer.createTransport({ ...wire(box.smtp), requireTLS: !box.smtp.secure && !bare(box.smtp), ignoreTLS: bare(box.smtp), auth: { user: box.address, pass: password }, disableFileAccess: true, disableUrlAccess: true, ...TIMES })

/** What went wrong, in the person's words; the server's own line never carries the password. */
export function whyOf(e, box, lang) {
  const w = wordsOf(lang)
  if (e?.authenticationFailed || e?.code === 'EAUTH' || e?.responseCode === 535) return { error: 'box_refused', why: w.refused }
  return { error: 'box_unreachable', why: w.unreachable(e?.command || e?.code === 'ESOCKET' && e?.syscall ? box.smtp.host : box.imap.host) }
}

/** Runs `run(box, password)` for this caller. A mailbox costs nothing by the call, so no line of the money's ledger. → what `run` gave, or { error, why, window? } */
export async function withBox(caller, lang, run, { env = process.env, deps = {} } = {}) {
  const box = readBox(caller, env)
  if (!box) return { error: 'no_box', why: wordsOf(lang).noBox }
  const who = caller === 'node' ? { kind: 'node' } : { kind: 'element', id: caller }
  const r = await paidCall(who, { env: 'MAIL_PASSWORD', who: 'mail', free: true, run: async (password) => { try { return { got: await run(box, password) } } catch (e) { if (e?.words) throw e; return { got: { ...whyOf(e, box, lang), detail: String(e?.message ?? e).slice(0, 200) } } } } }, { env, ...deps })
  if (r.ok) return r.result.got
  return { error: r.body.error === 'no_caller_key' || r.body.error === 'no_owner_key' ? 'no_password' : r.body.error, why: wordsOf(lang).noBox, ...(r.body.window ? { window: r.body.window } : {}) }
}

/** The folders of a box that may hold an answer: everything but what we wrote ourselves and what was thrown away. Where one folder holds all the rest (Gmail), it and the spam are enough. */
export async function foldersOf(client) {
  const list = (await client.list()).filter((f) => !f.flags?.has('\\Noselect') && !f.flags?.has('\\NonExistent')), use = (u) => list.find((f) => f.specialUse === u) ?? null
  const all = use('\\All'), junk = use('\\Junk'), sent = use('\\Sent')
  const look = all ? [all, junk].filter(Boolean) : list.filter((f) => !['\\Sent', '\\Drafts', '\\Trash'].includes(f.specialUse ?? ''))
  return { sent: sent?.path ?? null, junk: junk?.path ?? null, look: look.slice(0, 60).map((f) => ({ path: f.path, spam: f.path === junk?.path })) }
}

/** Is the box alive this very minute: both servers let us in. → { ok, spam } */
export const tryBox = (box, password) => (async () => {
  const smtp = smtpOf(box, password), client = await openImap(box, password)
  try { const f = await foldersOf(client); await smtp.verify(); return { ok: true, spam: Boolean(f.junk) } } finally { client.close(); smtp.close() }
})()
