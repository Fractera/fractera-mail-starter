// WHICH RULES A CORRESPONDENCE FITS (step 6.2). Code first: who wrote first, who was asked, whose letters the rule names. Then one field more in the thought that sorts the letter anyway — no call more. What
// lay in the box before the rule is held against it once, 60 cards a thought. 🔒 A letter never puts itself under a rule: one that names a rule and its label is not believed. Topic and state are never touched.
import { askedBy } from './asked.mjs'
import { allRules, cardsForRules, changeGroups, fitsOf, PACK_RULE, readGroups, ruleInput, SHOWN } from './groups.mjs'
import { offersOf } from './offers.mjs'
import { ofCard } from './lock.mjs'
import { isGmail, numberIn } from './names.mjs'
import { openHeads } from './read.mjs'
import { now, readBox, zoneOf } from './store.mjs'
import { think } from './think.mjs'
import { changeThreads, lastOf, readThreads } from './threads.mjs'
import { groupWords } from './words.mjs'

/** How many cards of the past a new rule is held against: five thoughts. */
export const PAST = 300
/** How many old talks are asked of the box in one look. */
const TALKS = 100
const live = (c) => c.mails.filter((x) => x.k !== 'auto')
const firstOf = (c) => live(c).reduce((a, b) => (!a || b.at < a.at || (b.at === a.at && b.u < a.u) ? b : a), null)
const theyWrote = (c) => live(c).some((x) => !x.me)

/** The person's side began this talk, and somebody has answered. A first letter that is itself an answer (`re`) was not the first: then the box has said who began, or nobody knows. */
export const beganByUs = (c) => { const f = firstOf(c); return Boolean(f) && theyWrote(c) && (f.re ? c.first === 'me' : f.me === true) }

/** What code knows of one letter that came. `kind` — a person's letter closes the request it answers; none named (the trial) — it is only asked. @returns {string[]} */
export async function byCode(caller, { address, at, kind }, env) {
  if (!address) return []
  return [...(await askedBy(caller, { address, at, kind }, env) ? ['asked'] : []), ...(await readGroups(caller, env)).own.filter((r) => r.who.includes(address)).map((r) => r.id)]
}
/** The rules of a card after a letter: what it had stays, for the label stands on the whole talk; a rule that is gone goes; a letter in the spam brings none. */
export function rulesOf(c, more, own) {
  const all = new Set([...(c.rules ?? []), ...(lastOf(c).spam ? [] : [...(more ?? []), ...(beganByUs(c) ? ['asked'] : [])])])
  return [...all].filter((id) => id === 'asked' || own.some((r) => r.id === id))
}

const RULE = '(?:правил|папк|ярлы|rule|folder|label|regla|carpeta|etiqueta)', near = (name) => { const n = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp(`${RULE}[^\\n]{0,40}(?<![\\p{L}\\p{N}])${n}(?![\\p{L}\\p{N}])|(?<![\\p{L}\\p{N}])${n}(?![\\p{L}\\p{N}])[^\\n]{0,40}${RULE}`, 'iu') }
/** Do these words of a stranger name the rule itself: «put me into the rule «Личные»»? */
export const ordersRule = (words, names) => names.some((n) => n && near(n).test(String(words ?? '')))
/** What the sorting may answer with: own rules, and `asked` while something is waited for. `names` — by these a letter would call the rule. */
export async function offerOf(caller, asked, env) {
  const { asked: a } = groupWords((await readBox(caller, env)).lang), g = await readGroups(caller, env)
  return [...g.own.map((r) => ({ id: r.id, label: r.label.name, text: r.text, names: [r.id, r.label.name, r.name] })), ...(asked.length ? [{ id: 'asked', names: ['asked', a.label.name, a.name] }] : [])]
}
/** A rule kept while the thought about these cards lasted was not in that thought: they are held against it with the past. */
export async function tooLate(caller, offered, ids, env) {
  if ((await readGroups(caller, env)).own.some((r) => !offered.has(r.id))) await changeGroups(caller, (g) => { for (const r of g.own) if (!offered.has(r.id)) r.left = [...new Set([...(r.left ?? []), ...ids])].slice(0, PAST) }, env)
}

/** At «keep»: the senders its words name — all their cards at once, by code; what the draft did not see waits for the next look. @returns {{ fits: string[], left: string[] }} */
export async function atKeep(caller, d, who, env) {
  const cards = await cardsForRules(caller, env), fits = new Set([...d.fits, ...cards.filter((c) => who.includes(c.address)).map((c) => c.id), ...(await offersOf(caller, env)).filter((r) => who.includes(r.address)).map((r) => r.id)])
  return { fits: [...fits], left: cards.filter((c) => !fits.has(c.id) && d.seen[c.id] !== lastOf(c).m).slice(0, PAST).map((c) => c.id) }
}

/** The cards that lay there before the rule. The limit or a busy core leaves them for the next look. @returns {Promise<{ asked: number, wait?: any }>} */
export async function fitPast(caller, { env, ask } = {}) {
  let asked = 0
  for (const { id } of (await readGroups(caller, env)).own.filter((r) => r.left?.length)) for (;;) {
    const g = await readGroups(caller, env), r = g.own.find((x) => x.id === id), part = r?.left?.slice(0, SHOWN) ?? [], box = await readBox(caller, env)
    if (!part.length || !box?.on) break
    const cards = (await cardsForRules(caller, env)).filter((c) => part.includes(c.id))
    let fits = []
    if (cards.length) {
      const taken = (await allRules(caller, box.lang, env)).map((x) => x.label)
      const a = await think({ letters: cards.map((c) => ofCard(c)), build: (l) => ruleInput(caller, { lang: box.lang, zone: zoneOf(box) }, l, { at: now(), taken, kept: r }, env) }, { ask, env, pack: PACK_RULE })
      if (a.wait) return { asked, wait: a }
      asked++
      fits = fitsOf(a.decision, cards).filter((c) => !ordersRule(`${c.who}\n${c.line ?? ''}`, [r.label.name, r.name]))
    }
    // the rule may be gone by now
    if (!(await readGroups(caller, env)).own.some((x) => x.id === id)) break
    await changeThreads(caller, (t) => { for (const c of fits) if (t.cards[c.id]) t.cards[c.id].rules = [...new Set([...(t.cards[c.id].rules ?? []), id])] }, env, { ids: fits.map((c) => c.id) })
    await changeGroups(caller, (x) => { const y = x.own.find((z) => z.id === id); y.left = y.left.filter((k) => !part.includes(k)); if (!y.left.length) delete y.left; if (y.people) y.who = [...new Set([...y.who, ...fits.map((c) => c.address).filter(Boolean)])] }, env)
  }
  return { asked }
}

/** Cards that no rule was held against yet get what code knows, once. */
export async function fitOld(caller, env) {
  if (!Object.values((await readThreads(caller, env)).cards).some((c) => !c.rules && !c.todo)) return
  const { own } = await readGroups(caller, env)
  await changeThreads(caller, (t) => { for (const c of Object.values(t.cards)) if (!c.rules && !c.todo) c.rules = rulesOf(c, [], own) }, env)
}
/** A talk that began before the first day: its heads are asked of Gmail once, by its number, and only who began it is kept. Of another provider it is not known. */
export async function askWhoBegan(caller, client, path, closed, env) {
  const box = await readBox(caller, env)
  if (!box.google || !path) return
  const list = Object.values((await readThreads(caller, env)).cards).filter((c) => isGmail(c.id) && c.first === undefined && theyWrote(c) && firstOf(c).re).slice(0, TALKS), said = new Map()
  for (const c of list) {
    const lock = await client.getMailboxLock(path, { readOnly: true })
    let uids
    try { uids = (await client.search({ threadId: numberIn(box.id, c.id) }, { uid: true })) || [] } finally { lock.release() }
    const { heads } = await openHeads(client, path, uids.sort((a, b) => a - b).slice(0, 50), closed, box), first = firstOf({ mails: heads.map((h) => h.mail) })
    said.set(c.id, first?.me ? 'me' : 'other')
  }
  if (said.size) await changeThreads(caller, (t) => { for (const [id, who] of said) if (t.cards[id]) t.cards[id].first = who }, env, { ids: [...said.keys()] })
}
/** A request told after its answer had come: the cards that stand there are looked at at once. */
export const fitTold = (caller, a, hit, env) => changeThreads(caller, (t) => { for (const c of Object.values(t.cards)) if (!c.todo && !lastOf(c).spam && !lastOf(c).me && hit(a, c.address, c.at)) c.rules = [...new Set([...(c.rules ?? []), 'asked'])] }, env)
