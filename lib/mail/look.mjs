// ONE LOOK AT A BOX (steps 2.3–2.6): what is new, its order, the labels, and what there is to say of it (step 4). One look of a caller at a time in the whole server — the doors and the clock are bundled apart, so the list of the busy stands on
// globalThis. Between two looks no line to the server is held.
import { randomUUID } from 'node:crypto'
import { hasMailboxKey, mailboxKeyTime } from '../callers/mailbox-key.mjs'
import { foldersOf, withBox } from './box.mjs'
import { closedList } from './closed.mjs'
import { askWhoBegan, fitOld, fitPast } from './fit.mjs'
import { barsOf } from './groups.mjs'
import { putLabels, takeLabels } from './labels.mjs'
import { seeLeft, sweepLeft } from './left.mjs'
import { facesByCard, gatherOffers, readOffers } from './offers.mjs'
import { payVectors } from './meaning.mjs'
import { readNew } from './read.mjs'
import { sortCards } from './sort.mjs'
import { dropJobs, dropOtherBoxes, freeBox, now, patch, readBox, readState, takeBox } from './store.mjs'
import { askWhose, tellHere } from './tell.mjs'
import { countLetters, dropOld, finishClosing } from './threads.mjs'
import { seeRead } from './unread.mjs'
import { morningOf, speak } from './word.mjs'

const busy = (globalThis.__mailLooks ??= new Map())
/** One server looks into a box at a time: two of them live side by side while a new version comes. A thought lasts up to 200 s, so whoever is silent for longer is dead. */
export const ME = (globalThis.__mailServer ??= randomUUID()), LEASE = 300
export const isLooking = (caller) => busy.has(caller)

/** @param {{ env?: NodeJS.ProcessEnv, ask?: typeof import('./think.mjs').ask, tell?: typeof import('./word.mjs').tellCaller, hand?: typeof import('./tell.mjs').callHand, cut?: (where: string) => void }} [deps] @returns {Promise<{ came: number, asked: number, off?: true, hold?: true, trouble?: string }>} */
export function lookNow(caller, deps = {}) {
  if (!busy.has(caller)) busy.set(caller, look(caller, deps).catch(async (e) => { await patch(caller, 'state', { tried: now() }, deps.env).catch(() => {}); throw e }).finally(() => busy.delete(caller)))
  return busy.get(caller)
}
/** The same for a door: it does not wait, and a failure is only written down — without a word of a letter. */
export const lookSoon = (caller, deps) => { lookNow(caller, deps).catch((e) => console.warn(`[mail] the look of ${caller} broke: ${String(e?.name)} ${String(e?.code ?? '')}`)) }

async function look(caller, { env = process.env, ...deps }) {
  const box = await readBox(caller, env), none = { came: 0, asked: 0 }
  if (!box?.on) return { ...none, off: true }
  if (!hasMailboxKey(caller, env)) return none
  // its trial is not over: nothing is fetched, sorted, labelled or said by a look (steps 10.4, 9.7)
  if (box.hold) return { ...none, hold: true }
  const had = await readState(caller, env)
  // a password that was refused is not tried again: ten wrong ones an hour, and Google locks the account
  if (had.trouble?.key !== undefined && had.trouble.key === mailboxKeyTime(caller, env)) return { ...none, trouble: had.trouble.code }
  const of = { caller, box: box.id }
  if (!await takeBox(of, ME, LEASE, env)) return none
  try { return await looked(caller, box, had, of, { env, ...deps }) } finally { await freeBox(of, ME, env).catch(() => {}) }
}
async function looked(caller, box, had, of, { env, ...deps }) {
  const none = { came: 0, asked: 0 }, began = now()
  /** Still ours: said before every portion and every thought. */
  const still = async () => { if (!await takeBox(of, ME, LEASE, env)) throw new Error('another server looks into this box') }
  await patch(caller, 'state', { began }, env)
  await dropOtherBoxes(caller, box.id, env)
  const first = { total: 0, done: 0, ended: null, ...had.first }, limited = had.trouble?.code === 'model_limit' && had.trouble.until > now() ? had.trouble : null
  const count = async () => { if (!first.ended) await patch(caller, 'state', { first: { ...first, ...await countLetters(caller, env) } }, env) }

  const r = await withBox(caller, box, async (client) => {
    if (!box.worked) await patch(caller, 'box', { worked: true }, env)
    const folders = await foldersOf(client)
    await finishClosing(caller, await closedList(caller, env), await facesByCard(caller, env), env)
    const came = await readNew(caller, client, folders, { env, cut: deps.cut, still, whole: !first.ended, progress: async (p) => { Object.assign(first, first.ended ? {} : p); await count() } })
    await dropOld(caller, env)
    // what the person threw out waits no more, and nobody is asked or told of it (left.mjs)
    await seeLeft(caller, client, env)
    const kept = await sweepLeft(caller, env)
    await dropJobs(of, env)
    const all = folders.find((f) => !f.spam)?.path
    await askWhoBegan(caller, client, all, await closedList(caller, env), env)
    await fitOld(caller, env)
    // whose letters these are, before a word of them is fetched (step 10.5). The caller is silent — nothing is thought and nothing is said in this look: it is all asked again at the next one
    const whose = await askWhose(caller, { env, hand: deps.hand, still, cut: deps.cut })
    const s = whose.silent ? { asked: 0 } : await sortCards(caller, client, { env, ...deps, still, mayAsk: !limited, ours: whose.ours, matters: whose.matters }), told = whose.silent ? whose : await tellHere(caller, { env, hand: deps.hand, still, cut: deps.cut, ours: whose.ours, none: whose.none })
    // what has a record now can be found by its meaning; a silent store leaves the debt to the next look
    await payVectors(caller, { env, still })
    // a rule kept a moment ago looks back at what lay there before it
    if (!limited && !s.wait && !whose.silent) { const past = await fitPast(caller, { env, ask: deps.ask }); if (past.wait) s.wait = past.wait }
    await gatherOffers(caller, client, env)
    await seeRead(caller, client, await barsOf(caller, env), env)
    // the digest is said after this look: its one phrase about the mailings is made now, while the box is open
    if (!told.silent && await morningOf(caller, began, env)) await (await readOffers(caller, { env, client, ask: deps.ask, mayAsk: !limited && !s.wait }))?.done
    if (box.google && all && (await readBox(caller, env))?.on) await ((await readBox(caller, env)).settings?.gmailLabels === false ? takeLabels : putLabels)(caller, client, all, { env, cut: deps.cut })
    return { came, kept, ...s, ...(told.silent ? { silent: true } : {}) }
  }, env)

  if (r.trouble) { await patch(caller, 'state', { tried: now(), trouble: r.trouble }, env); return { ...none, trouble: r.trouble.code } }
  const { came, asked, kept, wait, silent } = r.got, held = limited || wait || silent
  const trouble = limited ?? (wait?.wait === 'limit' ? { code: 'model_limit', at: now(), until: wait.until } : wait ? { code: 'model_unavailable', at: now(), ...(wait.why ? { why: wait.why } : {}) } : null)
  await count()
  // the letters over the ceiling of the day are paid by the next looks: they hold no first pass open
  if (!first.ended && !held && (await readBox(caller, env))?.on) await patch(caller, 'state', { first: { ...(await readState(caller, env)).first, ended: now() } }, env)
  await patch(caller, 'state', { looked: now(), from: began, tried: now(), trouble }, env)
  // the look is done and kept: a word that breaks must not spoil it. A caller that did not hear of the letters hears no word about them: it would lose one of its tries, and count what stands in a matter
  if (!silent) await speak(caller, { env, began, tell: deps.tell }).catch((e) => console.warn(`[mail] the word to ${caller} broke: ${String(e?.name)} ${String(e?.code ?? '')}`))
  // the caller has heard that an urgent word is over: now its letter may go
  if (kept) await sweepLeft(caller, env)
  return { came, asked, ...(trouble ? { trouble: trouble.code } : {}) }
}
