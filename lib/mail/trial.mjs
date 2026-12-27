// THE TRIAL OF A BOX ON HOLD (steps 9.6, 9.7). The person presses once, and the letters of their own box go the very path of a letter — the lock, the entry, the router (`heads.mjs`, the same two thoughts as every day) — up to the record, and stop there:
// 🔒 no `whose`, no `here`, no vector, no label, no word, not one column of a living row. What was said stands in rows of the trial alone, so nothing of it is taken for a letter already read when the hold is off.
// The 200 latest letters nobody answered pass both thoughts. Up to 200 the person did answer pass the entry alone: one of them called junk is a loss, and that truth asks nobody. The words are read for a thought and kept nowhere;
// the list keeps who, the subject and the gist of all but the living for three days, then the numbers stay. A stop of any kind goes on from the same place, and nothing is asked of a model twice.
import { hasMailboxKey, mailboxKeyTime } from '../callers/mailbox-key.mjs'
import { AGAIN, foldersOf, refuse, shutBy, shutWords, withBox } from './box.mjs'
import { closedList } from './closed.mjs'
import { byCode } from './fit.mjs'
import { day, enters, faceOf, heads, isOther, placeOf, subjectOf } from './heads.mjs'
import { WAITS } from './letter.mjs'
import { beside } from './lock.mjs'
import { ME, LEASE } from './look.mjs'
import { numberIn } from './names.mjs'
import { dayStart, openHeads, wordsOfMails } from './read.mjs'
import { topicsOf } from './sort.mjs'
import { beginTrial, closeTrial, dropTrial, endTrial, freeBox, now, patch, pickTrial, pressTrial, readBox, readState, readTrial, sayTrial, senderRules, setHold, setTrial, takeBox, trialOwed, trialRows, trialsDue, trialsOld } from './store.mjs'
import { headOf, HEADERS, merge } from './threads.mjs'
import { howFar, isTrialCursor, numbersOfTrial, saidOfTrial, stateOfTrial, trialPage } from './trial-list.mjs'
import { trialWords } from './words.mjs'

export const TRIAL_MOST = 200, TRIAL_DAYS = 3 * 86_400
const PORTION = 50, HEADS = 300, LATER = 600
const busy = (globalThis.__mailTrials ??= new Map())

/** One run of a caller at a time. @param {{ env?: NodeJS.ProcessEnv, ask?: any, cut?: (where: string) => void }} [deps] */
export function trialNow(caller, { env = process.env, ...deps } = {}) {
  if (!busy.has(caller)) busy.set(caller, run(caller, { env, ...deps }).catch(async (e) => {
    // a defect or a silent base: it says so where it can, and is not begun again every minute
    const box = await readBox(caller, env).catch(() => null), of = box && { caller, box: box.id }, t = of && await readTrial(of, env).catch(() => null)
    if (t?.state === 'running') await setTrial(of, t.round, { trouble: { code: 'broke' }, next_at: now() + LATER }, env).catch(() => {})
    throw e
  }).finally(() => busy.delete(caller)))
  return busy.get(caller)
}
export const trialSoon = (caller, deps) => { trialNow(caller, deps).catch((e) => console.warn(`[mail] the trial of ${caller} broke: ${String(e?.name)} ${String(e?.code ?? '')}`)) }
/** By the clock: a trial that waited its hour, or was cut, goes on; rows older than three days go. Nobody waits for a run here: it lasts many minutes. */
export async function trialTick(deps = {}) {
  const env = deps.env ?? process.env
  for (const of of await trialsOld(now() - TRIAL_DAYS, env)) await closeTrial(of, env)
  for (const caller of await trialsDue(env)) if (!busy.has(caller)) trialSoon(caller, deps)
}

/** May its letters be read now: a password that was refused is not tried again before the vault changes. */
const refused = (s, caller, env) => s.trouble?.key !== undefined && s.trouble.key === mailboxKeyTime(caller, env)
async function run(caller, { env, ask, cut = () => {} }) {
  const box = await readBox(caller, env), of = box && { caller, box: box.id }, t = of && await readTrial(of, env)
  const open = async () => { const b = await readBox(caller, env); return b?.id === box.id && b.on && b.hold }
  if (!t || t.state !== 'running' || !box.on || !box.hold || !hasMailboxKey(caller, env) || refused(await readState(caller, env), caller, env) || !await takeBox(of, ME, LEASE, env)) return
  const { round } = t, say = (part) => setTrial(of, round, part, env), still = async () => { if (!await takeBox(of, ME, LEASE, env)) throw new Error('another server looks into this box') }
  /** The box is open for the words alone and shut before anybody thinks: a thought lasts longer than the line lives. `null` — it did not open, and the trial says why. */
  const inBox = async (what) => {
    const r = await withBox(caller, box, what, env)
    if (!r.trouble) return r.got
    if (r.trouble.key !== undefined) await patch(caller, 'state', { tried: now(), trouble: r.trouble }, env); else await say({ trouble: { code: 'server_silent' }, next_at: now() + AGAIN })
    return null
  }
  try {
    if (t.trouble || t.next_at) await say({ trouble: null, next_at: null })
    if (!t.picked) {
      const rows = await inBox(async (client) => pick(client, box, { closed: await closedList(caller, env), still }))
      if (!rows) return
      await pickTrial(of, round, rows, env)
      cut('after the choice')
    }
    const pins = await senderRules(caller, env), topics = await topicsOf(caller, env), ai = heads({ ask, env, still, cut })
    for (let part; (part = await trialOwed(of, round, PORTION, env)).length;) {
      if (!await open()) return
      await still()
      const read = await inBox(async (client) => wordsNow(client, box, part, await closedList(caller, env)))
      if (!read) return
      // thrown away, moved or closed by the person since it was chosen: it is no letter of the trial any more
      const gone = part.filter((r) => !read.has(r.letter)).map((r) => r.letter)
      if (gone.length) await dropTrial(of, gone, env)
      await judge(part.filter((r) => read.has(r.letter)).map((r) => ({ r, l: read.get(r.letter) })), { caller, of, box, env, round, pins, topics, ai })
      if (ai.wait) return void await say(ai.wait.wait === 'limit' ? { trouble: { code: 'model_limit', until: ai.wait.until }, next_at: ai.wait.until } : { trouble: { code: 'model_unavailable', ...(ai.wait.why ? { why: ai.wait.why } : {}) }, next_at: now() + LATER })
    }
    await say({ ready_at: now(), state: 'ready' })
  } finally { await freeBox(of, ME, env).catch(() => {}) }
}

/** The latest letters of the box since its own day, all but the spam, the drafts, the closed senders and the person's own. Answered is a letter after which an own one of a person, not a robot's, stands in the same talk. */
async function pick(client, box, { closed, still }) {
  const from = dayStart(box.since), all = []
  for (const f of (await foldersOf(client)).filter((x) => !x.spam)) {
    const lock = await client.getMailboxLock(f.path, { readOnly: true })
    try {
      // the server's day may begin at another hour than ours, as in `readNew`
      const uids = client.mailbox.exists ? (await client.search({ since: new Date(from.getTime() - 86_400_000) }, { uid: true })) || [] : []
      for (let i = 0; i < uids.length; i += HEADS) {
        await still()
        all.push(...(await client.fetchAll(uids.slice(i, i + HEADS).join(','), { uid: true, flags: true, internalDate: true, size: true, ...(box.google ? { labels: true, threadId: true } : {}), headers: HEADERS }, { uid: true })).map((m) => headOf(m, f, box)).filter((h) => h.mail.at * 1000 >= from.getTime()))
      }
    } finally { lock.release() }
  }
  const t = { closed: {}, closedAll: 0, closedAt: {}, closedOf: {}, cards: {} }, open = [], answered = []
  merge(t, all.sort((a, b) => a.mail.at - b.mail.at), closed)
  for (const c of Object.values(t.cards)) {
    const mine = Math.max(-1, ...c.mails.filter((x) => x.me && x.k !== 'auto').map((x) => x.at))
    for (const x of c.mails) if (!x.me) (mine >= x.at ? answered : open).push({ letter: x.n, thread: numberIn(box.id, c.id), folder: x.f, uid: x.u, head: x.k, at: x.at, answered: mine >= x.at })
  }
  return [open, answered].flatMap((list) => list.sort((a, b) => b.at - a.at || (a.letter < b.letter ? 1 : -1)).slice(0, TRIAL_MOST))
}
/** The words of these rows, locked: only of a letter that still lies where it lay, under the same number, and whose sender is open now. @returns {Promise<Map<string, any>>} by the number of the letter */
async function wordsNow(client, box, rows, closed) {
  const out = new Map()
  for (const [f, here] of Map.groupBy(rows, (r) => r.folder)) {
    const { heads: there } = await openHeads(client, f, here.map((r) => r.uid), closed, box), alive = here.filter((r) => there.some((h) => h.mail.u === r.uid && h.mail.n === r.letter))
    if (!alive.length) continue
    const words = await wordsOfMails(client, f, alive.map((r) => ({ u: r.uid, n: r.letter, k: r.head })), closed)
    for (const r of alive) if (words.has(r.uid)) out.set(r.letter, words.get(r.uid))
  }
  return out
}

const NONE = { kind: null, part: null, why: null, urgent: null, who: null, address: null, subject: null, line: null, state: null }
/** Both thoughts over one portion; each answer is written at once. */
async function judge(list, { caller, of, box, env, round, pins, topics, ai }) {
  const pinOf = (l) => pins.find((p) => p.address === l.from.address) ?? null
  // no kind is named: `byCode` only asks, and a request of the person stays open
  const knows = async (x) => ({ pin: pinOf(x.l), rules: await byCode(caller, { address: x.l.from.address, at: x.r.at, kind: null }, env), our: false })
  /** All is said of it. 🔒 Of a living letter, and of an answered one that was not lost, no word stands in its row. `wrong` of the person stays from round to round. */
  const over = async (rows) => { for (const same of Map.groupBy(rows, (x) => x.r.answered).values()) await sayTrial(of, [...Object.keys(NONE), 'gate', 'done', ...(same[0].r.answered ? ['wrong'] : [])], same.map(({ r, l, ...x }) => {
    const face = faceOf(r, l), said = { letter: r.letter, ...NONE, gate: round, done: round, kind: x.kind }
    if (r.answered) return x.kind === 'junk' && !x.pinned ? { ...said, part: 'lost', why: 'you_answered_it', ...face, subject: subjectOf(l), wrong: true } : { ...said, wrong: null }
    const part = x.kind === 'access' ? 'access' : x.why ? 'doubtful' : x.kind === 'junk' ? 'junk' : null
    return part ? { ...said, part, why: x.why ?? null, ...face, subject: x.kind === 'access' ? null : subjectOf(l), line: x.kind === 'letter' ? x.line ?? null : null, state: x.kind === 'junk' ? null : x.state ?? null } : said
  }), env) }
  const shut = (x, why) => ({ ...x, kind: 'access', why, state: isOther(x.r, x.l) ? 'wait_me' : 'know' })
  /** Junk that the person themself ordered is no doubt of a model. */
  const junk = (x, pinned, why) => ({ ...x, kind: 'junk', pinned, why: why ?? (x.r.head === 'mailing' || pinned ? null : 'no_header_yet_junk') })

  // ── the lock and the entry ──
  const fresh = list.filter((x) => x.r.gate < round), closed = fresh.filter((x) => x.l.access)
  if (closed.length) await over(closed.map((x) => shut(x, null)))
  await ai.entry(fresh.filter((x) => !x.l.access).map((x) => ({ ...x, letter: beside(x.l, { at: day(x.r.at), bulk: x.r.head === 'mailing' }) })), async (rows, got) => {
    const said = [], go = []
    for (const [j, { letter: _, ...x }] of rows.entries()) {
      const a = got[j], known = await knows(x), kind = enters(a, known), why = !a ? 'no_answer' : !a.sure ? 'unsure' : null
      if (kind === 'access') said.push(shut(x, 'password_found_by_entry'))
      else if (kind === 'junk') said.push(junk(x, known.pin?.state === 'noise', null))
      else if (x.r.answered) said.push({ ...x, kind })
      else { go.push({ letter: x.r.letter, ...NONE, gate: round, urgent: a?.urgent === true, why }); Object.assign(x.r, { gate: round, urgent: a?.urgent === true, why }) }
    }
    if (go.length) await sayTrial(of, [...Object.keys(NONE), 'gate'], go, env)
    if (said.length) { await over(said); for (const x of said) x.r.done = round }
  })
  if (ai.wait) return

  // ── the router ──
  const hand = list.filter((x) => !x.l.access && x.r.done < round && x.r.gate === round).map((x) => ({ ...x, letter: beside(x.l, { at: day(x.r.at) }) }))
  while (hand.length && !ai.wait) await ai.route(hand, { caller, box, topics }, async (rows, got) => {
    const said = []
    for (const [j, { letter: _, ...x }] of rows.entries()) {
      const g = got[j], known = await knows(x)
      if (!g) { said.push({ ...x, kind: 'letter', why: 'no_answer' }); continue }
      const { state, junk: thrown } = placeOf(g, { ...known, mine: false })
      said.push(thrown ? junk(x, Boolean(known.pin), x.r.why) : { ...x, kind: 'letter', state, line: g.gist ?? subjectOf(x.l), why: x.r.why ?? (x.r.urgent && !WAITS.includes(state) ? 'urgent_but_waits_for_nobody' : null) })
    }
    await over(said)
  })
}

// ── THE DOOR (`/api/mail-group`, id «trial») ──
const NO = { ok: true, state: null, total: null, done: 0, trouble: null, until: null, counts: null, answered: null, list: [], next: null }
/** Why it stands still, in words. */
async function troubleWords(caller, t, lang, env) {
  const shut = await shutWords(caller, lang, env, { hold: false })
  return shut ?? (t.trouble ? trialWords(lang).trouble[t.trouble.code](t.trouble) : null)
}
export async function seeTrial(caller, box, { cursor }, lang, env) {
  if (cursor && !isTrialCursor(cursor)) return refuse(422, 'bad_input', lang, 'cursor')
  const of = { caller, box: box.id }, t = await readTrial(of, env), rows = t ? await trialRows(of, env) : [], far = howFar(box, t, rows), body = { ...NO, ...far }
  if (!far.state) return refuse(404, 'no_trial', lang)
  if (far.state === 'running') body.trouble = await troubleWords(caller, t, lang, env)
  if (far.state === 'ready' || far.state === 'ended') Object.assign(body, saidOfTrial(t, rows))
  if (far.state === 'ready' && rows.length) Object.assign(body, { until: t.ready_at + TRIAL_DAYS }, trialPage(box, rows, cursor, lang))
  return { status: 200, body }
}
/** `soon` — whoever begins the run behind the answer. */
export async function pressOnTrial(caller, box, input, lang, env, soon = trialSoon) {
  const of = { caller, box: box.id }, bad = (x) => refuse(422, 'bad_input', lang, x)
  if (input.begin === true) {
    if (!box.hold) return refuse(409, 'no_hold', lang)
    const shut = shutBy({ ...box, hold: false }, caller, env)
    if (shut) return refuse(412, shut, lang)
    await beginTrial(of, env)
    const t = await readTrial(of, env), far = howFar(box, t, await trialRows(of, env))
    soon(caller, { env })
    return { status: 200, body: { ok: true, ...far } }
  }
  if (input.end === true) return endOf(caller, box, of, lang, env)
  if (typeof input.letter !== 'string') return bad('begin')
  if (input.wrong !== true && input.wrong !== null) return bad('wrong')
  const n = numberIn(box.id, input.letter)
  if (!box.hold || !n || !await pressTrial(of, n, input.wrong, env)) return bad('letter')
  return { status: 200, body: { ok: true, letter: input.letter, wrong: input.wrong, counts: numbersOfTrial(await trialRows(of, env)).counts } }
}
/** The numbers are kept, the rows go, the hold is off, and only then it has ended: a stop between any two, and the same press goes on. */
async function endOf(caller, box, of, lang, env) {
  const t = await readTrial(of, env)
  if (stateOfTrial(box, t) !== 'ready') return refuse(409, 'not_ready', lang)
  const said = saidOfTrial(t, await trialRows(of, env))
  await closeTrial(of, env); await setHold(of, false, env); await endTrial(of, env)
  return { status: 200, body: { ok: true, state: 'ended', hold: false, ...said } }
}
/** What the state of the box says of it. */
export async function trialOf(caller, box, env) { const of = { caller, box: box.id }, t = await readTrial(of, env); if (!t) return null; return howFar(box, t, t.state === 'ended' ? [] : await trialRows(of, env)) }
