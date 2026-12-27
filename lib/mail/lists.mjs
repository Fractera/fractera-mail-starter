// THE MAIL BY TOPICS AND STATES (step 2.4): what the screens 28, 9 and the lists behind them show, and the person's correction. Everything from the cards; only the names of a mailing, which are not
// kept, are read from the box at the moment they are asked for.
import { settingsOf, shutBy, withBox } from './box.mjs'
import { closedList } from './closed.mjs'
import { STATES } from './answers.mjs'
import { boxIn, nameOf } from './names.mjs'
import { markOffer, offersOn } from './offers.mjs'
import { wordsOfMails } from './read.mjs'
import { topicsOf } from './sort.mjs'
import { letters, now, putSenderRule, readBox, senderRules } from './store.mjs'
import { recordOf } from './tell.mjs'
import { changeThreads, important, lastOf, markOf, readThreads } from './threads.mjs'
import { wordsOf } from './words.mjs'

const PAGE = 30
const newest = (a, b) => b.at - a.at || (a.id === b.id ? 0 : a.id < b.id ? 1 : -1)
const topicName = (t, w) => (t.own ? t.name : w.topics[t.id])

export async function topics(caller, lang, env) {
  const box = await readBox(caller, env), w = wordsOf(lang), t = await readThreads(caller, env), cards = Object.values(t.cards), of = (s) => cards.filter((c) => c.state === s).length
  return {
    ok: true, since: box.since, letters: cards.filter((c) => c.topic || !c.todo).reduce((n, c) => n + c.mails.length, 0) + t.closedAll, gmailLabels: box.google && settingsOf(box).gmailLabels,
    states: Object.fromEntries(STATES.map((s) => [s, of(s)])),
    topics: (await topicsOf(caller, env)).map((x) => {
      const mine = cards.filter((c) => c.topic === x.id).sort((a, b) => Number(important(b)) - Number(important(a)) || newest(a, b))
      return { id: x.id, name: topicName(x, w), own: x.own === true, threads: mine.length, letters: mine.reduce((n, c) => n + c.mails.length, 0), line: x.id === 'mailings' ? (mine.length ? w.mailing : null) : mine.find((c) => c.line)?.line ?? null }
    }).filter((x) => x.threads || x.own),
    unsure: cards.filter((c) => !c.todo && !c.sure).length,
  }
}

/**
 * The rows of a list, the same in every door and in every word. `id` names the talk, `letter` — its last letter: every link leads to a letter, and `record` is that letter as `mail-find` gives it. `kind: access` — the card speaks of a letter the lock
 * closed: its line is ours, no word of the letter. A letter that is not in the base brings its own row (`strayCard`).
 */
export async function cardsOf(caller, list, lang, env) {
  if (!list.length) return []
  const box = await readBox(caller, env), w = wordsOf(lang), rows = new Map((await letters({ caller, box: box.id }, { letters: list.map((c) => lastOf(c).n) }, env)).map((r) => [r.letter, r]))
  return list.map((c) => {
    const last = lastOf(c), row = rows.get(last.n) ?? c.row
    return {
      id: c.id, letter: nameOf(boxIn(c.id), last.n), who: c.who, address: c.address, line: c.code ? (c.other ? w.codeMore : w.code) : c.line, topic: c.topic, state: c.state, request: c.request, urgent: c.urgent === true && important(c), term: c.term, amount: c.amount,
      sure: c.code && c.by === 'code' ? null : c.sure, by: c.by, letters: c.mails.length, at: c.at, spam: last.spam === true, files: c.files, kind: c.code ? 'access' : 'letter', record: row ? recordOf(row, box, caller, lang) : null,
    }
  })
}
export const cardOf = async (caller, c, lang, env) => (await cardsOf(caller, [c], lang, env))[0]

/** Who wrote these mailings: asked of the box now, kept nowhere. The box is silent — the rows stay without names. */
async function peek(caller, cards, env) {
  const box = await readBox(caller, env), names = new Map()
  if (!cards.length || shutBy(box, caller, env)) return names
  await withBox(caller, box, async (client) => {
    for (const f of new Set(cards.map((c) => lastOf(c).f))) {
      const here = cards.filter((c) => lastOf(c).f === f), words = await wordsOfMails(client, f, here.map(lastOf), await closedList(caller, env))
      for (const c of here) { const l = words.get(lastOf(c).u); if (l) names.set(c.id, { who: l.from.name ?? l.from.address, address: l.from.address, line: l.subject.replace(/\s+/g, ' ').trim().slice(0, 90) || null }) }
    }
  }, env)
  return names
}

/** The names of the mailings on this page: everything else has its own. */
export const named = (caller, page, env) => peek(caller, page.filter((c) => c.topic === 'mailings' && !c.who && !c.code), env)

export async function threads(caller, { topic, state, important: only, cursor, ids }, lang, env) {
  // these as they stand now (step 4.1): from the cards alone, no line to the server; one that is gone is not in the answer
  if (ids) { const t = await readThreads(caller, env, { ids }); return { ok: true, list: await cardsOf(caller, ids.filter((id) => Object.hasOwn(t.cards, id)).map((id) => t.cards[id]), lang, env), next: null } }
  const [at, id] = String(cursor ?? '').split('.'), after = at ? { at: Number(at), id } : null
  const list = Object.values((await readThreads(caller, env)).cards).filter((c) => !c.todo || c.topic || c.state).filter((c) => (!topic || c.topic === topic) && (!state || c.state === state) && (only !== '1' || important(c))).sort(newest).filter((c) => !after || newest(after, c) < 0)
  const page = list.slice(0, PAGE), names = await named(caller, page, env)
  return { ok: true, list: (await cardsOf(caller, page, lang, env)).map((c) => ({ ...c, ...names.get(c.id) })), next: list.length > PAGE ? `${page.at(-1).at}.${page.at(-1).id}` : null }
}

/** The person says where it belongs. «sender» makes a rule, and the other talks of that sender follow it at once. */
export async function correct(caller, { id, topic, state, remember }, lang, env) {
  const c = (await readThreads(caller, env, { ids: [id] })).cards[id]
  if (!c) return null
  let address = c.address, who = c.who, rule = null
  if (remember === 'sender' && !address) { const got = (await peek(caller, [c], env)).get(id); address = got?.address ?? null; who = got?.who ?? null }
  if (remember === 'sender' && address) {
    const had = (await senderRules(caller, env)).find((r) => r.address === address)
    rule = { ...had, address, name: who, ...(topic ? { topic } : {}), ...(state ? { state } : {}), at: now() }
    await putSenderRule(caller, rule, env)
  }
  const on = await offersOn(caller, env), thread = await changeThreads(caller, (t) => {
    for (const x of Object.values(t.cards)) {
      if (x.id !== id && !(rule && x.address === address && !x.fixed)) continue
      Object.assign(x, markOf(x, state), topic ? { topic } : {}, state ? { state } : {}, { by: 'you', sure: true, touched: now() }, x.id === id ? { fixed: { ...x.fixed, ...(topic ? { topic } : {}), ...(state ? { state, at: x.at } : {}) }, who: x.who ?? who, address: x.address ?? address } : {})
      markOffer(x, on)
    }
    return t.cards[id] ?? null
  }, env, rule ? {} : { ids: [id] })
  return { ok: true, thread: thread && await cardOf(caller, thread, lang, env), rule }
}
