// WHAT CODE SEES IN A LETTER (step 2). Pure: no mailbox, no clock, no model. Taken from the draft of core step 1011-7: a robot, a mailing, the sender's own words without what they quote.

export const oneLine = (v, n = Infinity) => String(v ?? '').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n)

/** The headers of a letter, unfolded, by lowercase name; of a repeated one the topmost — it is our own server's. @returns {Record<string, string>} */
export function headersOf(buffer) {
  const out = {}
  for (const line of String(buffer ?? '').replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const m = /^([A-Za-z0-9-]+):\s*(.*)$/.exec(line), k = m?.[1].toLowerCase()
    if (k && !(k in out)) out[k] = m[2]
  }
  return out
}
/** Every address of a raw From, To or Cc. The names around them may be encoded, the addresses never are. */
export const addressesOf = (raw) => [...String(raw ?? '').replace(/"(?:[^"\\]|\\.)*"/g, ' ').matchAll(/[^\s<>,;:"()[\]]+@[^\s<>,;:"()[\]]+/g)].map((m) => m[0].toLowerCase())
/** From names one sender; a decorated name may hold an address too («"boss@work" <thief@x>»): the last one, in the brackets, is the sender. */
export const senderOf = (raw) => addressesOf(raw).at(-1) ?? null
export const domainOf = (address) => String(address ?? '').split('@').at(-1).toLowerCase()

const h = (headers, k) => String(headers?.[k] ?? '').toLowerCase()
/** People write to this list and wait for each other's answers: a school group is no mailing. */
export const isGroup = (headers) => h(headers, 'list-post').includes('mailto:')
export const isMailing = (headers) => !isGroup(headers) && ('list-unsubscribe' in (headers ?? {}) || 'list-id' in (headers ?? {}) || /\b(bulk|list|junk)\b/.test(h(headers, 'precedence')))
/** «We have received your letter», «I am on holiday» (RFC 3834): no answer of a person, the talk stands where it stood. */
export const isAutoReply = (headers) => /auto-replied/.test(h(headers, 'auto-submitted')) || 'x-autoreply' in (headers ?? {}) || 'x-autorespond' in (headers ?? {}) || /auto_reply/.test(h(headers, 'precedence'))
export const isRobot = (headers, address) => (h(headers, 'auto-submitted') !== '' && h(headers, 'auto-submitted') !== 'no') || /^(no-?reply|do-?not-?reply|notifications?|notify|mailer-daemon|postmaster)\b/.test(String(address ?? ''))
/** @returns {'mailing' | 'notice' | 'letter'} */
export const kindOf = (headers, address) => (isMailing(headers) ? 'mailing' : isGroup(headers) ? 'letter' : isRobot(headers, address) ? 'notice' : 'letter')

/** The name under which Gmail writes what it found out about a sender. Of another provider we know no such name yet. */
export const GOOGLE = 'mx.google.com'
/**
 * Does the person's own mail server say that the sender is who they say (step 4.2)? `headers` hold the topmost `Authentication-Results`: a server writes its own above what came in the letter, and must
 * throw away a forged one that bears its name (RFC 8601, 5). 🔒 It counts only when it bears the name of `server` (7.1: a list of servers one trusts); of a server we do not know nothing is said.
 * What a stranger wrote may stand inside the line, quoted or in a comment: both go first; two different words of DMARC are no «yes». @returns {boolean | null}
 */
export function provenOf(headers, address, server) {
  let s = String(headers?.['authentication-results'] ?? '').replace(/"(?:[^"\\]|\\.)*"/g, ' ')
  if (!server || !s) return null
  if (s.length > 4000) return false // no server writes so much, and a stranger's thousand brackets are not worth a second
  for (let was = ''; was !== s;) { was = s; s = s.replace(/\([^()]*\)/g, ' ') }
  const [id, ...said] = s.split(';').map((x) => x.trim().toLowerCase())
  if (id.split(/\s+/)[0] !== server) return null
  const dmarc = said.filter((x) => /^dmarc\s*=/.test(x)), from = domainOf(address)
  return !/["()]/.test(s) && dmarc.length > 0 && dmarc.every((x) => { const d = /\bheader\.from\s*=\s*([^\s;]+)/.exec(x)?.[1]; return /^dmarc\s*=\s*pass\b/.test(x) && Boolean(d) && (from === d || from.endsWith(`.${d}`)) })
}
/** Is there a web address in this part of a letter — in its words or under a button. Only yes or no: the address itself goes nowhere. */
export const hasLinks = (raw, html = false) => /https?:\/\/|\bwww\.[a-z0-9]/i.test(html ? htmlWords(raw) : String(raw ?? '')) || (html && /<(?:a|area)\b[^<>]*\bhref\s*=\s*["']?\s*(?!mailto:|tel:|sms:|cid:)[^\s"'>#]/i.test(raw))

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€' }
/** The words of an HTML letter. What it quotes of an earlier letter goes with its container. A tag never runs over the next «<»: a letter of ninety thousand open tags held the server for long. */
export function htmlWords(html) {
  let s = String(html ?? '').replace(/<(script|style|head|title)\b[\s\S]*?(<\/\1>|$)/gi, ' ').replace(/<!--[\s\S]*?(-->|$)/g, ' ')
  const quote = s.search(/<blockquote\b|<div[^<>]*class="?[^"<>]*gmail_quote/i)
  if (quote > 0) s = s.slice(0, quote)
  return s.replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)\b[^<>]*>/gi, '\n').replace(/<[^<>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => { if (e[0] !== '#') return ENTITY[e.toLowerCase()] ?? ' '; const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : ' ' })
    .replace(/[ \t\u00a0\u200b-\u200d\u2060\ufeff\u00ad\u034f]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

const BORDER = /^\s*-{2,}\s*(original message|forwarded message|mensaje original|mensaje reenviado|исходное сообщение|пересылаемое сообщение|пересланное сообщение|ursprüngliche nachricht|message d'origine|messaggio originale)\s*-{2,}\s*$|^\s*_{10,}\s*$/i
/** The words of this letter alone. A line that opens a quote ends with a colon and stands right before «>». */
export function ownWords(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n')
  let cut = lines.findIndex((l) => BORDER.test(l))
  if (cut < 0) cut = lines.length
  const q = lines.findIndex((l, i) => i < cut && /^\s*>/.test(l) && lines.slice(i, cut).every((x) => /^\s*>/.test(x) || !x.trim()))
  if (q >= 0) {
    let from = q
    while (from > 0 && !lines[from - 1].trim()) from--
    if (/:\s*$/.test(lines[from - 1] ?? '')) { from--; if (from > 0 && lines[from - 1].trim() && !/[.!?]\s*$/.test(lines[from - 1]) && /\d/.test(lines[from - 1]) && !/\d/.test(lines[from])) from-- }
    cut = from
  }
  return lines.slice(0, cut).filter((l) => !/^\s*>/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** The core's door takes 20000 characters of an input. */
export const INPUT_MAX = 19_900

/** Every number of a text, also those written in groups: «1 238,20» is 1, 238, 20 and 123820. */
export const digits = (s) => { const t = String(s ?? ''); return new Set([...(t.match(/\d+/g) ?? []), ...(t.replace(/(\d)[\s.,\u00a0](?=\d)/g, '$1').match(/\d+/g) ?? [])].map((x) => x.replace(/^0+(?=\d)/, ''))) }
const SOON = /сегодня|завтра|понедельник|вторник|сред[ау]|четверг|пятниц|суббот|воскресень|недел|hoy|mañana|lunes|martes|miércoles|jueves|viernes|sábado|domingo|semana|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|week/i
/** A day the model named, if it is a real one, near the letter, and the letter speaks of it: by its number or by a word like «Sunday»; else null. */
export function termOf(raw, own, at) {
  const t = /^\d{4}-\d{2}-(\d{2})$/.exec(raw ?? ''), day = t ? Date.parse(`${raw}T00:00:00Z`) : NaN, away = (day - Date.parse(`${at}T00:00:00Z`)) / 86_400_000
  return t && Number.isFinite(day) && new Date(day).toISOString().startsWith(raw) && away >= -31 && away <= 400 && (digits(own).has(String(Number(t[1]))) || SOON.test(own)) ? raw : null
}
/** The numbers by which a day may be written. */
export const numbersOf = (day) => [String(Number(day.slice(8))), String(Number(day.slice(5, 7))), day.slice(0, 4)]
/** The states that need the person: only of such a letter may be said that it is urgent. */
export const WAITS = ['wait_me', 'act']
const TYPES = { 'image/jpeg': 'jpg', 'text/plain': 'txt', 'text/calendar': 'ics', 'application/msword': 'doc', 'application/vnd.ms-excel': 'xls' }
/** What is attached, as a record says it: the name after the lock, the kind by its ending or else by its type, the size as a file. Nothing of it was fetched. @param {{ files: readonly string[], parts?: { type: string, size: number | null }[] }} l a letter after the lock */
export const attached = ({ files, parts = [] }) => files.map((name, i) => ({ name, kind: /\.([a-z][a-z0-9]{1,4})$/i.exec(name)?.[1].toLowerCase() ?? TYPES[parts[i]?.type] ?? /\/([a-z0-9]{2,5})$/i.exec(parts[i]?.type ?? '')?.[1].toLowerCase() ?? null, size: parts[i]?.size ?? null }))
