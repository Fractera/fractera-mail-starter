// WHAT A PERSON HAS NOT SEEN YET (step 6.4; screens 29-32): counted from the marks of the letters, never from words. The bar of a rule is the second from which its letters count (`barsOf`, groups.mjs).
// `got` — when we read the head, `seen` — when the letter was read: in the group or in the mail program itself. 🔒 In the mailbox nothing becomes read by us: it is only asked, the folder opened read-only.
import { now } from './store.mjs'
import { changeThreads, readThreads } from './threads.mjs'

const MANY = 500
/** The person's own word, not their robot's, came later: they have read what stood before it. */
const wroteAfter = (c, at) => c.mails.some((x) => x.me && x.k !== 'auto' && x.at > at) || (c.sent ?? []).some((s) => s.at > at)
/**
 * The letters of a correspondence that nobody has seen. `since` — a list goes on from that second: what was seen after it still stands where it stood, or the second page would lose rows.
 * @param {import('./threads.mjs').Card} c @param {number} bar
 */
export const unreadOf = (c, bar, since = Infinity) => c.mails.filter((x) => !x.me && !x.spam && x.got && x.at > bar && (!x.seen || x.seen >= since) && !wroteAfter(c, x.at))
/** Of all cards of a rule. */
export const countUnread = (cards, bar) => cards.reduce((n, c) => n + unreadOf(c, bar).length, 0)

/** When the last of them was read: seen, or answered by the person. @returns {number | null} */
export const readAtOf = (cards, bar) => cards.flatMap((c) => c.mails.filter((x) => !x.me && x.got && x.at > bar).map((x) => x.seen ?? Math.min(...[...c.mails.filter((y) => y.me && y.k !== 'auto'), ...(c.sent ?? [])].map((y) => y.at).filter((at) => at > x.at)))).filter(Number.isFinite).reduce((a, b) => Math.max(a, b), 0) || null
/** Puts `seen` on these letters, by the card and the letter; the first second stays. */
async function markSeen(caller, list, env) {
  const at = now()
  if (list.length) await changeThreads(caller, (t) => { for (const { id, m } of list) for (const x of t.cards[id]?.mails ?? []) if (x.m === m && !x.seen) x.seen = at }, env, { ids: [...new Set(list.map((x) => x.id))] })
}
/** The person opened the group: every letter of it is seen, in every other rule too. */
export const seeAll = (caller, cards, bar, env) => markSeen(caller, cards.flatMap((c) => unreadOf(c, bar).map((x) => ({ id: c.id, m: x.m }))), env)

/** What was read in the mail program, or is not in its folder any more. Only letters unread in some rule are asked about, one search a folder. @param {Map<string, number>} bars */
export async function seeRead(caller, client, bars, env) {
  const open = Object.values((await readThreads(caller, env)).cards).flatMap((c) => {
    const bar = Math.min(...(c.rules ?? []).map((id) => bars.get(id) ?? Infinity))
    return unreadOf(c, bar).map((x) => ({ id: c.id, m: x.m, f: x.f, u: x.u }))
  }), read = []
  for (const f of new Set(open.map((x) => x.f))) {
    const here = open.filter((x) => x.f === f), lock = await client.getMailboxLock(f, { readOnly: true })
    try {
      for (let i = 0; i < here.length; i += MANY) {
        const part = here.slice(i, i + MANY), still = client.mailbox.exists ? await client.search({ seen: false, uid: part.map((x) => x.u).join(',') }, { uid: true }) : []
        // no list is no answer: nothing is known of these letters
        if (Array.isArray(still)) read.push(...part.filter((x) => !still.includes(x.u)))
      }
    } finally { lock.release() }
  }
  await markSeen(caller, read, env)
}
