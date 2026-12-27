// THE GROUP OF ONE RULE (step 6.4; screens 30-31): its correspondences, the unread first, and the person's opening of it. From the cards; only the names of a mailing are read from the box, as in every list. The group of «offers» (step 6.7; screen 34) is by letters, from its own list, and never waits for the model.
import { allRules, barsOf, cardsOf, changeGroups, readGroups, ruleView } from './groups.mjs'
import { cardsOf as cardsOut, named } from './lists.mjs'
import { boxIn, nameOf } from './names.mjs'
import { offersOf, phraseOf, readOffers } from './offers.mjs'
import { now } from './store.mjs'
import { seeAll, unreadOf } from './unread.mjs'

const PAGE = 30, CURSOR = /^(\d{0,12})\.([01])\.(\d{1,12})\.([a-z0-9-]{1,40})$/
const order = (a, b) => b.open - a.open || b.at - a.at || (a.id === b.id ? 0 : a.id < b.id ? 1 : -1)
export const isCursor = (v) => CURSOR.test(v)
export const isRule = async (caller, id, env) => (await allRules(caller, 'en', env)).some((r) => r.id === id)

/** `cursor`: the second of the first page while something was unread on it, and the last row that was given. */
export async function groupPage(caller, { id, cursor }, lang, env) {
  const bar = (await barsOf(caller, env)).get(id), [, since, open, at, last] = CURSOR.exec(cursor ?? '') ?? [], after = last && { open: Number(open), at: Number(at), id: last }
  // the call begins behind the answer; the next request brings its words
  const offers = id === 'offers', reading = offers && await readOffers(caller, { env }) !== null, upTo = since ? Number(since) : undefined
  const all = (offers ? (await offersOf(caller, env, upTo)).map((r) => ({ r, id: nameOf(boxIn(r.id), r.n), at: r.at, open: Number(r.unread) })) : (await cardsOf(caller, id, env)).map((c) => ({ c, id: c.id, at: c.at, open: Number(unreadOf(c, bar, upTo).length > 0) }))).sort(order)
  const rows = after ? all.filter((x) => order(after, x) < 0) : all, page = rows.slice(0, PAGE), end = page.at(-1), names = offers ? new Map() : await named(caller, page.map((x) => x.c), env)
  const rule = await ruleView(caller, id, lang, env), from = after ? since : all[0]?.open ? now() : '', cards = offers ? [] : await cardsOut(caller, page.map((x) => x.c), lang, env)
  const row = ({ r, id: k, open: o }, i) => (offers ? { id: k, thread: r.id, from: r.who, address: r.address, subject: r.subject, line: r.line ?? null, ...(r.until ? { until: r.until } : {}), at: r.at, unread: o === 1 } : { ...cards[i], ...names.get(k), unread: o === 1 })
  return { ok: true, rule, unread: rule.unread, ...(offers ? { phrase: await phraseOf(caller, env), reading } : {}), list: page.map(row), next: rows.length > PAGE ? `${from}.${end.open}.${end.at}.${end.id}` : null }
}

/** The person opened it. Said twice — the same second; `null`: there was never anything to read. */
export async function seeGroup(caller, id, env) {
  await seeAll(caller, await cardsOf(caller, id, env), (await barsOf(caller, env)).get(id), env)
  // the caller knows it: no word «all is read» goes back to it
  if ((await readGroups(caller, env)).said?.[id]?.card) await changeGroups(caller, (g) => { g.said[id].card = false }, env)
  return { ok: true, unread: 0, readAt: (await cardsOf(caller, id, env)).flatMap((c) => c.mails).reduce((a, x) => Math.max(a, x.seen ?? 0), 0) || null }
}
