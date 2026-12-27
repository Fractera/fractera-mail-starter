// WHOM A REPLY GOES TO (step 5.3): the heads of one correspondence, read this minute, and by them alone — never by a model — the address, the subject and the letter that is answered. 🔒 Whoever is closed now is
// known by the head; the subject of a closed letter is not asked for.
import { foldersOf } from './box.mjs'
import { closedBy } from './closed.mjs'
import { addressesOf, headersOf, isMailing, isRobot } from './letter.mjs'
import { asWritten, clean } from './lock.mjs'
import { isTalk, numberIn } from './names.mjs'
import { secretsIn } from './read.mjs'
import { headOf, HEADERS } from './threads.mjs'

const MOST = 50
const ID = /<[^<>\s]+>/g
const oneLine = (s) => String(s ?? '').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim()
/** A name that carries an address («boss@work») would hide the one the letter goes to. */
const nameOf = (x) => { const n = oneLine(clean(x?.name)).slice(0, 80); return n && !n.includes('@') ? n : null }

/**
 * @param {{ f: string, u: number, spam?: true }[] | null} mails the marks of its card; Gmail is asked for the whole talk by its number, closed letters of it too
 * @returns {Promise<any[]>} the oldest first: what `headOf` gives and `shut`, `replyTo`, `id`, `refs` as the wire has them, `mailing`; of the open ones `subject`, `fromName`, `replyName` too
 */
export async function headsOfTalk(client, box, id, mails, closed) {
  const folders = await foldersOf(client), where = new Map()
  if (isTalk(box, id)) for (const f of folders) {
    const lock = await client.getMailboxLock(f.path, { readOnly: true })
    try { const uids = client.mailbox.exists ? (await client.search({ threadId: numberIn(box.id, id) }, { uid: true })) || [] : []; if (uids.length) where.set(f.path, uids.slice(-MOST)) } finally { lock.release() }
  } else for (const x of (mails ?? []).slice(-MOST)) where.set(x.f, [...(where.get(x.f) ?? []), x.u])
  const all = []
  for (const [path, uids] of where) {
    const folder = folders.find((f) => f.path === path) ?? { path }, open = [], lock = await client.getMailboxLock(path, { readOnly: true })
    try {
      const here = (await client.fetchAll(uids.join(','), { uid: true, flags: true, internalDate: true, size: true, ...(box.google ? { labels: true, threadId: true } : {}), headers: [...HEADERS, 'reply-to'] }, { uid: true })).map((m) => {
        const h = headersOf(m.headers), head = headOf(m, folder, box)
        return { ...head, shut: Boolean(closedBy(closed, { addresses: [head.from, ...(head.mail.me ? head.to : [])].filter(Boolean), folders: head.folders })), replyTo: addressesOf(h['reply-to'])[0] ?? null, id: (h['message-id'] ?? '').match(ID)?.[0] ?? null, refs: `${h.references ?? ''}`.match(ID) ?? `${h['in-reply-to'] ?? ''}`.match(ID) ?? [], mailing: isMailing(h) }
      }).filter((h) => !h.draft)
      open.push(...here.filter((h) => !h.shut))
      if (open.length) for (const m of await client.fetchAll(open.map((h) => h.mail.u).join(','), { uid: true, envelope: true }, { uid: true })) Object.assign(open.find((h) => h.mail.u === m.uid) ?? {}, { subject: asWritten(oneLine(m.envelope?.subject)), fromName: nameOf(m.envelope?.from?.[0]), replyName: nameOf(m.envelope?.replyTo?.[0]) })
      all.push(...here)
    } finally { lock.release() }
    // a subject has passed the lock by itself; of a letter that is closed whole there is none
    if (open.length) { const secret = await secretsIn(client, path, open.map((h) => h.mail), closed); for (const h of open) if (secret.has(h.mail.u)) h.subject = '' }
  }
  return all.sort((a, b) => a.mail.at - b.mail.at || a.mail.u - b.mail.u)
}

const RE = /^\s*(?:re|rv|отв|на|aw|sv)\s*(?:\[\d+\])?\s*:\s*/i
/** One subject, whatever number of «Re:» stands before it. */
export const bare = (s) => { let x = oneLine(s); while (RE.test(x)) x = x.replace(RE, ''); return x }
/** Gmail holds a talk together only while the subject is the same (Gmail Help 5900). */
export const subjectOf = (s) => (RE.test(s) ? oneLine(s) : `Re: ${oneLine(s)}`.trim())
export const nobodyReads = (address) => isRobot({}, address) || /^(?:donotreply|no-?responder|bounces?|bounce\+.*)@/.test(address ?? '')

/** The letter that is answered: the last one that is not the person's and not a robot's «we have got it». @returns {{ error: 'closed' | 'nobody_reads' | 'nobody_wrote' } | { to: { name: string | null, address: string }, subject: string, parent: any }} */
export function answerOf(heads, box, closed) {
  const parent = heads.findLast((h) => !h.mail.me && h.mail.k !== 'auto')
  if (!parent) return { error: 'nobody_wrote' }
  if (parent.shut) return { error: 'closed' }
  const other = parent.replyTo && parent.replyTo !== box.address && parent.replyTo !== parent.from, address = other ? parent.replyTo : parent.from
  if (!address || parent.mailing || nobodyReads(address)) return { error: 'nobody_reads' }
  if (closedBy(closed, { addresses: [address], folders: [] })) return { error: 'closed' }
  return { to: { name: other ? parent.replyName : parent.fromName, address }, subject: subjectOf(parent.subject), parent }
}
/** Everybody who stands in the talk, but the person and whoever is closed. */
export const peopleOf = (heads, box, closed) => new Set(heads.filter((h) => !h.shut).flatMap((h) => [h.from, h.replyTo, ...h.to]).filter((a) => a && a !== box.address && !closedBy(closed, { addresses: [a], folders: [] })))
