// ONE LETTER, OR THE TALK AROUND IT, OPENED (steps 3.2, 10.7; screen 9). A letter is asked for by its own number, so wherever its person has moved it, it is found; in the bin or nowhere — `gone`. The words are read from the mailbox at the minute they are asked for and go out with the answer: 🔒 they are kept nowhere and written into no log. No link
// is opened, no picture is loaded, no attached file is read. Who is closed now is left behind by the heads, before a subject is asked for.
import { foldersOf, openFor, refuse } from './box.mjs'
import { closedBy, closedList } from './closed.mjs'
import { attached } from './letter.mjs'
import { lookFor, placesOf, sweepLeft } from './left.mjs'
import { cardOf } from './lists.mjs'
import { beside } from './lock.mjs'
import { boxIn, isName, isTalk, nameOf, numberIn } from './names.mjs'
import { openHeads, wordsOfMails } from './read.mjs'
import { letters as rowsOf, readBox } from './store.mjs'
import { recordOf } from './tell.mjs'
import { readThreads } from './threads.mjs'

export const LETTERS = 5
export const LONG = 6000
const BYTES = 65_536
const line = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 90) || null
/** A card for a talk that is not kept: older than the box. It has no order, and none is made up. */
export function strayCard(id, letters) {
  const last = letters[0], other = letters.find((l) => !l.mine) ?? null, to = last?.to
  return { id, mails: letters.map((l) => l.mail), at: last.mail.at, topic: null, state: null, request: false, line: line(last.subject), term: null, amount: null, sure: false, by: null, who: other ? other.from.name ?? other.from.address : to?.name ?? to?.address ?? null, address: other ? other.from.address : to?.address ?? null, files: last.files, row: strayRow(last, numberIn(boxIn(id), id)), ...(last.access ? { code: true } : {}) }
}

/**
 * The newest letters of a talk with their words. @param {{ f: string, u: number }[] | null} mails — the marks of its card; null — the box is asked for the talk
 * @returns {Promise<{ letters: { mail: any, mine: boolean, from: any, to?: any, subject: string, text: string | null, access?: true, files: string[], short?: true }[], shut: number }>} the newest first
 */
export async function lettersOfTalk(client, box, id, mails, closed, { most = LETTERS, bytes = BYTES } = {}) {
  const where = new Map(), junk = new Set()
  if (mails) for (const x of [...mails].sort((a, b) => b.at - a.at).slice(0, most)) where.set(x.f, [...(where.get(x.f) ?? []), x.u])
  else if (isTalk(box, id)) for (const f of await foldersOf(client)) {
    if (f.spam) junk.add(f.path)
    const lock = await client.getMailboxLock(f.path, { readOnly: true })
    try { const uids = client.mailbox.exists ? (await client.search({ threadId: numberIn(box.id, id) }, { uid: true })) || [] : []; if (uids.length) where.set(f.path, uids.slice(-50)) } finally { lock.release() }
  }
  let heads = [], shut = 0
  for (const [path, uids] of where) { const r = await openHeads(client, path, uids, closed, box); heads.push(...r.heads); shut += r.shut }
  heads = heads.sort((a, b) => b.mail.at - a.mail.at || b.mail.u - a.mail.u).slice(0, most)
  const words = new Map()
  for (const path of new Set(heads.map((h) => h.mail.f))) for (const [u, l] of await wordsOfMails(client, path, heads.filter((h) => h.mail.f === path).map((h) => h.mail), closed, { bytes })) words.set(`${path} ${u}`, l)
  return { letters: heads.flatMap((h) => { const l = words.get(`${h.mail.f} ${h.mail.u}`); return l ? [beside(l, { mail: { ...h.mail, ...(mails?.find((x) => x.m === h.mail.m)?.spam || junk.has(h.mail.f) ? { spam: true } : {}) }, mine: Boolean(h.mail.me), sent: h.to, proven: h.proven })] : [] }), shut }
}

const DAY = 86_400
/**
 * Where a letter lies now. Gmail is asked by the number; another server knows no such number, so its row says where and when it was read last: that place first, then its days in every other folder. Heads alone, without a subject.
 * @param {string} n its number @param {any} row its row in the base, if there is one @returns {Promise<ReturnType<typeof import('./threads.mjs').headOf> | null>}
 */
async function findLetter(client, box, n, row) {
  const at = async (f, uids) => { const h = (await openHeads(client, f.path, uids, [], box)).heads.find((x) => x.mail.n === n); return h ? { ...h, mail: { ...h.mail, ...(f.spam ? { spam: true } : {}) } } : null }
  const ask = async (f, what) => { const lock = await client.getMailboxLock(f.path, { readOnly: true }); try { return client.mailbox.exists ? (await client.search(what, { uid: true })) || [] : [] } finally { lock.release() } }
  if (!box.google && !row) return null // its number is counted from its head and cannot be asked for
  const places = box.google ? await foldersOf(client) : await placesOf(client), known = !box.google && places.find((f) => f.path === row.folder), here = known && await at(known, [row.uid])
  if (here) return here
  const what = box.google ? { emailId: n } : { since: new Date((row.at - DAY) * 1000), before: new Date((row.at + 2 * DAY) * 1000) }
  for (const f of places) { const h = await at(f, await ask(f, what)); if (h) return h }
  return null
}
/** The row of a letter that is not in the base, older than the box: what its head says, and nothing is made up. @param {any} l as `lettersOfTalk` gives it @param {string | null} thread the number of its talk */
function strayRow(l, thread) {
  const face = l.mine ? l.to : l.from
  return { letter: l.mail.n, thread, mine: l.mine, at: l.mail.at, address: l.from.address, sent_to: l.sent, proven: l.proven, job: null, answers: null, who: face?.name ?? face?.address ?? null, firm: null, about: null, gist: null, kind: l.access ? 'access' : 'letter', language: null, topic: null, state: null, request: null, steps: null, term: null, amount: null, sum: null, currency: null, place: null, numbers: [], files: attached(l), urgent: false, spam: l.mail.spam === true, sure: null }
}

/** The door's answer: the letter alone, with `talk` — the newest ones of its talk and their card. @returns {Promise<{ status: number, body: any }>} */
export async function openLetter(caller, id, lang, env, { talk = false } = {}) {
  if (!isName(id)) return refuse(422, 'bad_input', lang, 'id')
  const box = await readBox(caller, env), closed = await closedList(caller, env), n = numberIn(box.id, id)
  if (n === null) return refuse(404, 'gone', lang) // of a mailbox that is not here any more
  const [row] = await rowsOf({ caller, box: box.id }, { letters: [n] }, env)
  const r = await openFor(caller, lang, env, async (client) => {
    const head = await findLetter(client, box, n, row)
    if (!head) { if (row) await lookFor(caller, client, [row], env); return { why: 'gone' } }
    if (closedBy(closed, { addresses: [head.from, ...(head.mail.me ? head.to : [])].filter(Boolean), folders: head.folders })) return { why: 'closed' }
    const thread = row ? nameOf(box.id, row.thread) : head.talk, [own] = (await lettersOfTalk(client, box, thread, [head.mail], closed)).letters
    if (!own || !talk) return { head, own, thread, letters: own ? [own] : [] }
    // Gmail is asked for the talk by its number, for its letters may have moved too; elsewhere the marks of the card, and this one where it was found
    const kept = (await readThreads(caller, env, { ids: [thread] })).cards[thread], { letters } = await lettersOfTalk(client, box, thread, isTalk(box, thread) ? null : (kept?.mails ?? [head.mail]).map((x) => (x.n === n ? { ...x, f: head.mail.f, u: head.mail.u } : x)), closed)
    return { head, own, thread, letters, card: kept ?? strayCard(thread, letters) }
  })
  if (r.refused) return refuse(r.refused === 'server_silent' ? 503 : 412, r.refused, lang, r.detail)
  const { why, head, own, thread, letters, card: c } = r.got
  // the person threw it out: it leaves the day and the search at once, not at the next look
  if (why === 'gone' && row) await sweepLeft(caller, env)
  if (why || !own) return why === 'closed' ? refuse(403, 'closed', lang) : refuse(404, 'gone', lang)
  const cut = (l) => (l.text?.length ?? 0) > LONG || l.short === true, face = own.mine ? own.to : own.from, known = row ?? strayRow(own, numberIn(box.id, thread))
  const record = recordOf({ ...known, ...(own.access ? { kind: 'access' } : {}), who: known.who ?? face?.name ?? face?.address ?? null, spam: own.mail.spam === true }, box, caller, lang)
  return {
    status: 200, body: {
      ok: true, ...(talk ? { card: await cardOf(caller, c, lang, env) } : {}), record,
      letters: letters.map((l) => ({ id: nameOf(box.id, l.mail.n), mine: l.mine, from: l.from.name ?? l.from.address, address: l.from.address, at: l.mail.at, text: l.text?.slice(0, LONG).replace(/[\ud800-\udbff\ufffd]+$/, '') ?? null, cut: cut(l), files: l.files, spam: l.mail.spam === true })),
      gmail: record.gmail,
    },
  }
}
