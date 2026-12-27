// THE REPLY GOES OUT (step 5.4; screens 11, 13, 14): the instrument `mail-reply`. The caller brings the text and the address its person allowed; here they are held to the talk and sent as they are.
// 🔒 NEVER TWICE. Before a letter goes, «sending» and its Message-ID are written down; begun again after a stop, the job looks for that very letter in the box. It is there — it went. It is not — only a box where
// a letter of ours was once found by its number can say «it did not go»: Google promises nowhere that it keeps our number. Any other cannot know, and then the person is told that it may have gone.
import { hasMailboxKey } from '../callers/mailbox-key.mjs'
import { within } from './ask.mjs'
import { foldersOf, openFor, refuse } from './box.mjs'
import { closedBy, closedList } from './closed.mjs'
import { isTalk, hash, numberIn } from './names.mjs'
import { dayIsFull, forGood, letterRaw, messageIdOf, nothingWent, openSmtp, passwordRefused } from './smtp.mjs'
import { now as clock, hasJob, patch, putJob, readBox, StoreSilent } from './store.mjs'
import { answerOf, bare, headsOfTalk, nobodyReads, peopleOf } from './talk.mjs'
import { changeThreads, readThreads } from './threads.mjs'
import { langOf, sendWords } from './words.mjs'

export const AGAIN = [5_000, 60_000, 300_000], BOX = 25_000, LEARN = 6_000
export const ADDRESS = /^[^\s@"'<>(),;:]{1,64}@[^\s@"'<>(),;:]{1,190}\.[^\s@"'<>(),;:.]{2,63}$/
export const said = (words, needs) => Object.assign(new Error(words), needs ? { needs } : {})
const pause = (ms, signal) => new Promise((done, stop) => { if (signal?.aborted) return stop(signal.reason); const t = setTimeout(done, ms); signal?.addEventListener('abort', () => { clearTimeout(t); stop(signal.reason) }, { once: true }) })
const addressOf = (input) => String(input.to[0].address).trim().toLowerCase()
/** A refusal as the door of jobs says it. */
export const no = (status, error, lang, detail) => { const { body } = refuse(status, error, lang, detail); return { status, error, reason: body.why } }

/** What can be seen without the mailbox. @returns {import('../jobs/jobs.mjs').Refusal} */
export async function wrongShape(input, caller, lang, env) {
  const box = await readBox(caller, env), l = langOf(lang ?? box?.lang), to = input?.to, id = input?.thread
  if (!box) return no(404, 'no_box', l)
  if (typeof id !== 'string' || !(isTalk(box, id) || Object.hasOwn((await readThreads(caller, env, { ids: [id] })).cards, id))) return no(422, 'bad_input', l, 'thread')
  if (!Array.isArray(to) || to.length !== 1 || typeof to[0]?.address !== 'string' || !ADDRESS.test(to[0].address.trim())) return no(422, 'not_in_thread', l)
  if (typeof input.subject !== 'string' || !input.subject.trim() || input.subject.length > 900 || /[\r\n]/.test(input.subject)) return no(422, 'bad_input', l, 'subject')
  if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 20_000) return no(422, 'bad_input', l, 'text')
  if (closedBy(await closedList(caller, env), { addresses: [addressOf(input)], folders: [] })) return no(403, 'closed', l)
  return nobodyReads(addressOf(input)) ? no(422, 'nobody_reads', l) : null
}
/** Held to the talk itself. @returns {{ wrong: import('../jobs/jobs.mjs').Refusal } | { parent: any }} */
function heldTo(heads, input, box, closed, lang) {
  if (!heads.length) return { wrong: no(422, 'bad_input', lang, 'thread') }
  const a = answerOf(heads, box, closed)
  if ('error' in a) return { wrong: no(a.error === 'closed' ? 403 : 422, a.error === 'closed' ? 'closed' : 'nobody_reads', lang, a.error) }
  if (!peopleOf(heads, box, closed).has(addressOf(input))) return { wrong: no(422, 'not_in_thread', lang) }
  // another subject would begin a new talk at the other side (Gmail Help 5900)
  return bare(input.subject) === bare(a.parent.subject) ? { parent: a.parent } : { wrong: no(422, 'bad_input', lang, 'subject') }
}

/** Is a letter with this number in the box. In Gmail all but the spam lies in one folder, and the person cannot hide it from us as they can «Sent». */
async function isThere(client, box, id) {
  const list = await foldersOf(client), f = box.google ? list.find((x) => !x.spam) : list.find((x) => x.sent)
  if (!f) return false
  const lock = await client.getMailboxLock(f.path, { readOnly: true })
  try { return client.mailbox.exists ? Boolean((await client.search({ header: { 'message-id': id } }, { uid: true }) || []).length) : false } finally { lock.release() }
}
/** It went: the talk waits for them from this very second, and the letter itself comes into the card at the next look. The row of the letter is the last: it says that all of this is done. */
async function answered(caller, box, { thread, key, address, id, at }, env) {
  const of = { caller, box: box.id }, mid = hash(id)
  if (await hasJob(of, mid, env)) return
  await changeThreads(caller, (t) => { const c = t.cards[thread]; if (c) Object.assign(c, { state: 'wait_them', request: false, urgent: false, touched: clock() }) }, env, { ids: [thread] })
  await putJob(of, { job: key, address, mid, state: 'sent', at, thread: numberIn(box.id, thread), ended_at: at }, env)
}

/** @param {{ env?: NodeJS.ProcessEnv, again?: number[], cut?: (where: string) => Promise<void> | void }} [o] `cut` — the tests stop the power there. @returns {import('../jobs/jobs.mjs').Tool} */
export function replyTool({ env = process.env, again = AGAIN, cut = () => {} } = {}) {
  return {
    seats: 3, wait: 8_000, erase: ['subject', 'text'],
    async allow(input, caller, lang) {
      try { return await allowed(input, caller, lang, env) } catch (e) { if (e instanceof StoreSilent) return no(503, 'store_silent', langOf(lang)); throw e }
    },
    run: (ctx) => send(ctx, { env, again, cut }),
  }
}
/** The shape, and then the talk itself. */
async function allowed(input, caller, lang, env) {
  const wrong = await wrongShape(input, caller, lang, env)
  if (wrong) return wrong
  const box = await readBox(caller, env), l = langOf(lang ?? box?.lang), closed = await closedList(caller, env)
  if (!box?.on || !hasMailboxKey(caller, env)) return null // the job itself says that a box is needed
  const r = await within(openFor(caller, l, env, async (client) => headsOfTalk(client, box, input.thread, (await readThreads(caller, env, { ids: [input.thread] })).cards[input.thread]?.mails ?? null, closed)), BOX)
  if (!r.got) return null
  const h = heldTo(r.got, input, box, closed, l)
  return 'wrong' in h ? h.wrong : null
}

/** The box of a job. The base is silent: a job that has sent nothing fails; one that had begun to send must never say «it did not go» — undefined. */
export async function boxFor(ctx, env, again, gone = ['sending', 'sent'].includes(ctx.kept?.state)) {
  for (let i = 0; ; i++) try { return await readBox(ctx.caller, env) } catch (e) {
    if (!(e instanceof StoreSilent)) throw e
    if (i >= again.length) { if (gone) return undefined; throw said(refuse(503, 'store_silent', langOf(ctx.lang)).body.why) }
    await pause(again[i], ctx.signal)
  }
}
/** @param {import('../jobs/jobs.mjs').Ctx} ctx @returns {Promise<{ sentAt: number } | { sentAt: null, why: string }>} */
async function send(ctx, { env, again, cut }) {
  const { input, caller, key } = ctx, address = addressOf(input), box = await boxFor(ctx, env, again), lang = langOf(ctx.lang ?? box?.lang), w = sendWords(lang)
  if (box === undefined) return ctx.kept?.state === 'sent' ? { sentAt: ctx.kept.at } : { sentAt: null, why: w.maybe(address) }
  if (!box) throw said(refuse(404, 'no_box', lang).body.why, 'box')
  return goOut({ caller, box, lang, signal: ctx.signal, env, again, cut }, {
    key, address, subject: input.subject, text: input.text, had: ctx.kept, keep: ctx.keep,
    refs: async (open) => {
      const closed = await closedList(caller, env), h = await open(async (client) => heldTo(await headsOfTalk(client, box, input.thread, (await readThreads(caller, env, { ids: [input.thread] })).cards[input.thread]?.mails ?? null, closed), input, box, closed, lang))
      if ('wrong' in h) throw said(typeof h.wrong === 'string' ? h.wrong : h.wrong?.reason ?? '')
      return [...h.parent.refs.filter((x) => x !== h.parent.id), h.parent.id].filter(Boolean)
    },
    sent: (at, id) => answered(caller, box, { thread: input.thread, key, address, id, at }, env),
  })
}
/** @typedef {{ state: string, id: string, at: number }} Kept what is written down of one letter: `sending` before it goes, `sent` after it, `new` — it is proven that it did not go */
/**
 * ONE LETTER TO ONE ADDRESS: the way out of both jobs (steps 5.4 and 10.6). It throws when nothing went; `alone` on the error — the server refused this `address`, or this `letter`, and the others may still be tried.
 * @param {{ caller: string, box: any, lang: string, signal: AbortSignal, env: any, again: number[], cut: (where: string) => Promise<void> | void }} of
 * @param {{ key: string, address: string, name?: string | null, subject: string, text: string, had: Kept | null, keep: (kept: Kept) => void, refs: (open: any, id: string) => Promise<string[]>, sent: (at: number, id: string) => Promise<void>, once?: boolean }} o
 *   `refs` — asked before the line is opened: what the letter answers; `sent` — what the base must know when it went; `once` — a letter that was on its way is never sent again, also from a box that keeps our number
 * @returns {Promise<{ sentAt: number } | { sentAt: null, why: string }>} null — it may have gone
 */
export async function goOut({ caller, box, lang, signal, env, again, cut }, { key, address, name = null, subject, text, had, keep: put, refs, sent, once = false }) {
  const w = sendWords(lang), id = had?.id ?? await messageIdOf(caller, box, key, address, env)
  let kept = had ?? { state: 'new', id, at: 0 }
  const keep = (next) => { kept = { ...kept, ...next }; put(kept) }
  let keeps = box.keepsId === true
  const canTell = () => box.google && keeps && !once
  const learn = async () => { keeps = true; await patch(caller, 'box', { keepsId: true }, env).catch(() => {}) }
  /** The mailbox, asked again while it is silent; a password that is gone ends it at once. */
  const open = async (run) => {
    for (let i = 0; ; i++) {
      const r = await openFor(caller, lang, env, run).catch((e) => { if (e instanceof StoreSilent) return { refused: 'store_silent' }; throw e })
      if (!r.refused) return r.got
      const { why } = refuse(412, r.refused, lang, r.detail).body
      if (!['server_silent', 'store_silent'].includes(r.refused)) throw said(why, 'box')
      if (i >= again.length) throw said(why)
      await pause(again[i], signal)
    }
  }
  const maybe = () => ({ sentAt: null, why: w.maybe(address) })
  /** 🔒 «sent» first, on the disk of the job: a base that is silent after it changes nothing of what went. */
  const finish = async (at) => {
    keep({ state: 'sent', at })
    for (let i = 0; ; i++) try { await sent(at, id); break } catch (e) { if (!(e instanceof StoreSilent)) throw e; if (i >= again.length) { console.warn('[mail] a letter went out, and it could not be written down: the base is silent'); break } await pause(again[i], signal) }
    return { sentAt: at }
  }
  /** Looked for three times over a minute: a copy may be slow to appear, and a letter sent twice is worse than a wait. */
  const found = async () => { for (let i = 0; i < 3; i++) { if (await open((client) => isThere(client, box, id))) { if (box.google) await learn(); return true } if (!canTell()) return false; if (i < 2) await pause(again[Math.min(i, again.length - 1)] ?? 0, signal) } return false }

  if (kept.state === 'sent') return await finish(kept.at)
  if (kept.state === 'sending') {
    let there
    try { there = await found() } catch (e) { if (signal.aborted) throw e; return maybe() }
    if (there) return await finish(kept.at)
    if (!canTell()) return maybe()
    keep({ state: 'new' })
  }
  const names = await refs(open, id), smtp = await openSmtp(caller, box, env)
  if (!smtp) throw said(w.nowhere(box.provider))
  try {
    for (let i = 0; ; i++) {
      const more = i < again.length
      try { await smtp.verify() } catch (e) {
        if (passwordRefused(e)) throw said(refuse(412, 'no_password', lang).body.why, 'box')
        if (forGood(e) || !more) throw said(w.silent(box.provider))
        await pause(again[i], signal); continue
      }
      const at = clock(), raw = await letterRaw({ box, to: address, name, subject, text, id, at, refs: names })
      keep({ state: 'sending', id, at })
      await cut('before')
      signal.throwIfAborted()
      try { await smtp.sendMail({ envelope: { from: box.address, to: [address] }, raw }) } catch (e) {
        if (nothingWent(e)) {
          keep({ state: 'new' })
          if (dayIsFull(e)) throw said(w.full)
          if (forGood(e)) throw Object.assign(said(w.refused(address, String(e.response ?? '').replace(/\s+/g, ' ').slice(0, 120))), e.command === 'MAIL FROM' ? {} : { alone: e.command === 'RCPT TO' ? 'address' : 'letter' })
          if (!more) throw said(w.silent(box.provider))
          await pause(again[i], signal); continue
        }
        let there
        try { there = await found() } catch (x) { if (signal.aborted) throw x; return maybe() }
        if (there) return await finish(at)
        if (!canTell() || !more) return maybe()
        keep({ state: 'new' }); continue
      }
      await cut('after')
      const end = await finish(at)
      await within(after(caller, box, id, raw, lang, env), LEARN).catch(() => {}) // it went; what is not learned now is learned by the next one
      return end
    }
  } finally { smtp.close() }
}
/** Gmail puts a copy into «Sent» by itself (Gmail Help 78892), and there it is seen whether our number is kept; another server gets the copy from us. */
async function after(caller, box, id, raw, lang, env) {
  if (box.google && box.keepsId) return
  await openFor(caller, lang, env, async (client) => {
    const there = await isThere(client, box, id)
    if (box.google) { if (there) await patch(caller, 'box', { keepsId: true }, env); return }
    const sent = (await foldersOf(client)).find((f) => f.sent)
    if (!there && sent) await client.append(sent.path, raw, ['\\Seen'])
  })
}
