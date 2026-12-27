// A LETTER TO SEVERAL (step 10.6): the instrument `mail` of the matters, by the contract `examples.json`. Up to twenty addresses, each gets a letter of their own and sees nobody else; the text is the one its person allowed. The answers are found by
// the look and told by `whose` and `here`, with `answers`: the job itself only waits, and holds no words any more.
// 🔒 NEVER TWICE. What became of each address lies in the file of the job, `sending` before the letter is given to the line. Begun again after a stop, a letter that was on its way is looked for in the box once: there — it went, not there — `maybe`,
// and by itself it is never sent again. A `maybe` ends when a look sees that letter in the box (`seeJobs`); the person's own press is a new job for that one address.
import { hash, nameOf } from './names.mjs'
import { isLanguage } from './answers.mjs'
import { refuse, shutWords } from './box.mjs'
import { closedBy, closedList } from './closed.mjs'
import { ADDRESS, AGAIN, boxFor, goOut, no, said } from './send.mjs'
import { countAnswers, endJob, JOB_DAYS, jobRows, now, putJob, readState, StoreSilent } from './store.mjs'
import { nobodyReads } from './talk.mjs'
import { callHand } from './tell.mjs'
import { langOf, sendWords } from './words.mjs'

const MOST = 20
const DONE = ['sent', 'maybe', 'failed']
const addressesOf = (input) => [...new Set(input.to.map((x) => x.address.trim().toLowerCase()))]
/** The name for the To, in one line and without quotes; an apostrophe is a letter of a name. One that carries an address would hide the one the letter goes to (as in talk.mjs): it is no name. */
const cleanName = (v) => { const n = String(v ?? '').replace(/[\s\u0000-\u001f\u007f-\u009f\u2028\u2029"«»“”„]+/g, ' ').trim(); return n && !n.includes('@') ? n : null }
const namesOf = (input) => { const out = new Map(); for (const x of input.to) { const a = x.address.trim().toLowerCase(); out.set(a, out.get(a) ?? cleanName(x.name)) } return out }
/** What is wrong with the input, by the name of the field. */
function wrongIn({ to, subject, text, meaning, language }) {
  if (!Array.isArray(to) || !to.length || to.length > MOST || to.some((x) => typeof x?.address !== 'string' || !ADDRESS.test(x.address.trim()) || (x.name !== undefined && (typeof x.name !== 'string' || x.name.length > 80)))) return 'to'
  if (typeof subject !== 'string' || !subject.trim() || subject.length > 900 || /[\r\n]/.test(subject)) return 'subject'
  if (typeof text !== 'string' || !text.trim() || text.length > 20_000) return 'text'
  if (language !== undefined && !isLanguage(language)) return 'language'
  return typeof meaning !== 'string' || !meaning.trim() || meaning.length > 400 ? 'meaning' : null
}
const oneLine = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 160).replace(/[\ud800-\udbff]$/, '')

/** @param {{ env?: NodeJS.ProcessEnv, again?: number[], cut?: (where: string) => Promise<void> | void, hand?: typeof callHand }} [o] `cut` — the tests stop the power there. @returns {import('../jobs/jobs.mjs').Tool} */
export function mailTool({ env = process.env, again = AGAIN, cut = () => {}, hand = callHand } = {}) {
  return {
    seats: 3, wait: 2_000, begun: true, erase: ['subject', 'text'],
    async allow(input, caller, lang) {
      const l = langOf(lang), wrong = wrongIn(input), w = sendWords(l).mail
      if (wrong) return no(422, 'bad_input', l, wrong)
      // an older caller would take no answer and say that nobody wrote: only a 404 of its own server says that it is one
      const h = await hand(caller, { do: 'whose', lang: l, letters: [] }, env)
      if ('none' in h) return { status: 422, error: 'no_tool', reason: w.older }
      return 'silent' in h && !h.there ? { status: 503, error: 'caller_silent', reason: w.later } : null
    },
    run: (ctx) => send(ctx, { env, again, cut }),
    async see(job) {
      try { return await seen(job, env) } catch (e) { if (e instanceof StoreSilent) return { refused: no(503, 'store_silent', langOf(job.lang)) }; throw e }
    },
  }
}

/** @param {import('../jobs/jobs.mjs').Ctx} ctx */
async function send(ctx, { env, again, cut }) {
  const { input, caller, key, signal } = ctx, lang = langOf(ctx.lang), w = sendWords(lang).mail, all = addressesOf(input), names = namesOf(input), gist = oneLine(input.meaning), language = input.language ?? null
  let kept = ctx.kept ?? { to: {} }
  const stateOf = (a) => kept.to[a]?.state, put = (a, part) => { kept = { to: { ...kept.to, [a]: { ...kept.to[a], ...part } } }; ctx.keep(kept) }
  const begun = all.some((a) => [...DONE, 'sending'].includes(stateOf(a))), box = await boxFor(ctx, env, again, begun)
  /** Why no other letter goes: it is true of the box, not of one address. @type {any} */
  let stop = box === undefined ? said(refuse(503, 'store_silent', lang).body.why) : !box || box.hold ? said(w.no_box, 'box') : null
  if (stop?.needs && !begun) throw stop
  const closed = stop ? [] : await closedList(caller, env), of = { caller, box: box?.id }
  /** What the base must know of a letter that did not simply go: `answers` is found by its number, whatever became of it. A silent base loses nothing: the file of the job knows. */
  const row = async (a, state, why) => { const { id, at } = kept.to[a] ?? {}; if (id && box) await putJob(of, { job: key, address: a, name: names.get(a), mid: hash(id), state, at, gist, language, why }, env).catch((e) => { if (!(e instanceof StoreSilent)) throw e }) }
  for (const a of all) {
    if (['maybe', 'failed'].includes(stateOf(a))) continue
    signal.throwIfAborted()
    const bar = stop ? stop.message : closedBy(closed, { addresses: [a], folders: [] }) ? w.closed : nobodyReads(a) ? refuse(422, 'nobody_reads', lang).body.why : null
    if (bar) { if (stateOf(a) !== 'sent') put(a, stateOf(a) === 'sending' ? { state: 'maybe', why: w.maybe } : { state: 'failed', why: bar }); continue }
    try {
      const r = await goOut({ caller, box, lang, signal, env, again, cut }, {
        key, address: a, name: names.get(a), subject: input.subject, text: input.text, had: kept.to[a] ?? null, once: true,
        // stopped while the letter was on the line: that it went is written into the base all the same
        keep: (k) => { try { put(a, k) } catch (e) { if (k.state !== 'sent') throw e } },
        // the row stands before the letter goes: a look that sees the letter first knows whose it is
        refs: async (_open, id) => { await putJob(of, { job: key, address: a, name: names.get(a), mid: hash(id), state: 'sending', at: now(), gist, language }, env); return [] },
        sent: async (at, id) => { await putJob(of, { job: key, address: a, name: names.get(a), mid: hash(id), state: 'sent', at, gist, language }, env) },
      })
      if (r.sentAt === null) { put(a, { state: 'maybe', why: w.maybe }); await row(a, 'maybe', w.maybe) }
    } catch (e) {
      if (signal.aborted) throw e
      if (stateOf(a) === 'sending') { put(a, { state: 'maybe', why: w.maybe }); await row(a, 'maybe', w.maybe); stop = said(sendWords(lang).silent(box.provider)); continue }
      const why = e instanceof StoreSilent ? refuse(503, 'store_silent', lang).body.why : e.alone === 'address' ? w.address : String(e.message)
      if (!e.alone) stop = said(why, e.needs)
      // not one letter went, and the box needs its person: the job is begun anew when they have done it
      if (e.needs && !all.some((x) => DONE.includes(stateOf(x)))) throw e
      put(a, { state: 'failed', why }); await row(a, 'failed', why)
    }
  }
  if (!all.some((a) => ['sent', 'maybe'].includes(stateOf(a)))) throw said(stop?.message ?? w.none)
  return ctx.answers ? { wait: now() + JOB_DAYS } : null
}

/** What the caller sees beside the state: every address in exactly one list, whether the box was read since, and how many answers lie there untold. Nothing was tried — nothing is said. */
async function seen({ caller, key, input, kept, state, lang: asked }, env) {
  const lang = langOf(asked), w = sendWords(lang).mail, to = kept?.to ?? {}
  if (['queued', 'running'].includes(state) || !Object.values(to).some((x) => x.state !== 'new')) return null
  if (state !== 'waiting') await endJob(caller, key, env)
  const rows = new Map((await jobRows(caller, key, env)).map((r) => [r.address, r])), result = { sent: [], maybe: [], failed: [] }
  let last = 0
  for (const address of addressesOf(input)) {
    const k = to[address], r = rows.get(address), at = k?.at ?? null
    if (k?.state === 'sent' || r?.state === 'sent') result.sent.push({ address, id: r?.letter ? nameOf(r.box, r.letter) : null, thread: r?.letter ? nameOf(r.box, r.thread) : null, at })
    else if (['maybe', 'sending'].includes(k?.state)) result.maybe.push({ address, why: w.maybe })
    else { result.failed.push({ address, why: k?.why ?? w.stopped }); continue }
    last = Math.max(last, at ?? 0)
  }
  const s = last ? await readState(caller, env) : {}, trouble = state === 'waiting' ? await shutWords(caller, lang, env) : null
  // a look that began before the letter went has not seen what came after it
  return { result, looked: last && s.from >= last ? s.looked : null, untold: await countAnswers(caller, key, env), ...(trouble ? { trouble } : {}) }
}
