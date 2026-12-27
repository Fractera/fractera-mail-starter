// WHEN THERE IS SOMETHING TO SAY (step 4; screens 20, 21; the groups — `group-word.mjs`, step 6.5). At the end of a look, after the mailbox is closed: which letters are urgent, which of those told wait no more. 🔒 A person is never written to from
// here: the caller whose box it is gets the FACTS at its door `/api/mail-word` and words them itself. No model, no timer of its own. The hours are those of the person's clock.
// What is kept: on a card `told` — `m`, the letter a word was tried for; `tries`; `end` — the caller took it; `skip` — it gets no word of its own (the fourth letter of a look, the fifth word of a day, the
// switch was off), the digest may still name it; `big` — a big message stands in the person's chat. In the state `word` — `quiet`, the day an older caller had no such door; `urgent` — the words of today, each by its first letter; `digest` — the day of
// the last digest, its tries, was it the end of it.
import { neighbourFetch } from '../neighbour.mjs'
import { digestOf, offersHour, settingsOf } from './box.mjs'
import { closedList } from './closed.mjs'
import { groups } from './group-word.mjs'
import { cardsOf } from './lists.mjs'
import { boxIn, nameOf } from './names.mjs'
import { offersBrief, offersOf } from './offers.mjs'
import { now, patch, readBox, readState, zoneOf } from './store.mjs'
import { changeThreads, deedsOf, important, lastOf, QUARTER, readThreads } from './threads.mjs'
import { dayAfter, dayStartIn, digestDue, timeIn } from './wall.mjs'

export const MORNING = '08:00', NIGHT = '22:00', LETTERS = 3, WORDS = 4, TRIES = 2, WAITING = 5, DUE = 3, CLOSED = 3, COUNTED = 200

/** @returns {Promise<'end' | 'again' | 'none'>} `end` — never again (a defect of ours too: it stands in the log), `again` — once more at the next look, `none` — an older caller has no such door */
export async function tellCaller(caller, body, env) {
  let r, b
  try {
    r = await neighbourFetch(caller, '/api/mail-word', { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) }, { env })
    b = await r.json().catch(() => null)
  } catch { return 'again' }
  if (r.ok && b?.ok === true) return 'end'
  if (r.status === 404) return 'none'
  if (r.status !== 503) console.warn(`[mail] ${caller} did not take the word «${body.kind}»: HTTP ${r.status}`)
  return r.status === 403 || r.status === 422 ? 'end' : 'again'
}

const newest = (a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)
/** The name of one letter of a card. */
export const letterOf = (c, x) => nameOf(boxIn(c.id), x.n)
/** The last day of a card's matter: its own day, else the day after the letter. */
const lastDay = (c, zone) => c.term ?? dayAfter(timeIn(lastOf(c).at, zone).day)
/** Does it wait for the person now; an own letter that is not sorted yet has ended the waiting all the same. */
export const waits = (c) => important(c) && !(c.todo && lastOf(c).me)
/** Is its newest letter urgent and still to be told, by any word. One the router was silent of is `todo`, and its card shows it: code told who wrote. `ended` — the end of the first pass: what came before it is no news. */
export function isNews(c, { ended, day, zone }) {
  const last = lastOf(c)
  return c.urgent === true && important(c) && (!c.todo || c.shown === last.n) && !last.me && !last.spam && c.topic !== 'mailings' && last.at > ended && lastDay(c, zone) >= day && !(c.told?.m === last.m && c.told.end)
}
const own = (c) => { const t = c.told, last = lastOf(c); return t?.m !== last.m || (!t.skip && !t.end && t.tries < TRIES) }
/** This letter has a word «urgent» of its own ahead of it: the group does not run before it. */
export const ownWordAhead = (c, m, o) => lastOf(c).m === m && isNews(c, o) && own(c)
/** One card, as it stands at this moment: a door may have changed or removed it while a word was on its way. */
const mark = (caller, ids, change, env) => (ids.length ? changeThreads(caller, (t) => { for (const id of ids) if (t.cards[id]) change(t.cards[id]) }, env, { ids }) : null)
/** The caller took a word that names this letter: a big message stands from now on. `m` — the letter that was named, whatever has come since. */
export const taken = (c, m, zone) => { const mail = c.mails.find((x) => x.m === m); c.told = { m, end: true, big: { from: mail?.at ?? c.at, last: lastDay(c, zone) } } }

/** Will the look that began then say the digest or the day's word of the mailings: the hour has come, and the caller has a door for a word. */
export async function morningOf(caller, began, env) {
  const box = await readBox(caller, env), s = await readState(caller, env), at = now()
  if (!box?.on || caller === 'node' || !s.first?.ended || s.word?.quiet === timeIn(at, zoneOf(box)).day) return null
  return [digestOf(box, s), await offersHour(caller, box, s, env)].map((o) => digestDue(o, at)).find((due) => due && began >= due.to) ?? null
}
/** @param {string} caller @param {{ env?: NodeJS.ProcessEnv, tell?: typeof tellCaller, began?: number }} [o] `began` — when the look began that ends with this */
export async function speak(caller, { env = process.env, tell = tellCaller, began = now() } = {}) {
  const box = await readBox(caller, env), { first, word = {} } = await readState(caller, env), at = now(), zone = zoneOf(box), { day, hour } = timeIn(at, zone)
  // the node itself has no door for a word; the first pass is no news
  if (!box?.on || caller === 'node' || !first?.ended || word.quiet === day) return
  const o = { env, tell, at, zone, day, hour, ended: first.ended, settings: settingsOf(box), lang: box.lang, began }
  const quiet = async () => patch(caller, 'state', { word: { ...(await readState(caller, env)).word, quiet: day } }, env)
  if (await settled(caller, o) === 'none') return quiet()
  const due = digestDue(digestOf(box, await readState(caller, env)), at)
  // the look began before the hour of the digest: the next one, in a minute, says it, and the night's letters wait for it
  if (due && began < due.to) return
  const morning = due ? await digest(caller, due, o) : {}
  if (morning.said === 'none') return quiet()
  if (await urgent(caller, { ...o, hold: morning.hold }) === 'none') return quiet()
  if (await groups(caller, o) === 'none') return quiet()
}

/** Told as urgent, and waits no more: the person answered, marked it, or its day is over. Once. */
async function settled(caller, { env, tell, day, zone, lang }) {
  const over = [], ends = []
  for (const c of Object.values((await readThreads(caller, env)).cards)) {
    const big = c.told?.big
    if (!big || (waits(c) && big.last >= day)) continue
    const deed = deedsOf(c).findLast((d) => d.at >= big.from), past = big.last < day
    over.push(c)
    ends.push(deed ? { did: deed.did, doneAt: deed.at } : { did: 'over', doneAt: past ? dayStartIn(dayAfter(big.last), zone) : lastOf(c).at })
  }
  if (!over.length) return
  const list = (await cardsOf(caller, over, lang, env)).map((c, i) => ({ ...c, ...ends[i] })), ids = list.map((c) => c.id)
  await mark(caller, ids, (c) => { if (c.told?.big) c.told.big.tries = (c.told.big.tries ?? 0) + 1 }, env)
  const said = await tell(caller, { kind: 'settled', letters: list.sort((a, b) => b.doneAt - a.doneAt) }, env)
  await mark(caller, ids, (c) => { const big = c.told?.big; if (!big) return; if (said === 'none') big.tries--; else if (said === 'end' || big.tries >= TRIES) delete c.told.big }, env)
  return said
}

/**
 * The facts of one digest, from the cards alone. Letters of the spam are named nowhere here (the core, 26 December); they are counted, for they came.
 * @returns {{ body: any, news: Map<string, string> }} `news` — the urgent ones it tells, each with its letter
 */
export async function digestBody(caller, { day, to }, { env, at, zone, ended, lang }) {
  const t = await readThreads(caller, env), from = to - 86_400, inside = (x) => x >= from && x < to, came = (c) => c.mails.filter((x) => !x.me && inside(x.at)).length
  const cards = Object.values(t.cards), seen = cards.filter((c) => !lastOf(c).spam), all = seen.filter(waits).sort(newest), waiting = all.slice(0, WAITING)
  // dealt with since it came: an answer or a mark, so a bill that was paid is not named again
  const dealt = (c) => { const last = Math.max(0, ...c.mails.filter((x) => !x.me).map((x) => x.at)); return deedsOf(c).some((d) => d.at >= last) }
  const soon = (c) => (came(c) > 0 && (c.term ? c.term >= day : Boolean(c.amount))) || c.term === day || c.term === dayAfter(day)
  const due = seen.filter((c) => !waiting.includes(c) && !c.todo && c.state !== 'noise' && c.topic !== 'mailings' && soon(c) && !dealt(c)).sort((a, b) => (a.term ?? '9').localeCompare(b.term ?? '9') || newest(a, b)).slice(0, DUE)
  const named = [...waiting, ...due], sum = (o) => Object.entries(o ?? {}).reduce((n, [q, k]) => n + (inside(q * QUARTER) ? k : 0), 0), shut = sum(t.closedAt)
  // whose letters: by the person's own word for them, and nothing of the letter
  const closed = (await closedList(caller, env)).map((c) => ({ name: c.name, count: sum(t.closedOf?.[c.id]) })).filter((c) => c.count).sort((a, b) => b.count - a.count).slice(0, CLOSED)
  const news = new Map(named.filter((c) => isNews(c, { ended, day: timeIn(at, zone).day, zone })).map((c) => [c.id, lastOf(c).m]))
  // a mailing that the rule «offers» counts is told there, and not once more among the rest
  const offers = await offersBrief(caller, env), told = new Set(offers ? (await offersOf(caller, env)).filter((r) => r.unread).map((r) => r.m) : []), rest = cards.filter((c) => !named.includes(c) && !(c.todo && !lastOf(c).me)).flatMap((c) => c.mails.filter((x) => !x.me && inside(x.at) && !told.has(x.m)).map((x) => ({ c, x }))).sort((a, b) => b.x.at - a.x.at)
  const rows = await cardsOf(caller, named, lang, env)
  return {
    news, body: {
      kind: 'digest', day, from, to, letters: cards.reduce((n, c) => n + came(c), 0) + shut, rest: rest.length, closed, offers,
      waiting: rows.slice(0, waiting.length), waitingAll: all.length, due: rows.slice(waiting.length), urgent: [...news.keys()],
      // whose letters the two numbers count: the caller takes away those its matters have told
      counted: { waitingAll: all.slice(0, COUNTED).map((c) => letterOf(c, lastOf(c))), rest: rest.slice(0, COUNTED).map(({ c, x }) => letterOf(c, x)) },
    },
  }
}

/** Once a day, after a look. → what the caller said, and the letters that wait for the second try of it */
async function digest(caller, due, o) {
  const { env, tell, zone } = o, { body, news } = await digestBody(caller, due, o), said = (await readState(caller, env)).word?.digest, had = said?.day === due.day ? said.tries ?? 0 : 0
  const keep = async (x) => patch(caller, 'state', { word: { ...(await readState(caller, env)).word, digest: { day: due.day, ...x } } }, env)
  // truly nothing: no letter, nobody waits, nothing is due
  if (!body.letters && !body.waitingAll && !body.due.length) { await keep({ end: true }); return {} }
  await keep({ tries: had + 1 })
  const r = await tell(caller, body, env)
  // the letters it told, then the end of it: a stop between the two says it once more, and nothing is lost
  if (r === 'end') { await mark(caller, [...news.keys()], (c) => taken(c, news.get(c.id), zone), env); await keep({ end: true }) }
  if (r === 'none') await keep({ tries: had })
  return { said: r, hold: r === 'again' && had + 1 < TRIES ? [...news.keys()] : [] }
}

/** One word of at most three letters by day; what does not fit stands in «waits for you» and in the digest. */
async function urgent(caller, { env, tell, day, hour, zone, ended, settings, lang, hold = [] }) {
  const news = Object.values((await readThreads(caller, env)).cards).filter((c) => isNews(c, { ended, day, zone }) && own(c) && !hold.includes(c.id)).sort(newest)
  if (!news.length) return
  const named = new Map(news.map((c) => [c.id, lastOf(c).m])), big = (c) => (c.told?.big ? { big: c.told.big } : {})
  const skip = (list) => mark(caller, list.map((c) => c.id), (c) => { c.told = { ...big(c), m: named.get(c.id), skip: true } }, env)
  if (!settings.urgentNow) return void await skip(news)
  if (hour < MORNING || hour >= NIGHT) return
  const count = (await readState(caller, env)).word?.urgent, words = count?.day === day ? count.of : []
  if (words.length >= WORDS) return void await skip(news)
  const now3 = news.slice(0, LETTERS), ids = now3.map((c) => c.id), before = new Map(now3.map((c) => [c.id, c.told]))
  await skip(news.slice(LETTERS))
  await mark(caller, ids, (c) => { const m = named.get(c.id), t = c.told; c.told = { ...big(c), m, tries: (t?.m === m ? t.tries ?? 0 : 0) + 1 } }, env)
  const said = await tell(caller, { kind: 'urgent', letters: (await cardsOf(caller, now3, lang, env)).map((c, i) => ({ ...c, proven: now3[i].proven ?? null, links: now3[i].links === true })) }, env)
  // a word is counted by its first letter: said once more after a stop, it is the same word
  if (said === 'end') { await patch(caller, 'state', { word: { ...(await readState(caller, env)).word, urgent: { day, of: [...new Set([...words, named.get(ids[0])])] } } }, env); await mark(caller, ids, (c) => taken(c, named.get(c.id), zone), env) }
  if (said === 'none') await mark(caller, ids, (c) => { if (before.get(c.id)) c.told = before.get(c.id); else delete c.told }, env)
  return said
}
