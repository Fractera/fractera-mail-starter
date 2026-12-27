// A QUESTION TO THE MAIL (step 3.3; screens 10, 14, 17, 18, 27). Code gathers the cards and some words, the core's door thinks once, code puts the answer together. 🔒 Two thoughts at most, whichever road.
// The line to the mailbox is closed while the thought lasts. The words of letters live in this call alone: no file, no log.
import { openFor, refuse } from './box.mjs'
import { closedList } from './closed.mjs'
import { compose, formOf, headOf, MAX, rootsOf, shares, TEXTS, wordsIn } from './ask-input.mjs'
import { alike, wrongIn } from './ask-check.mjs'
import { dayOf, timeIn } from './day.mjs'
import { findLetters } from './find.mjs'
import { cardsOf, correct } from './lists.mjs'
import { beside, clean } from './lock.mjs'
import { isTalk, nameOf } from './names.mjs'
import { ordersOf } from './orders.mjs'
import { lettersOfTalk, strayCard } from './open.mjs'
import { subjectsOf, wordsOfMails } from './read.mjs'
import { readBox } from './store.mjs'
import { think } from './think.mjs'
import { countLetters, lastOf, readThreads } from './threads.mjs'
import { askWords } from './words.mjs'

export const PACK_ASK = 'mail-ask'
/** The caller waits up to 190 s (the core, 26 December): a thought is given 90, an opening of the box 25, and the second thought what is left. */
export const WHOLE = 187_000, THOUGHT = 90_000, BOX = 25_000
const NAMED = 5
export const within = (p, ms) => { let t; return Promise.race([p, new Promise((ok) => { t = setTimeout(() => ok({ refused: 'server_silent' }), ms) })]).finally(() => clearTimeout(t)) }
/** Why there was no thought, as a refusal of the door. */
export const waitOf = (r, lang) => (r.wait === 'limit' ? { status: 503, body: { ...refuse(503, 'limit', lang, r.until).body, until: r.until } } : refuse(503, r.wait === 'unavailable' ? 'unavailable' : 'busy', lang))
const talks = (c) => c.topic !== 'mailings' && !c.code

/** Which cards the question is about. @returns {{ main: any[], older: any[], strays: string[], letters: number, view: ReturnType<typeof dayOf> | null, day: string }} */
function scopeOf(t, box, q, at) {
  const today = timeIn(at, q.zone).day, day = q.day ?? today
  if (q.threads.length) { const main = q.threads.map((id) => t.cards[id]).filter(Boolean).sort((a, b) => b.at - a.at); return { main, older: [], strays: q.threads.filter((id) => !t.cards[id] && isTalk(box, id)).slice(0, NAMED), letters: main.reduce((n, c) => n + c.mails.length, 0), view: null, day } }
  const view = dayOf(t, day, q.zone, at), main = [...view.waiting, ...view.done.map((x) => x.c), ...view.unsorted, ...view.rest].filter(talks), has = new Set(main.map((c) => c.id))
  const others = Object.values(t.cards).filter((c) => !has.has(c.id) && talks(c) && (!q.day || c.mails.some((x) => x.at >= view.from && x.at < view.to))).sort((a, b) => b.at - a.at)
  return { main, older: others, strays: [], letters: view.letters, view, day }
}

/** Subjects of the cards and the words of the letters that go in first: who shares a word with the question, then who waits, then the newest. */
async function gather(client, box, s, q, closed) {
  const roots = rootsOf(q.text), subjects = new Map(), texts = new Map(), cards = [...s.main, ...s.older].slice(0, 300), strays = []
  for (const id of s.strays) { const { letters } = await lettersOfTalk(client, box, id, null, closed); if (letters.length) { strays.push(strayCard(id, letters)); texts.set(id, letters) } }
  const open = new Set()
  for (const f of new Set(cards.map((c) => lastOf(c).f))) { const here = cards.filter((c) => lastOf(c).f === f), got = await subjectsOf(client, f, here.map(lastOf), closed, box); for (const c of here) if (got.has(lastOf(c).u)) { open.add(c.id); subjects.set(c.id, got.get(lastOf(c).u)) } }
  const hit = (c) => shares(roots, [c.who, c.line, subjects.get(c.id), ...(c.files ?? [])].join(' ')), rank = (c) => (hit(c) ? 0 : c.state === 'wait_me' || c.state === 'act' ? 1 : 2)
  const order = cards.filter((c) => open.has(c.id)).map((c) => ({ c, r: rank(c) })).sort((a, b) => a.r - b.r || b.c.at - a.c.at)
  // in the chat of a matter the answer may stand in any letter of the talk, elsewhere the last one speaks
  const want = order.flatMap(({ c }) => (q.threads.length ? [...c.mails].sort((a, b) => b.at - a.at).slice(0, NAMED) : [lastOf(c)]).map((mail) => ({ id: c.id, mail }))).slice(0, TEXTS)
  for (const f of new Set(want.map((x) => x.mail.f))) {
    const here = want.filter((x) => x.mail.f === f), allowed = q.threads.length ? await subjectsOf(client, f, here.map((x) => x.mail), closed, box) : null
    const list = allowed ? here.filter((x) => allowed.has(x.mail.u)) : here, words = list.length ? await wordsOfMails(client, f, list.map((x) => x.mail), closed) : new Map()
    for (const { id, mail } of list) { const l = words.get(mail.u); if (l) texts.set(id, [...(texts.get(id) ?? []), beside(l, { mail, mine: Boolean(mail.me) })]) }
  }
  return { subjects, texts, strays, order: [...strays.map((c) => c.id), ...order.map((x) => x.c.id)], hits: new Set(order.filter((x) => x.r === 0).map((x) => x.c.id)) }
}
/** A letter that is not sorted yet has no name on its card: its own words name it. */
const named = (c, texts) => { const l = texts.get(c.id)?.find((x) => !x.mine); return c.who || !l ? c : { ...c, who: l.from.name ?? l.from.address, address: l.from.address, line: c.line ?? (l.subject.slice(0, 90) || null), files: c.files.length ? c.files : l.files } }

/** @param {{ text: string, lang: string, zone: string, day: string | null, threads: string[], before: { q: string, a: string }[], model?: unknown, effort?: unknown }} q @returns {Promise<{ status: number, body: any }>} */
export async function answerTo(caller, asks, env, { at, ask }) {
  // our own earlier answer comes back from the caller: it was made of letters, so it passes the lock again; the person's words do not
  const q = { ...asks, before: asks.before.map((b) => ({ ...b, a: clean(b.a) })) }
  const began = Date.now(), box = await readBox(caller, env), t = await readThreads(caller, env), closed = await closedList(caller, env), w = askWords(q.lang), s = scopeOf(t, box, q, at), all = await countLetters(caller, env), today = timeIn(at, q.zone).day
  const thought = ({ letters, build }) => think({ letters, build }, { ask, env, pack: PACK_ASK, model: q.model, effort: q.effort, timeout: Math.max(5000, Math.min(THOUGHT, WHOLE - (Date.now() - began))) })
  const wait = (r) => waitOf(r, q.lang)
  const open = (run) => within(openFor(caller, q.lang, env, run), BOX)

  // the person asks about someone they have closed: no thought is needed, and no letter is opened. An open letter by the same name — then the question is about that one
  const asked = wordsIn(q.text), isAsked = (name) => { const l = wordsIn(name).filter((x) => x.length > 2); return l.length > 0 && l.every((x) => asked.some((y) => alike(x, y))) }
  const shutBy = closed.find((c) => c.on && t.closed[c.id] > 0 && (q.text.toLowerCase().includes(c.value.toLowerCase().replace(/^@/, '')) || isAsked(c.name)))
  if (shutBy && ![...s.main, ...s.older].some((c) => c.who && isAsked(c.who))) return { status: 200, body: { ok: true, kind: 'closed', answer: w.closed(shutBy.name), letters: [], source: '', looked: { from: s.day, to: s.day, letters: 0, gmail: false }, did: [], order: null } }

  const first = await open((client) => gather(client, box, s, q, closed))
  if (first.refused && !first.detail && first.refused !== 'server_silent') return refuse(412, first.refused, q.lang)
  const g = first.got ?? { subjects: new Map(), texts: new Map(), strays: [], order: [], hits: new Set() }, silent = Boolean(first.refused)
  s.letters += g.strays.reduce((n, c) => n + c.mails.length, 0)
  const main = [...g.strays, ...s.main].map((c) => named(c, g.texts)), older = [...s.older].sort((a, b) => Number(g.hits.has(b.id)) - Number(g.hits.has(a.id)) || b.at - a.at).map((c) => named(c, g.texts))
  const v = s.view, counts = v ? [`Not shown: mailings ${v.quiet.mailings}, letters of senders the person closed ${v.quiet.closed}`] : []
  const about = q.threads.length ? `Looked: the letters of one matter, ${s.letters}` : `Looked: ${s.day === today ? 'today, ' : ''}${s.day}, letters ${s.letters}${q.day ? '' : '; then older ones'}`
  const one = compose({ head: headOf(q, at, [about, ...counts]), main, older, subjects: g.subjects, texts: g.texts, order: g.order, zone: q.zone })

  const inDay = (c) => (v ? c.mails.some((x) => !x.me && x.at >= v.from && x.at < v.to) || v.done.some((x) => x.c.id === c.id) || Boolean(q.day) : true)
  /** Where it was looked, by code alone. */
  const place = (cards, searched) => {
    const far = v && cards.some((c) => !inDay(c)), last = cards[0], from = far ? timeIn(Math.min(...[...one.shown, ...cards].map((c) => c.at)), q.zone).day : s.day
    const looked = { from: v ? from : timeIn(Math.min(at, ...main.map((c) => c.at)), q.zone).day, to: v ? s.day : today, letters: far ? all.letters : s.letters, gmail: searched }
    const lost = one.left.reduce((n, c) => n + Math.max(1, v ? c.mails.filter((x) => !x.me && x.at >= v.from && x.at < v.to).length : c.mails.length), 0), day = w.day(s.day, today)
    const source = searched ? w.box : silent ? w.cardsOnly : cards.length === 1 ? w.one(last.who ?? last.address ?? '?', w.day(timeIn(last.at, q.zone).day, today), timeIn(last.at, q.zone).hour) : !v ? w.matter(s.letters) : lost ? w.some(Math.max(0, s.letters - lost), s.letters, day) : far ? w.span(from, today) : w.all(s.letters, day)
    return { source, looked }
  }
  const say = async (kind, answer, cards, { searched = false, did = [], orders = [] } = {}) => ({ status: 200, body: { ok: true, kind, answer, letters: await cardsOf(caller, cards, q.lang, env), ...place(cards, searched), did, orders, order: orders[0]?.ids.length === 1 ? { do: orders[0].do, id: orders[0].ids[0], words: orders[0].words } : null } })
  const ofDay = (c) => c.mails.some((x) => !x.me && x.at >= v.from && x.at < v.to), asksToday = Boolean(v) && !q.day && /сегодня|\btoday\b|\bhoy\b/i.test(q.text)
  /** «Today nobody wrote, the last letter is of the 26th» names a letter and is still a «no» (screen 18). */
  const kindOf = (cards, o) => (!cards.length || ((asksToday || (q.day && o.searched)) && !cards.some(ofDay)) ? 'none' : 'found')
  /** What the cards say themselves: the way out whenever the thought is empty or not to be trusted. */
  const lines = (cards, o = {}) => (cards.length ? say(kindOf(cards, o), cards.slice(0, NAMED).map((c) => `**${c.who ?? c.address ?? w.noName}**${c.line ? `: ${c.line}` : ''}`).join('\n'), cards.slice(0, NAMED), o) : say('none', w.none, [], o))
  /** What is handed over is the person's own words: a letter cannot put a number or a name into them. */
  const handed = (f, { shown, read }, wrong) => ordersOf(f, shown, { letters: [...shown.map((c) => c.line), ...[...read.values()].flat().filter((l) => !l.mine).map((l) => `${l.subject}\n${l.text}`)].join('\n'), said: [q.text, ...q.before.map((b) => b.q)].join('\n'), wrong: (s) => Boolean(wrong(s, true)), now: at, zone: q.zone })
  /** The orders, and one line beside them: an answer they asked for as well, or why the person must choose. */
  const give = (f, orders, shown, wrong, o) => {
    const ids = new Set(orders.flatMap((x) => x.ids)), cards = shown.filter((c) => ids.has(c.id) || o.did?.some((d) => d.id === c.id)), unclear = orders.find((x) => x.do === 'reply' && x.ids.length > 1)
    return say('order', f.answer && !wrong(f.answer) ? f.answer : unclear ? w.whom(unclear.ids.length) : '', cards.map((c) => o.fresh?.[c.id] ?? c), { ...o, orders })
  }
  /** One form put into an answer; null — it is empty, and there is nothing to say yet. */
  const settle = (f, { shown, read }, o = {}) => {
    const cards = f.letters.map((n) => shown[n - 1]), facts = { question: q.text, others: shown.filter((c) => !cards.includes(c)).map((c) => c.who), at, zone: q.zone }
    const wrong = (s, own) => { const x = s ? wrongIn(s, own ? { ...facts, cards: [], others: [] } : { ...facts, counts: [s.letters], cards: cards.map((c) => ({ c, subject: g.subjects.get(c.id), letters: read.get(c.id) })) }) : null; if (x) console.warn(`[mail] an answer was dropped: ${x} that no letter has`); return Boolean(x) }
    const { orders } = handed(f, { shown, read }, wrong)
    if (orders.length) return give(f, orders, shown, wrong, o)
    if (f.do !== 'tell') return lines(cards, o)
    if (!f.answer) return null
    return wrong(f.answer) ? lines(cards, o) : say(kindOf(cards, o), f.answer, cards, o)
  }

  /**
   * «The rest is not important». 🔒 A letter may ask for the same, so the wish is asked about once more with the person's words alone — no letter, no earlier answer of ours; only when both say so are the
   * letters marked, as the door `mail-threads` marks them. Nothing moves in the mailbox.
   */
  const hush = async (cards, f, orders, wrong) => {
    const alone = compose({ head: headOf({ ...q, before: q.before.map((b) => ({ q: b.q, a: '' })) }, at, ['Looked: nothing. These are the words of the person alone: do they ask to put letters away?']), main: [], zone: q.zone }), r = await thought(alone)
    if (r.wait) return wait(r)
    const alone1 = formOf(r.decision, 0), meant = [alone1, ...alone1.also].some((x) => x.do === 'quiet')
    if (!meant || !cards.length) return orders.length ? give(f, orders, one.shown, wrong, {}) : (f.do === 'tell' && settle(f, one)) || say('found', w.unclear, cards)
    const did = []
    for (const c of cards) if (t.cards[c.id] && !['know', 'noise'].includes(c.state) && (await correct(caller, { id: c.id, state: 'know', remember: 'thread' }, q.lang, env))) did.push({ id: c.id, state: 'know' })
    const fresh = (await readThreads(caller, env)).cards
    if (orders.length) return give(f, orders, one.shown, wrong, { did, fresh })
    return say('did', did.length ? w.did(did.length) : w.didNone, cards.map((c) => fresh[c.id] ?? c), { did })
  }

  const r1 = await thought(one)
  if (r1.wait) return wait(r1)
  const f1 = formOf(r1.decision, one.shown.length), named1 = f1.letters.map((n) => one.shown[n - 1])
  const check = (s, own) => (s ? wrongIn(s, { question: q.text, others: own ? [] : one.shown.filter((c) => !named1.includes(c)).map((c) => c.who), at, zone: q.zone, ...(own ? { cards: [] } : { counts: [s.letters, 2, 3], cards: named1.map((c) => ({ c, subject: g.subjects.get(c.id), letters: one.read.get(c.id) })) }) }) : null)
  const said1 = handed(f1, one, check)
  if (said1.quiet) return hush(said1.quiet, f1, said1.orders, check)
  const got1 = settle(f1, one)
  if (got1) return got1

  if (f1.find && !q.threads.length) {
    const got = silent ? { refused: true } : await open((client) => findLetters(client, box, f1.find, closed))
    if (got.refused) return lines(named1)
    const { letters, shut } = got.got, o = { searched: true }
    if (!letters.length) return shut ? say('closed', w.closedOne, [], o) : lines([], o)
    const talk = (l) => Object.values(t.cards).find((c) => c.mails.some((x) => x.m === l.mail.m)), texts = new Map(), found = new Map()
    for (const l of letters) { const kept = talk(l), id = kept?.id ?? l.id ?? nameOf(box.id, `r${l.mail.m}`); texts.set(id, [...(texts.get(id) ?? []), l]); found.set(id, kept) }
    const cards = [...found].map(([id, kept]) => named(kept?.who ? kept : strayCard(id, texts.get(id)), texts))
    const two = compose({ head: headOf(q, at, [`${about}: nothing there answers`, `Then the whole mailbox was searched for: ${f1.find}. Answer now out of what was found: there will be no other try`]), main: cards, texts, order: cards.map((c) => c.id), zone: q.zone, each: 3000 }), r2 = await thought(two)
    return r2.wait ? wait(r2) : settle(formOf(r2.decision, two.shown.length), two, o) ?? lines(cards, o)
  }

  // «the lines are not enough, give me the words of these» — in a matter a search means the same: its letters are all there is to look in
  const wanted = (named1.length ? named1 : q.threads.length && f1.find ? one.shown : []).slice(0, NAMED)
  if (!wanted.length || silent) return lines(wanted)
  const full = await open(async (client) => { const out = new Map(); for (const c of wanted) out.set(c.id, (await lettersOfTalk(client, box, c.id, t.cards[c.id]?.mails ?? null, closed)).letters); return out })
  if (full.refused) return lines(wanted)
  const texts = full.got, n = [...texts.values()].reduce((x, l) => x + l.length, 0)
  const two = compose({ head: headOf(q, at, [about, 'Below are the letters you asked for, in full. Answer now: there will be no other try']), main: wanted, texts, order: wanted.map((c) => c.id), zone: q.zone, each: Math.min(6000, Math.floor((MAX - 5000) / Math.max(1, n))) })
  const r2 = await thought(two)
  if (r2.wait) return wait(r2)
  return settle(formOf(r2.decision, two.shown.length), two) ?? lines(wanted)
}
