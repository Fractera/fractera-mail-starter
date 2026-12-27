// WHOSE LETTERS ARE NOT READ (step 2.4). 🔒 Code drops them BEFORE any model and before their subject or text is fetched at all; a count is kept. A letter of the person TO a closed address is closed
// too, and what an open letter forwards of a closed sender is cut away.
import { domainOf, ownWords } from './letter.mjs'
import { closedRows, kindsOf } from './store.mjs'

const HOST = /^[^\s@"'<>(),;:/]+\.[^\s@"'<>(),;:./]{2,63}$/
/** «a@b.c» — an address; «@b.c» or «b.c» — a domain with everything under it; anything else — a folder of the mailbox. @returns {{ kind: 'address' | 'domain' | 'folder', value: string } | null} */
export function closedValue(raw) {
  const v = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!v || v.length > 190) return null
  const low = v.toLowerCase(), bare = low.replace(/^@/, '')
  if (/^[^\s@]+@[^\s@]+$/.test(low) && HOST.test(domainOf(low))) return { kind: 'address', value: low }
  if (HOST.test(bare)) return { kind: 'domain', value: `@${bare}` }
  return v.includes('@') ? null : { kind: 'folder', value: v }
}
const under = (address, domain) => { const d = domainOf(address), want = domain.slice(1); return d === want || d.endsWith(`.${want}`) }
const hits = (c, address) => (c.kind === 'address' ? address === c.value : c.kind === 'domain' && under(address, c.value))

/** The entry that closes this letter, or null. */
export const closedBy = (list, { addresses, folders }) => list.find((c) => c.on && (c.kind === 'folder' ? folders.some((f) => f.toLowerCase() === c.value.toLowerCase()) : addresses.some((a) => hits(c, a)))) ?? null
/** A code to sign in comes from a robot: only of its letters the words are read to know whether a subject may be shown. Of the others the subject passes the lock by itself. @param {{ k?: string, me?: true }} mail */
const mayBeAccess = (mail) => !mail.me && ['notice', 'auto'].includes(mail.k ?? '')
/**
 * The senders the person closed, and with them the letters closed by their kind (the mend of 10.7): `access(mails)` — of these marks the numbers of those with a key or a code to sign in, as the base knows them, and `ask` — the marks nobody judged yet
 * and whose words must be read to know (10.9). 🔒 Every reader of words and subjects needs this list and asks it (`read.mjs`, and `talk.mjs` through it), so such a letter gives who and when. A list made by hand has no `access`, and the reader stops.
 * @returns {Promise<any[] & { access: (mails: any[]) => Promise<{ known: Set<string>, ask: any[] }> }>}
 */
export const closedList = async (caller, env) => Object.defineProperty(await closedRows(caller, env), 'access', { value: async (mails) => {
  const kinds = await kindsOf(caller, mails.map((x) => x.n), env)
  return { known: new Set([...kinds].filter(([, k]) => k === 'access').map(([n]) => n)), ask: mails.filter((x) => !kinds.has(x.n) && mayBeAccess(x)) }
} })

const REPLY = /^\s*(re|fwd?|rv|tr|отв|пересл|на)\s*(\[\d+\])?\s*:/i
/** An open letter that carries a closed one inside: what comes from the first mark of the closed sender on is cut, and a subject that may be the closed letter's own goes. */
export function withoutClosed(list, { subject, text }) {
  const mark = (line) => { const low = line.toLowerCase(); return list.some((c) => c.on && c.kind !== 'folder' && low.includes(c.kind === 'domain' ? c.value.slice(1) : c.value)) }
  if (!mark(`${subject}\n${text}`)) return { subject, text: ownWords(text) }
  const own = ownWords(text).split('\n'), at = own.findIndex(mark)
  return { subject: REPLY.test(subject) || mark(subject) ? '' : subject, text: (at < 0 ? own : own.slice(0, at)).join('\n').trim() }
}
