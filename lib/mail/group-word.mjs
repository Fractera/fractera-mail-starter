// THE WORD «group» (step 6.5; screens 29, 32): new letters came to a rule whose switch is on. The same door as every word (`word.mjs`): we give the count and the freshest card, the caller words it and changes its card.
// What is kept: on a letter `said` — the rules whose word has counted it; in `groups.json` `said[id]` — `card`: a card with letters stands in the person's chat; `m`, `tries`: the letter a word was tried for ('0' — for «all is
// read»); of «offers», whose word is one a day, `day`, `tries`, `end` as of the digest. 🔒 The switch is off — nothing goes out, and what came meanwhile is no news later; it is only counted.
import { offersHour } from './box.mjs'
import { allRules, barsOf, cardsOf, changeGroups, readGroups } from './groups.mjs'
import { cardOf } from './lists.mjs'
import { facesByCard, offersOf, phraseOf } from './offers.mjs'
import { readBox, readState } from './store.mjs'
import { changeThreads } from './threads.mjs'
import { readAtOf, unreadOf } from './unread.mjs'
import { digestDue } from './wall.mjs'
import { COUNTED, letterOf, MORNING, NIGHT, ownWordAhead, TRIES } from './word.mjs'

/** 🔒 A letter with a key or a code: a rule puts its label on it and does nothing else (the mend 10.9), so it is counted without a word. */
const coded = ({ c, x }) => c.code === true && c.shown === x.n
const newest = (a, b) => b.x.at - a.x.at || (a.x.m < b.x.m ? 1 : -1)
/** These letters are counted by a word of this rule. */
async function markSaid(caller, id, list, env) {
  const want = list.filter(({ x }) => !x.said?.includes(id))
  if (want.length) await changeThreads(caller, (t) => { for (const { c, x } of want) for (const y of t.cards[c.id]?.mails ?? []) if (y.m === x.m) y.said = [...(y.said ?? []), id] }, env, { ids: [...new Set(want.map(({ c }) => c.id))] })
}
/** A rule deleted while its word was on the way leaves nothing behind. */
const keep = (caller, id, part, env) => changeGroups(caller, (g) => { if (id === 'asked' || (id === 'offers' ? !g.offers.gone : g.own.some((r) => r.id === id))) g.said = { ...g.said, [id]: { ...g.said?.[id], ...part } } }, env)

/** One word for each rule with something new, after the urgent ones. → 'none' — the caller has no such door */
export async function groups(caller, o) {
  for (const { id } of await allRules(caller, o.lang, o.env)) if (await group(caller, id, o) === 'none') return 'none'
}

async function group(caller, id, { env, tell, at, began, day, hour, zone, ended, lang }) {
  // read anew for each: the word before it took its time
  const rule = (await allRules(caller, lang, env)).find((r) => r.id === id)
  if (!rule) return
  const daily = id === 'offers', bar = (await barsOf(caller, env)).get(id), rows = daily ? new Map((await offersOf(caller, env)).filter((r) => r.unread).map((r) => [r.m, r])) : null
  const cards = await cardsOf(caller, id, env), open = cards.flatMap((c) => unreadOf(c, bar).filter((x) => !rows || rows.has(x.m)).map((x) => ({ c, x }))).sort(newest), fresh = open.filter(({ x }) => !x.said?.includes(id))
  if (!rule.chat) return await markSaid(caller, id, fresh, env)
  // told as urgent: the person knows of it, the group only counts it
  await markSaid(caller, id, fresh.filter((y) => coded(y) || (y.c.told?.m === y.x.m && y.c.told.end)), env)
  // the digest's hour is the person's own choice, so the night does not hold the word of the mailings
  const due = daily ? digestDue(await offersHour(caller, await readBox(caller, env), await readState(caller, env), env), at) : null
  if (daily ? !due || began < due.to : hour < MORNING || hour >= NIGHT) return
  // a letter that is not sorted yet waits: it may turn out urgent
  const news = fresh.filter(({ c, x }) => !c.todo && !coded({ c, x }) && !(c.told?.m === x.m && c.told.end) && !ownWordAhead(c, x.m, { ended, day, zone })), said = (await readGroups(caller, env)).said?.[id] ?? {}, over = !open.length && said.card === true
  if (!news.length && !over) { if (daily) await keep(caller, id, { day: due.day, tries: undefined, end: true }, env); return }
  const m = over ? '0' : news[0].x.m, tries = daily ? (said.day === due.day ? said.tries ?? 0 : 0) : said.m === m ? said.tries ?? 0 : 0
  // tried twice and not taken: no third time, a newer letter begins anew
  if (tries >= TRIES) return await markSaid(caller, id, open, env)
  const mine = (n) => (daily ? { day: due.day, tries: n, end: undefined } : { m, tries: n })
  await keep(caller, id, mine(tries + 1), env)
  const { c, x } = open.find((y) => !y.c.todo) ?? {}, r = c && !c.who ? rows?.get(x.m) ?? (await facesByCard(caller, env)).get(c.id) : null
  const body = { kind: 'group', rule: { id, name: rule.label.name, color: rule.label.color }, unread: open.length, ...(over ? { readAt: readAtOf(cards, bar) ?? at } : { ...(daily ? { phrase: await phraseOf(caller, env) } : {}), last: { ...await cardOf(caller, c, lang, env), ...(r ? { who: r.who, address: r.address, line: r.line ?? r.subject ?? null } : {}) }, at, counted: { unread: open.slice(0, COUNTED).map((y) => letterOf(y.c, y.x)) } }) }
  const answer = await tell(caller, body, env)
  if (answer === 'none') await keep(caller, id, mine(tries), env)
  // the card in the chat, the letters it counts, the end of the day's word: whichever a stop leaves out, the next look puts there
  if (answer === 'end') { await keep(caller, id, { card: !over, ...(daily ? {} : { m: undefined, tries: undefined }) }, env); await markSaid(caller, id, open, env); if (daily) await keep(caller, id, { tries: undefined, end: true }, env) }
  return answer
}
