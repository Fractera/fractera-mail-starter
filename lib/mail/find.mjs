// THE SEARCH IN THE WHOLE BOX (step 3.5; screen 18): when nothing at hand answers, the words the thought named are looked for in every letter there is, older than the box too. Gmail's own search does
// it (X-GM-RAW), another server looks through the texts. 🔒 Words only: whatever could be an operator is taken away. A closed sender is left behind by the heads, before a subject is asked for.
import { foldersOf } from './box.mjs'
import { beside } from './lock.mjs'
import { openHeads, wordsOfMails } from './read.mjs'

export const FOUND = 5
const HEADS = 60
export const wordsToFind = (s) => [...new Set((String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1))].slice(0, 8)

/** All the words first; nothing has them all — any of them. */
async function uidsOf(client, google, words) {
  const by = async (q) => (await client.search(q, { uid: true })) || []
  if (google) { const all = await by({ gmraw: words.join(' ') }); return all.length || words.length < 2 ? all : by({ gmraw: `{${words.join(' ')}}` }) }
  const each = []
  for (const w of words) each.push(await by({ text: w }))
  const all = each.reduce((a, b) => a.filter((u) => b.includes(u)))
  return all.length ? all : [...new Set(each.flat())]
}

/** @returns {Promise<{ letters: any[], shut: number }>} at most five letters, people before mailings, the newest first; `shut` — how many were of a closed sender */
export async function findLetters(client, box, find, closed) {
  const words = wordsToFind(find), heads = []
  let shut = 0
  if (!words.length) return { letters: [], shut }
  for (const f of await foldersOf(client)) {
    const lock = await client.getMailboxLock(f.path, { readOnly: true })
    let uids = []
    try { if (client.mailbox.exists) uids = await uidsOf(client, box.google, words) } finally { lock.release() }
    const r = await openHeads(client, f.path, [...uids].sort((a, b) => b - a).slice(0, HEADS), closed, box)
    shut += r.shut
    heads.push(...r.heads.map((h) => ({ ...h, mail: { ...h.mail, ...(f.spam ? { spam: true } : {}) } })))
  }
  const people = (h) => (h.mail.k === 'mailing' ? 1 : 0), best = heads.sort((a, b) => people(a) - people(b) || b.mail.at - a.mail.at).slice(0, FOUND), letters = []
  for (const path of new Set(best.map((h) => h.mail.f))) {
    const here = best.filter((h) => h.mail.f === path), got = await wordsOfMails(client, path, here.map((h) => h.mail), closed)
    for (const h of here) { const l = got.get(h.mail.u); if (l) letters.push(beside(l, { id: h.talk, mail: h.mail, mine: Boolean(h.mail.me), sent: h.to, proven: h.proven })) }
  }
  return { letters: letters.sort((a, b) => b.mail.at - a.mail.at), shut }
}
