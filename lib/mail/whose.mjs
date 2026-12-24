// WHOSE LETTER IS IT (core step 1011-7; Roma, 2026-12-24, Telegram 4167: «агент … точно должен понимать что несмотря то что она в спаме и текст у него не поймёшь какой это всё-таки ответ …
// от одного из партнёров»). By code, no model, never by the words of the letter: 1) it answers OUR Message-ID · 2) it came to the correspondent's own address (the tag) · 3) its sender is the
// address we wrote to, or its domain, and the mail server proved the sender. Nothing of these — it may be an answer, and may be a stranger who calls himself Pedro: it is never applied, only shown.
// Pure: no mailbox, no clock.
import { domainOf, isPublic } from './hosts.mjs'
import { tagged } from './letter.mjs'

/** @typedef {{ key: string, address: string, id: string, tag: string, at: number, ms?: number }} Sent — a letter of ours that may be answered */
/** @typedef {{ id: string, from: string | null, name: string | null, to: string[], refs: string[], at: number, spam: boolean, headers: Map<string, string>, type: string }} Came */

// two letters may go out within one second: the finer clock tells which was the last (✗ 24 Dec: the answer went to the first)
const when = (x) => x.ms ?? x.at * 1000
const last = (list) => list.reduce((a, b) => (!a || when(b) > when(a) ? b : a), null)
const head = (m, k) => String(m.headers.get(k) ?? '').toLowerCase()

/** The mail server says that the sender's domain is the sender's (RFC 8601): DMARC passed, or DKIM of that very domain. Only the topmost line is our server's own; a letter brings what it likes below. */
export function senderProven(m) {
  const own = head(m, 'authentication-results'), domain = domainOf(m.from)
  if (/\bdmarc=pass\b/.test(own)) return true
  const signed = [...own.matchAll(/\bdkim=pass\b[^;]*?header\.(?:d|i)=@?([a-z0-9.-]+)/g)].map((x) => x[1])
  return signed.some((d) => d === domain || domain.endsWith(`.${d}`))
}
/** A robot wrote it: «we have received your request», «I am on holiday» (RFC 3834). No answer of a person. */
export const isRobot = (m) => { const a = head(m, 'auto-submitted'); return Boolean((a && a !== 'no') || m.headers.has('x-autoreply') || m.headers.has('x-autorespond') || /auto_reply/.test(head(m, 'precedence'))) }
/** A mailing: nobody answers a person by it. */
export const isMailing = (m) => m.headers.has('list-unsubscribe') || m.headers.has('list-id') || /\b(bulk|list|junk)\b/.test(head(m, 'precedence'))
/** The mail server's own notice that a letter did not arrive (RFC 3464). */
export const isNotice = (m) => (/multipart\/report/.test(m.type) && /delivery-status/.test(m.type)) || m.headers.has('x-failed-recipients') || /^(mailer-daemon|postmaster)@/i.test(m.from ?? '')

/**
 * @param {Came} m @param {Sent[]} sent @param {{ address: string, plus?: boolean }} box
 * @returns {{ sort: 'answer' | 'robot' | 'notice', by: string, sent: Sent } | { sort: 'maybe' | 'none' }}
 */
export function whose(m, sent, box) {
  if (!sent.length || m.from === box.address.toLowerCase()) return { sort: 'none' }
  const refs = new Set(m.refs), to = new Set(m.to.map((x) => x.toLowerCase()))
  const byId = last(sent.filter((s) => refs.has(s.id)))
  // every letter to one correspondent has the same tag: the last of them is answered
  const byTag = byId ? null : last(sent.filter((s) => to.has(tagged(box.address, s.tag).toLowerCase())))
  const older = sent.filter((s) => s.at <= m.at + 300), same = older.filter((s) => s.address === m.from), house = older.filter((s) => domainOf(s.address) === domainOf(m.from) && !isPublic(s.address))
  // in the inbox the server has let the sender through; out of the spam a bare name proves nothing
  const bySender = byId || byTag || !(same.length || house.length) || (m.spam && !senderProven(m)) || /\bdmarc=fail\b/.test(head(m, 'authentication-results')) ? null : last(same.length ? same : house)
  const found = byId ?? byTag ?? bySender, by = byId ? 'reply' : byTag ? 'tag' : 'sender'
  if (isNotice(m)) return byId ? { sort: 'notice', by, sent: byId } : { sort: 'none' }
  if (found) return { sort: isRobot(m) ? 'robot' : 'answer', by, sent: found }
  return isRobot(m) || isMailing(m) || !older.length ? { sort: 'none' } : { sort: 'maybe' }
}

const QUOTE = [/^\s*-{2,}\s*(original message|mensaje original|исходное сообщение|пересылаемое сообщение|ursprüngliche nachricht|message d'origine|messaggio originale)\s*-{2,}\s*$/i, /^\s*_{10,}\s*$/]
/** The words of this letter alone: what it quotes of ours goes. A line that opens a quote («On … wrote:», in any language) ends with a colon and stands right before «>». Pure. */
export function ownWords(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n')
  let cut = lines.findIndex((l) => QUOTE.some((re) => re.test(l)))
  if (cut < 0) cut = lines.length
  const q = lines.findIndex((l, i) => i < cut && /^\s*>/.test(l) && lines.slice(i, cut).every((x) => /^\s*>/.test(x) || !x.trim()))
  if (q >= 0) {
    let from = q
    while (from > 0 && !lines[from - 1].trim()) from--
    // the opening line may be broken in two
    if (/:\s*$/.test(lines[from - 1] ?? '')) { from--; if (from > 0 && lines[from - 1].trim() && !/[.!?]\s*$/.test(lines[from - 1]) && /\d/.test(lines[from - 1]) && !/\d/.test(lines[from])) from-- }
    cut = from
  }
  const own = lines.slice(0, cut).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return own || lines.filter((l) => !/^\s*>/.test(l)).join('\n').trim()
}
