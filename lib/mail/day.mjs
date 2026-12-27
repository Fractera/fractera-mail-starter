// ONE DAY OF THE MAIL (step 3.1; screens 1, 4, 8 and the first bubble of 10). Everything from the cards: no model, no line to the server. A day is the day of the person's own clock, not of this computer.
import { leftIn } from './box.mjs'
import { cardsOf } from './lists.mjs'
import { now, readBox } from './store.mjs'
import { countLetters, deedsOf, important, lastOf, QUARTER, readThreads } from './threads.mjs'
import { dayAfter, dayStartIn, timeIn } from './wall.mjs'

export { dayAfter, dayStartIn, isDay, isZone, timeIn } from './wall.mjs'

export const ROWS = 50
/**
 * The cards of one day, each in one place alone.
 * @returns {{ from: number, to: number, today: boolean, waiting: any[], done: { c: any, did: string, doneAt: number }[], rest: any[], unsorted: any[], letters: number, sorting: number, quiet: { mailings: number, notices: number, closed: number } }}
 */
export function dayOf(t, day, zone, at = now()) {
  const from = dayStartIn(day, zone), to = dayStartIn(dayAfter(day), zone), today = timeIn(at, zone).day === day, inside = (x) => x >= from && x < to
  const out = { from, to, today, waiting: [], done: [], rest: [], unsorted: [], letters: 0, sorting: 0, quiet: { mailings: 0, notices: 0, closed: 0 } }
  for (const [q, n] of Object.entries(t.closedAt ?? {})) if (inside(q * QUARTER)) out.quiet.closed += n
  out.letters += out.quiet.closed
  for (const c of Object.values(t.cards)) {
    const came = c.mails.filter((x) => !x.me && inside(x.at)), last = lastOf(c), deeds = deedsOf(c), deed = deeds.findLast((d) => inside(d.at))
    out.letters += came.length
    if (!came.length && !deed && !today) continue
    // an own letter that is not sorted yet has ended the waiting all the same
    const waits = important(c) && !(c.todo && last.me), after = came.length ? Math.max(...came.map((x) => x.at)) : 0
    if (waits && (today || (came.length && !deeds.some((d) => d.at >= after)))) out.waiting.push(c)
    else if (c.todo && !last.me && came.length) { out.sorting += came.length; out.unsorted.push(c) }
    else if (deed) out.done.push({ c, did: deed.did, doneAt: deed.at })
    else if (!came.length) continue
    // a closed letter is a row by itself, whatever its sender's rule says; a robot's living letter too (`quiet.notices` is 0 for one release more)
    else if (c.code) out.rest.push(c)
    else if (c.topic === 'mailings') out.quiet.mailings += came.length
    else if (c.todo) { out.sorting += came.length; out.unsorted.push(c) }
    else out.rest.push(c)
  }
  const fresh = (a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)
  for (const list of [out.waiting, out.rest, out.unsorted]) list.sort(fresh)
  out.done.sort((a, b) => b.doneAt - a.doneAt)
  return out
}

export async function dayView(caller, { day, zone }, lang, env, at = now()) {
  const box = await readBox(caller, env), t = await readThreads(caller, env), d = dayOf(t, day, zone, at), more = (list) => Math.max(0, list.length - ROWS), rows = (list) => cardsOf(caller, list, lang, env), done = d.done.slice(0, ROWS)
  return {
    ok: true, day, since: box.since, letters: d.letters, total: (await countLetters(caller, env)).letters, sorting: d.sorting,
    waiting: await rows(d.waiting.slice(0, ROWS)), done: (await rows(done.map((x) => x.c))).map((c, i) => ({ ...c, did: done[i].did, doneAt: done[i].doneAt })), rest: await rows(d.rest.slice(0, ROWS)),
    quiet: d.quiet, more: { waiting: more(d.waiting), done: more(d.done), rest: more(d.rest) }, left: await leftIn(caller, box, lang, env),
  }
}
