// WHAT A TRIAL SHOWS (step 9.6): its state, its numbers and its list, made of its rows. Pure: no base, no mailbox, no model. A letter is counted once: `letters` = `alive` + `junk` + `access` + `doubtful`; those the person answered are counted apart.
import { gmailOf, nameOf } from './names.mjs'
import { trialWords, wordsOf } from './words.mjs'

export const PARTS = ['lost', 'doubtful', 'access', 'junk'], TRIAL_PAGE = 50
const CURSOR = /^([0-3])\.(\d{1,12})\.([a-z0-9-]{1,40})$/
export const isTrialCursor = (v) => CURSOR.test(v)

/** `wrong` — how many verdicts of the list the person pressed: a letter that was pressed and is alive in a later round is mended, so it is not among them. */
export function numbersOfTrial(rows) {
  const open = rows.filter((r) => !r.answered), of = (part) => open.filter((r) => r.part === part).length
  return { counts: { letters: open.length, alive: open.filter((r) => !r.part).length, junk: of('junk'), access: of('access'), doubtful: of('doubtful'), wrong: open.filter((r) => r.part && r.wrong).length }, answered: { letters: rows.length - open.length, lost: rows.filter((r) => r.part === 'lost').length } }
}
/** A box that reads already has no trial under way, whatever a stop has left written. @returns {'waiting' | 'running' | 'ready' | 'ended' | null} null — there never was one */
export const stateOfTrial = (box, t) => (box.hold ? (t && t.state !== 'ended' ? t.state : t ? 'ended' : 'waiting') : t ? 'ended' : null)
/** While its rows stand they are the numbers, afterwards the numbers that were kept. */
export const saidOfTrial = (t, rows) => (rows.length || !t.counts ? numbersOfTrial(rows) : t.counts)
export function howFar(box, t, rows) {
  const state = stateOfTrial(box, t), open = rows.filter((r) => !r.answered)
  if (state === 'running') return { state, total: t.picked ? open.length : null, done: open.filter((r) => r.done >= t.round).length }
  if (state === null || state === 'waiting') return { state, total: null, done: 0 }
  const { letters } = saidOfTrial(t, rows).counts
  return { state, total: letters, done: letters }
}

const place = (r) => ({ rank: PARTS.indexOf(r.part), at: r.at, id: r.letter }), order = (a, b) => a.rank - b.rank || b.at - a.at || (a.id === b.id ? 0 : a.id < b.id ? 1 : -1)
/** All but the living: lost, doubtful, closed, junk; the newest first in each. */
export function trialPage(box, rows, cursor, lang) {
  const w = trialWords(lang), { code, codeMore } = wordsOf(lang), [, rank, at, id] = CURSOR.exec(cursor ?? '') ?? [], after = id && { rank: Number(rank), at: Number(at), id: id.split('-').at(-1) }
  const all = rows.filter((r) => r.part).sort((a, b) => order(place(a), place(b))).filter((r) => !after || order(after, place(r)) < 0), page = all.slice(0, TRIAL_PAGE), end = page.at(-1)
  return {
    list: page.map((r) => {
      const name = nameOf(box.id, r.letter)
      return { id: name, thread: nameOf(box.id, r.thread), part: r.part, kind: r.kind, from: r.who, address: r.address, subject: r.subject, line: r.kind === 'access' ? (r.state === 'wait_me' ? codeMore : code) : r.line, state: r.state, at: r.at, why: r.why, whyText: r.why && w.why[r.why], wrong: r.wrong ? true : null, gmail: gmailOf(box, name) }
    }),
    next: all.length > TRIAL_PAGE ? `${PARTS.indexOf(end.part)}.${end.at}.${nameOf(box.id, end.letter)}` : null,
  }
}
