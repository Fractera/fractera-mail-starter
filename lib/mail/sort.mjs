// THE ORDER OF THE LETTERS (step 9.4): each has a record of its own. The lock (read.mjs), then the entry — a letter or junk, a secret or none — then the router: what it is about, what it asks, whose matter it may be. 🔒 A header of a mailing is a fact
// for the entry and never a verdict; a letter is junk only by the entry's sure word, and not one of a matter, one that answers what the person asked elsewhere, or one whose sender they pinned. Its secret is heard always.
// A debt is an empty column: `kind` the entry, `sorted_at` the router. A limit, a silent core or a power cut leaves it, the next look goes on from there. The person's own letters pass no entry, and the router reads those of a matter alone.
import { closedList } from './closed.mjs'
import { timeIn } from './wall.mjs'
import { byCode, ordersRule, rulesOf, tooLate } from './fit.mjs'
import { readGroups } from './groups.mjs'
import { day, enters, faceOf, heads, isOther, placeOf, subjectOf } from './heads.mjs'
import { DAY_MOST, LOOK_MOST, TOPICS } from './inputs.mjs'
import { attached, GOOGLE, provenOf, WAITS } from './letter.mjs'
import { beside, clean } from './lock.mjs'
import { nameOf } from './names.mjs'
import { markOffer, offersOn } from './offers.mjs'
import { linksOf, wordsOfMails } from './read.mjs'
import { jobGists, letters, now, ownTopics, patch, readBox, readState, senderRules, setLetters, zoneOf } from './store.mjs'
import { lastOf, settleCards } from './threads.mjs'

/** The router was silent of a letter in so many looks: from then on it is asked again once a day. */
const TRIES = 3, AGAIN = 86_400
const CHUNK = 50, KEEP = 100
export const topicsOf = async (caller, env) => [...TOPICS.map((id) => ({ id })), ...(await ownTopics(caller, env)).map((t) => ({ ...t, own: true }))]
const JUNK = { topic: 'mailings', state: 'noise' }
/** A card of a mailing names no sender and no subject: they stand in the list of the rule «offers» for 30 days, or nowhere when that rule is deleted. */
const isBare = (c) => c.topic === 'mailings' && c.state === 'noise' && !c.code
const NOTHING = { language: null, line: null, about: null, firm: null, term: null, amount: null, place: null, numbers: [], files: [], steps: null, guess: null }

/** The talks with the newest letter first, inside a talk in the order of time. @param {any[]} rows in the order of time */
export const inOrder = (rows) => [...Map.groupBy(rows, (r) => r.thread).values()].sort((a, b) => b.at(-1).at - a.at(-1).at).flat()

/**
 * What one letter does to the card of its talk. The card speaks by its newest letter that is a letter: junk that came after a person's words does not hide them, and an own letter that nobody read only ends the waiting.
 * @param {any} c @param {any} x
 */
function onCard(c, x, { rulesNow, offersThere }) {
  const { set } = x, last = lastOf(c), isLast = last.n === x.n, shown = c.shown && c.mails.find((m) => m.n === c.shown), own = c.fixed ?? {}
  // an own letter whose words nobody read stands on the card while there is nothing else
  const newer = !shown || (!c.topic && !c.code) || x.at >= shown.at, hides = x.kind === 'junk' && shown && !isBare(c), quiet = x.quiet && shown
  if (newer && !hides && !quiet) {
    Object.assign(c, { proven: undefined, links: undefined, who: set.who, address: set.address, line: set.line, term: set.term, amount: set.amount, files: set.files.map((f) => f.name), topic: set.topic ?? (x.kind === 'access' && c.topic === 'mailings' ? null : c.topic), state: set.state, request: set.request, urgent: set.urgent, sure: set.sure, by: set.by, shown: x.n, code: x.kind === 'access' ? true : undefined, other: x.kind === 'access' && x.other ? true : undefined })
    if (set.urgent) Object.assign(c, { proven: set.proven, links: set.links })
  } else if (!c.topic && x.kind === 'letter' && set.topic) c.topic = set.topic // the newer one is closed: the talk is known by this one
  if (last.me && (isLast || newer) && !hides) Object.assign(c, { state: 'wait_them', request: false, urgent: false })
  if (own.topic) Object.assign(c, { topic: own.topic, by: 'you', sure: true })
  if (own.state && own.at === c.at) c.state = own.state
  if (isBare(c)) Object.assign(c, { who: null, address: null, line: null, files: [] })
  c.touched = now()
  c.rules = rulesOf(c, x.rules, rulesNow)
  markOffer(c, offersThere)
  if (isLast && !x.owed) delete c.todo
}

/** @returns {Promise<{ asked: number, wait?: { wait: string, until?: number, why?: string } }>} `asked` — how many letters the router answered of */
export async function sortCards(caller, client, { env, ask, mayAsk = true, still = async () => {}, cut = () => {}, ours = new Map(), matters = [] } = {}) {
  const box = await readBox(caller, env), of = { caller, box: box.id }, closed = await closedList(caller, env), pins = await senderRules(caller, env), topics = await topicsOf(caller, env)
  const due = (r) => (r.tries ?? 0) < TRIES || (r.tried_at ?? 0) <= now() - AGAIN, owed = async () => inOrder(await letters(of, { owed: 'sorted_at' }, env)).filter(due), on = async () => (await readBox(caller, env))?.on
  const ai = heads({ ask, env, still, cut })
  let asked = 0
  /** The words of the freshest letters, kept from the entry to the router. */
  const read = new Map()

  const wordsFor = async (rows) => {
    const need = rows.filter((r) => !read.has(r.letter)), got = new Map(rows.filter((r) => read.has(r.letter)).map((r) => [r.letter, read.get(r.letter)]))
    for (const [f, here] of Map.groupBy(need, (r) => r.folder)) { const words = await wordsOfMails(client, f, here.map((r) => ({ u: r.uid, n: r.letter, k: r.head, ...(r.mine ? { me: true } : {}) })), closed); for (const r of here) got.set(r.letter, words.get(r.uid) ?? null) }
    return got
  }
  /** The answers go into the cards as they stand NOW: a door may have changed or removed one meanwhile. */
  const settle = async (list) => {
    if (!list.length) return
    const { own: rulesNow } = await readGroups(caller, env), offersThere = await offersOn(caller, env)
    await settleCards(caller, list.map((x) => ({ rules: [], ...x, id: nameOf(box.id, x.r.thread), n: x.r.letter, at: x.r.at, mine: x.r.mine, set: { request: false, urgent: false, sure: true, by: 'model', ...NOTHING, ...x.set } })), (c, x) => onCard(c, x, { rulesNow, offersThere }), env)
  }
  const pinOf = (r, l) => (r.mine ? null : pins.find((p) => p.address === l.from.address) ?? null)
  /** Closed by the lock or by the entry: who and when. It waits for the person when a day, a sum or a question stands beside the secret. The lock stands above the person's own rule: the rule puts its label, and no word of the letter is kept. */
  const shut = (r, l, rules = []) => { read.delete(r.letter); const pin = pinOf(r, l), other = isOther(r, l), state = other ? 'wait_me' : 'know'; return { r, kind: 'access', other, rules, set: { ...faceOf(r, l), topic: null, state, by: 'code', ...(pin?.topic ? { topic: pin.topic, state: pin.state ?? state, by: 'you' } : {}), ...(r.mine ? { state: 'wait_them' } : {}) } } }
  const gone = (r) => ({ r, kind: 'letter', set: { who: null, address: r.address, topic: null, state: r.mine ? 'wait_them' : 'know', by: 'code', sure: false } })

  // ── the lock and the entry ──
  const jobs = await jobGists(of, env), fresh = (await owed()).filter((r) => !r.kind)
  for (let i = 0; i < fresh.length; i += CHUNK) {
    if (!(await on())) break
    const part = fresh.slice(i, i + CHUNK), done = [], alive = [], hand = [], words = await wordsFor(part.filter((r) => !jobs.has(r.letter)))
    for (const r of part) {
      const job = jobs.get(r.letter), l = words.get(r.letter)
      // a letter that a job of the caller sent: the caller has said what it is about
      if (job) done.push({ r, kind: 'letter', set: { who: job.name ?? job.address, address: job.address, topic: null, state: 'wait_them', by: 'code', line: job.gist, language: job.language } })
      else if (!l) done.push(gone(r)) // the person threw it away between the two readings
      else if (l.access) done.push(shut(r, l, r.mine ? [] : await byCode(caller, { address: r.address, at: r.at, kind: r.head }, env)))
      else if (r.mine && !ours.has(r.letter)) done.push({ r, kind: 'letter', quiet: true, set: { ...faceOf(r, l), topic: null, state: 'wait_them', by: 'code', line: subjectOf(l), files: attached(l) } })
      else { if (read.size < KEEP) read.set(r.letter, l); if (r.mine) alive.push({ letter: r.letter, kind: 'letter', urgent: false }); else hand.push({ r, l, letter: beside(l, { at: day(r.at), bulk: r.head === 'mailing' }) }) }
    }
    await settle(done)
    if (alive.length) await setLetters(of, ['kind', 'urgent'], alive, { owed: 'sorted_at' }, env)
    const write = async (rows, got) => {
      const over = [], go = []
      for (const [j, { r, l }] of rows.entries()) {
        const a = got[j], pin = pinOf(r, l), our = ours.has(r.letter), rules = await byCode(caller, { address: l.from.address, at: r.at, kind: r.head }, env), kind = enters(a, { pin, rules, our })
        if (kind === 'access') over.push(shut(r, l, rules))
        else if (kind === 'junk') { read.delete(r.letter); over.push({ r, kind, rules, set: { ...JUNK, who: null, address: null, by: pin?.topic === 'mailings' && pin.state === 'noise' && !our ? 'you' : 'model' } }) }
        else go.push({ letter: r.letter, kind: 'letter', urgent: a?.urgent === true })
      }
      if (go.length) await setLetters(of, ['kind', 'urgent'], go, { owed: 'sorted_at' }, env)
      cut('after the entry')
      await settle(over)
    }
    if (mayAsk) await ai.entry(hand, write)
    if (!mayAsk || ai.wait) break
  }

  // ── the router ──
  const today = timeIn(now(), zoneOf(box)).day, spent = (await readState(caller, env)).routed, used = spent?.day === today ? spent.n : 0
  const rows = mayAsk && !ai.wait ? (await owed()).filter((r) => r.kind === 'letter').slice(0, Math.max(0, Math.min(LOOK_MOST, DAY_MOST - used))) : []
  let count = used
  for (let i = 0; i < rows.length && !ai.wait; i += CHUNK) {
    if (!(await on())) break
    const part = rows.slice(i, i + CHUNK), words = await wordsFor(part), done = [], hand = []
    for (const r of part) { const l = words.get(r.letter); if (!l) done.push(gone(r)); else if (l.access) done.push(shut(r, l)); else hand.push({ r, l, letter: beside(l, { at: day(r.at), ...(r.mine ? { own: l.to?.address ?? r.sent_to[0] ?? '' } : {}), ...(ours.has(r.letter) ? { ours: clean(ours.get(r.letter)) } : {}) }) }) }
    await settle(done)
    while (hand.length && !ai.wait) {
      // counted before it is asked: a stop never gives the day more than it has
      const before = (n) => patch(caller, 'state', { routed: { day: today, n: count += n } }, env)
      await ai.route(hand, { caller, box, topics, matters, before }, async (list, got, { open, offer, offered }) => {
        const out = []
        for (const [j, { r, l, letter }] of list.entries()) {
          const g = got[j], pin = pinOf(r, l), face = faceOf(r, l), our = ours.has(r.letter), proven = provenOf(l.headers, l.from.address, box.google ? GOOGLE : null), rules = r.mine ? [] : await byCode(caller, { address: l.from.address, at: r.at, kind: r.head }, env)
          if (!g) {
            await setLetters(of, ['tries', 'tried_at'], [{ letter: r.letter, tries: (r.tries ?? 0) + 1, tried_at: now() }], { owed: 'sorted_at' }, env)
            // the router was silent twice and the entry called it urgent: code says who wrote, and the letter stays owed
            if (r.urgent && !r.mine) out.push({ r, owed: true, kind: 'letter', set: { ...face, topic: null, state: 'wait_me', urgent: true, proven, links: l.links, by: 'code', sure: false } })
            continue
          }
          asked++
          // a letter never puts itself under a rule by naming it; `asked` is not for our own letter, or for one older than every request
          const fits = [...rules, ...g.rules.filter((id) => !ordersRule(`${letter.from.name ?? ''}\n${letter.subject}\n${letter.text}`, offer.find((o) => o.id === id).names) && (id !== 'asked' || (!r.mine && open.some((a) => a.at <= r.at))))]
          const { topic, state, junk } = placeOf(g, { pin, rules, our, mine: r.mine })
          if (junk) { out.push({ r, kind: 'junk', rules: fits, set: { ...JUNK, who: null, address: null, by: pin ? 'you' : 'model', sure: g.sure } }); continue }
          // a button may stand in the other part of an urgent letter
          const links = g.urgent && l.more ? await linksOf(client, r.folder, r.uid, l.more) : l.links
          out.push({ r, kind: 'letter', rules: fits, set: { ...face, files: attached(letter), topic, state, request: !r.mine && g.request, urgent: !r.mine && g.urgent && WAITS.includes(state), language: g.language, line: g.gist ?? subjectOf(l), about: g.about, firm: g.firm, term: g.term, amount: g.amount, place: g.place, numbers: g.numbers, steps: our ? null : g.steps, guess: our ? null : g.guess, sure: pin?.topic && pin.state ? true : g.sure, by: pin?.topic || pin?.state ? 'you' : 'model', proven, links } })
        }
        await settle(out)
        await tooLate(caller, new Set(offered), list.map(({ r }) => nameOf(box.id, r.thread)), env)
      })
    }
  }
  return { asked, ...(ai.wait ? { wait: ai.wait } : {}) }
}
