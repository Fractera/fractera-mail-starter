// WHAT THE PERSON THREW OUT (the mends of 27 December, M2): a letter that is in their mailbox no more, or that they themselves put into the spam, waits for nobody. It leaves the day, the groups and the search, its vector with it; what stands
// in a matter of the caller stays there. One search a look finds the deleted ones among the letters that wait; any other is found when its own page is opened. The spam is seen by the reading itself (`putHeads`).
// 🔒 A silence is no «deleted»: a line that broke, a folder that did not open, a search that was refused, a folder whose numbers changed, a box that shows nothing at all — the letter stays. It leaves only by an answer that has others in it.
import { foldersOf } from './box.mjs'
import { markOffer, offersOn } from './offers.mjs'
import { openHeads } from './read.mjs'
import { marks, now, readBox, setLetters, waitingRows } from './store.mjs'
import { dropLeft } from './threads.mjs'

const MANY = 500, AT_ONCE = 50, MOST = 200, DAY = 86_400
/** Every folder a person keeps letters in: what lies in the bin is thrown away, a draft is no letter yet. */
export const placesOf = async (client) => (await client.list()).filter((f) => !['\\Noselect', '\\NonExistent'].some((x) => f.flags?.has(x)) && !['\\Trash', '\\Drafts'].includes(f.specialUse)).map((f) => ({ path: f.path, spam: f.specialUse === '\\Junk' }))

/** What `run` found in a folder; null — the server refused it, so nothing is known. A line that breaks is thrown on. */
async function inside(client, path, run) {
  let lock
  try { lock = await client.getMailboxLock(path, { readOnly: true }) } catch (e) { if (e?.mailboxMissing || e?.responseStatus === 'NO') return null; throw e }
  try { return await run() } finally { lock.release() }
}
const search = async (client, what) => { const got = await client.search(what, { uid: true }); return Array.isArray(got) ? got : null }

/** Those of these letters that lie in the box no more, by every folder of it. Outside Gmail one that was moved gets its new place. @param {any[]} rows of the base */
async function goneOf(client, box, of, rows, env) {
  const found = new Map()
  let sure = true, others = false
  for (const f of box.google ? await foldersOf(client) : await placesOf(client)) for (let i = 0; i < rows.length; i += AT_ONCE) {
    const part = rows.slice(i, i + AT_ONCE), what = { or: box.google ? part.map((r) => ({ emailId: r.letter })) : [...new Set(part.map((r) => Math.floor(r.at / DAY)))].map((d) => ({ since: new Date((d - 1) * DAY * 1000), before: new Date((d + 3) * DAY * 1000) })) }
    const uids = await inside(client, f.path, async () => { if (!client.mailbox.exists) return []; others = true; return search(client, what) })
    if (!uids) { sure = false; continue }
    const { heads } = await openHeads(client, f.path, uids, [], box)
    if (box.google && heads.length < uids.length) sure = false
    for (const h of heads) found.set(h.mail.n, { folder: f.path, uid: h.mail.u, spam: f.spam })
  }
  const moved = box.google ? [] : rows.flatMap((r) => { const x = found.get(r.letter); return x && !x.spam && (x.folder !== r.folder || x.uid !== r.uid) ? [{ letter: r.letter, folder: x.folder, uid: x.uid }] : [] })
  if (moved.length) await setLetters(of, ['folder', 'uid'], moved, {}, env)
  return sure && others ? rows.filter((r) => !found.has(r.letter)) : []
}
/** These are looked for everywhere, and one that is nowhere is written down as thrown out. @returns {Promise<number>} */
export async function lookFor(caller, client, rows, env) {
  if (!rows.length) return 0
  const box = await readBox(caller, env), of = { caller, box: box.id }, gone = await goneOf(client, box, of, rows, env)
  if (gone.length) await setLetters(of, ['left_at'], gone.map((r) => ({ letter: r.letter, left_at: now() })), {}, env)
  return gone.length
}
/** In a look, after what is new: do the letters that wait still lie where they lay. One search a folder. The last letter of the folder is asked for with them, so an answer without it is no answer. */
export async function seeLeft(caller, client, env) {
  const box = await readBox(caller, env), of = { caller, box: box.id }, rows = await waitingRows(of, env), read = rows.length ? await marks(of, env) : [], missing = []
  for (const [path, here] of Map.groupBy(rows, (r) => r.folder)) {
    const there = await inside(client, path, async () => {
      const mark = read.find((m) => m.folder === path), got = new Set()
      if (mark && mark.v !== String(client.mailbox.uidValidity)) return null
      if (client.mailbox.exists) for (let i = 0; i < here.length; i += MANY) { const uids = await search(client, { uid: `${here.slice(i, i + MANY).map((r) => r.uid).join(',')},*` }); if (!uids?.length) return null; for (const u of uids) got.add(u) }
      return got
    })
    if (there) missing.push(...here.filter((r) => !there.has(r.uid)))
  }
  return lookFor(caller, client, missing.sort((a, b) => b.at - a.at).slice(0, MOST), env)
}
/** They go, and their talks speak by what is left. @returns {Promise<boolean>} is one kept till the caller has heard that its urgent word is over */
export async function sweepLeft(caller, env) { const on = await offersOn(caller, env); return dropLeft(caller, (c) => markOffer(c, on), env) }
