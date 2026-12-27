// THE MAILBOX OF ONE CALLER (step 2.2): its address, the day it is read from, its switches, and why it cannot be read now. 🔒 The password is no field of anything here.
import { MAILBOX_KEY, hasMailboxKey, mailboxKey, mailboxKeyTime } from '../callers/mailbox-key.mjs'
import { DAY_MOST, LOOK_MOST } from './inputs.mjs'
import { closedRows, countOwed, now, patch, readBox, readState, senderRules, StoreSilent, taught, zoneOf } from './store.mjs'
import { trialOf } from './trial.mjs'
import { digestDue, digestNext, timeIn } from './wall.mjs'
import { langOf, wordsOf } from './words.mjs'

export const EVERY = 600
export const AGAIN = 300
export const NOT_YET = ['spamOut']
export const SETTINGS = { gmailLabels: true, urgentNow: true, digest: { on: true, at: '08:00' }, spamOut: false }
const TIMES = { connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 120_000 }

/** One session with the box; the library is loaded at the first look, so a node without mail does not pay for it. */
export async function openImap(box, password) {
  const { ImapFlow } = await import('imapflow')
  const bare = !box.imap.secure && box.imap.host === '127.0.0.1' // the tests' server; anywhere else a password never goes unencrypted
  const client = new ImapFlow({ host: box.imap.host, port: box.imap.port, secure: box.imap.secure, ...(box.imap.secure ? {} : { doSTARTTLS: !bare }), auth: { user: box.address, pass: box.google ? password.replace(/\s+/g, '') : password }, logger: false, ...TIMES })
  client.on('error', () => {}) // a line that breaks fails the command under way; by itself it must not bring the server down
  try { await client.connect() } catch (e) { client.close(); throw e }
  return client
}

/** Everything new comes into these: Gmail keeps all but the spam in one folder, another server — the inbox and what was sent. */
export async function foldersOf(client) {
  const list = (await client.list()).filter((f) => !f.flags?.has('\\Noselect') && !f.flags?.has('\\NonExistent')), use = (u) => list.find((f) => f.specialUse === u)
  const all = use('\\All'), junk = use('\\Junk')
  const from = all && client.capabilities.has('X-GM-EXT-1') ? [all] : [list.find((f) => f.path.toUpperCase() === 'INBOX'), use('\\Sent')]
  return [...from.filter(Boolean).map((f) => ({ path: f.path, spam: false, sent: f.specialUse === '\\Sent' })), ...(junk ? [{ path: junk.path, spam: true, sent: false }] : [])]
}

/** Why the box did not open, as screen 27 names it. `no_app_passwords` is our own conclusion: Google never says it. */
export function troubleOf(e, box, caller, env) {
  const at = now()
  if (!e?.authenticationFailed) return { code: 'server_silent', at, retryAt: at + AGAIN }
  return { code: box.worked ? 'password_revoked' : box.google && box.account === 'organisation' ? 'no_app_passwords' : 'password_wrong', at, key: mailboxKeyTime(caller, env) }
}

/** Opens the box, runs `run(client, box)`, closes it. A refusal becomes a trouble of the state; whatever breaks later is «the server is silent». */
export async function withBox(caller, box, run, env) {
  let client
  try {
    client = await openImap(box, mailboxKey(caller, env))
    return { got: await run(client) }
  } catch (e) {
    // a line that broke or a server that said «no» is a trouble of the box; anything else is a defect of ours and must be seen
    if (client && !(e?.code || e?.responseStatus || e?.authenticationFailed)) throw e
    return { trouble: troubleOf(e, box, caller, env) }
  } finally { client?.close() }
}

export const settingsOf = (box) => ({ on: box.on, ...SETTINGS, ...box.settings, ...(box.name ? { name: box.name } : {}), notYet: NOT_YET })
/** What decides when the digest is said: the clock, the switch, since when it holds, what was said already. */
export const digestOf = (box, s) => ({ zone: zoneOf(box), digest: settingsOf(box).digest, since: Math.max(s.first?.ended ?? Infinity, box.digestSet ?? 0), said: s.word?.digest })
/** The same hour for the one word a day about the mailings (step 6.5): by the switch of that rule, also when the digest is off. Switched on after the hour — from the next day. */
export async function offersHour(caller, box, s, env) {
  const offers = (await taught(caller, ['ready'], env)).find((r) => r.id === 'offers')?.body, { said } = s, o = digestOf(box, s)
  return { ...o, digest: { on: offers?.chat === true, at: o.digest.at }, since: Math.max(o.since, offers?.set ?? 0), said: said?.offers }
}
/**
 * The next look: ten minutes after the last one, and at the hour of the digest itself (step 4.4) — so that hour needs no timer of its own. A look that began before the hour and ended after it is not the
 * digest's: another begins at once.
 */
async function nextLook(caller, box, s, env) {
  const at = now(), usual = (Math.max(s.looked ?? 0, s.tried ?? 0) || at) + (s.looked ? EVERY : 0)
  if (!s.first?.ended) return usual
  return Math.min(usual, ...[digestOf(box, s), await offersHour(caller, box, s, env)].map((o) => { const due = digestDue(o, at); return due && (s.began ?? 0) < due.to ? due.to : digestNext(o, at) ?? Infinity }))
}
/** Why nobody opens this box now, however much they ask. `hold` is the last: a password that is missing is asked for while the box is on hold too. @returns {'off' | 'no_password' | 'hold' | null} */
export const shutBy = (box, caller, env) => (!box.on ? 'off' : !hasMailboxKey(caller, env) ? 'no_password' : box.hold ? 'hold' : null)
/** `trouble` of the state still stands: a refused password — until the vault changes, a limit — until its hour. */
const stands = (t, caller, env) => t && (t.key !== undefined ? t.key === mailboxKeyTime(caller, env) : !t.until || t.until > now())

/** The letters the router has not read yet, in words: a mailbox of months is paid by parts (`LOOK_MOST`, `DAY_MOST`), so the person sees that nothing is lost. None — null. */
async function leftOf(of, box, s, w, env) {
  const letters = await countOwed(of, 'sorted_at', env)
  if (!letters) return null
  const full = s.routed?.day === timeIn(now(), zoneOf(box)).day && s.routed.n >= DAY_MOST, [title, why] = w.left(letters, full, { look: LOOK_MOST, day: DAY_MOST })
  return { letters, title, why }
}
/** The same for a door that shows letters. A box nobody reads now has nothing to say of it. */
export const leftIn = async (caller, box, lang, env) => (box.on && !box.hold ? leftOf({ caller, box: box.id }, box, await readState(caller, env), wordsOf(lang), env) : null)
/** The state of the box as the screens 7–10 and 27 show it; no line to the server is opened. */
export async function view(caller, lang, env = process.env) {
  const box = await readBox(caller, env), w = wordsOf(lang), key = { ...MAILBOX_KEY }
  if (!box) return { ok: true, state: 'none', password: hasMailboxKey(caller, env), key, reader: 'claude', reasons: [], boxesMax: 1 }
  const s = await readState(caller, env), password = hasMailboxKey(caller, env), trouble = stands(s.trouble, caller, env) ? s.trouble : null
  const first = { since: box.since, total: 0, done: 0, ended: null, letters: 0, mailings: 0, notices: 0, access: 0, important: 0, rest: 0, ...s.first }
  const troubles = [...(box.on ? (password && trouble ? [trouble] : []) : [{ code: 'off_by_you', at: box.offAt }])]
  return {
    ok: true, state: !box.on ? 'off' : !password ? 'no_password' : trouble ? 'trouble' : first.ended ? 'working' : 'first_pass',
    hold: box.hold, box: { id: box.id, address: box.address, name: box.name, provider: box.provider, account: box.account, passwordPage: box.passwordPage }, password, key, reader: 'claude', consentAt: box.consentAt,
    looked: s.looked ?? null, next: box.hold || !box.on || !password || trouble?.key !== undefined ? null : trouble?.retryAt ?? await nextLook(caller, box, s, env), first, trial: await trialOf(caller, box, env), left: box.on && !box.hold ? await leftOf({ caller, box: box.id }, box, s, w, env) : null,
    reasons: troubles.map((r) => { const [title, why] = w.reasons[r.code](box, r); return { code: r.code, title, why, at: r.at, ...(r.retryAt ? { retryAt: r.retryAt } : {}), ...(r.until ? { until: r.until } : {}), sure: r.code !== 'no_app_passwords' } }),
    settings: settingsOf(box), counts: { closed: (await closedRows(caller, env)).filter((c) => c.on).length, rules: (await senderRules(caller, env)).length }, boxesMax: 1,
  }
}

/** Why nobody reads the box until its person does something, in words; null — it is read. A server that is silent for a while is no such thing: `looked` tells of it. `hold: false` — for the trial, which lives on a box on hold. @returns {Promise<string | null>} */
export async function shutWords(caller, lang, env, { hold = true } = {}) {
  const box = await readBox(caller, env), w = wordsOf(lang), t = box && (await readState(caller, env)).trouble, say = (code, x) => w.reasons[code](box, x).join('. ')
  const shut = box ? shutBy(hold ? box : { ...box, hold: false }, caller, env) : 'no_box'
  if (shut) return shut === 'off' ? say('off_by_you', { at: box.offAt }) : typeof w.refuse[shut] === 'function' ? w.refuse[shut]() : w.refuse[shut]
  return t?.key !== undefined && stands(t, caller, env) ? say(t.code, t) : null
}

/**
 * A door opens the box for a person who waits. 🔒 A password that was refused is not tried again, here as in a look: ten wrong ones, and Google locks the account.
 * @returns {Promise<{ got: any } | { refused: 'off' | 'no_password' | 'hold' | 'server_silent', detail?: any }>}
 */
export async function openFor(caller, lang, env, run) {
  const box = await readBox(caller, env), had = (await readState(caller, env)).trouble, say = (t) => wordsOf(lang).reasons[t.code](box, t)
  const shut = shutBy(box, caller, env)
  if (shut) return { refused: shut }
  if (had?.key !== undefined && had.key === mailboxKeyTime(caller, env)) return { refused: 'no_password', detail: say(had) }
  const r = await withBox(caller, box, (client) => run(client, box), env)
  if (!r.trouble) return r
  if (r.trouble.key !== undefined) await patch(caller, 'state', { tried: now(), trouble: r.trouble }, env)
  return { refused: r.trouble.key !== undefined ? 'no_password' : 'server_silent', detail: say(r.trouble) }
}

/** A refusal of any door. */
export const refuse = (status, error, lang, detail) => { const w = wordsOf(lang).refuse[error]; return { status, body: { ok: false, error, why: typeof w === 'function' ? w(detail) : w, ...(error === 'no_password' ? { key: { ...MAILBOX_KEY } } : {}) } } }
/** The work of a door; the base of the node is silent — the door says so, and the mail is as it was. @template {(...a: any[]) => Promise<any>} T @param {T} run @returns {T} */
export const door = (run) => /** @type {T} */ (async (...a) => { try { return await run(...a) } catch (e) { if (e instanceof StoreSilent) return refuse(503, 'store_silent', langOf(a[0]?.lang ?? (typeof a[1] === 'string' ? a[1] : undefined))); throw e } })
