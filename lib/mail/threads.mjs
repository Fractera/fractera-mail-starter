// CORRESPONDENCES (steps 2.3, 10.3). Letters of one talk are one card: Gmail gives the number of the talk (X-GM-THRID, 64 bits, kept as text), elsewhere the talk is what `References` names. A card is put together out of the rows
// of its talk and of its letters; a change of it is written as the columns that changed, never whole. 🔒 The order of the statements is the order of safety: the letters of a portion, their talks, the mark of the folder after both;
// of an answer everything else first and `sorted_at` last — a stop between two of them repeats, and a repeat changes nothing.
import { addressesOf, GOOGLE, headersOf, isAutoReply, kindOf, provenOf, senderOf, WAITS } from './letter.mjs'
import { closedBy } from './closed.mjs'
import { boxIn, hash, isGmail, letterNumber, nameOf, numberIn } from './names.mjs'
import { cardRows, dropEmptyTalks, dropLetters, eraseSenders, inTurn, jobsOf, leftTalks, letters, marks, now, putHeads, putMark, putTalks, readBox, rowsByKind, setLetters, setShut, setTalks, talksWith } from './store.mjs'

export const HEADERS = ['from', 'to', 'cc', 'date', 'message-id', 'in-reply-to', 'references', 'auto-submitted', 'x-autoreply', 'x-autorespond', 'precedence', 'list-id', 'list-post', 'list-unsubscribe', 'authentication-results']
const KEEP = 90 * 86_400

/** @typedef {{ f: string, u: number, m: string, n: string, at: number, me?: true, spam?: true, k: 'letter' | 'notice' | 'mailing' | 'auto', re?: true, l?: string, got?: number, seen?: number, said?: string[], j?: true }} Mail — `m`: a hash of its own Message-ID, `n`: its number (names.mjs); `said`: the rules whose word has counted it (step 6.5); `got`: when we read the head of a letter of theirs, `seen`: when it was read, in the group or in the mail program (step 6.4); `l`: the labels of ours that stand on it; `j`: it is junk; `re`: it answers an earlier letter */
/** @typedef {{ id: string, mails: Mail[], refs?: string[], at: number, topic: string | null, state: string | null, request: boolean, urgent?: boolean, proven?: boolean | null, links?: boolean, line: string | null, term: string | null, amount: string | null, sure: boolean, by: string | null, who: string | null, address: string | null, files: string[], todo?: true, code?: true, shown?: string, fixed?: { topic?: string, state?: string, at?: number }, told?: { m: string, tries?: number, end?: true, skip?: true, big?: { from: number, last: string, tries?: number } }, touched: number, marks?: number[], sent?: { m: string, at: number }[], rules?: string[], first?: 'me' | 'other' }} Card — `todo`: its last letter is not sorted, `shown`: the number of the letter whose words it shows, `rules`: the rules it fits, `first`: who began a talk that is older than the box (step 6.2); `sent`: replies that went out by us, until the letter itself is read and stands among `mails`; `urgent`: absent on a card sorted before step 4, and then it is not; `proven`, `links`: only beside `urgent`; `marks`: the seconds when the person's own mark ended its waiting */

const NONE = () => ({ closed: {}, closedAll: 0, closedAt: {}, closedOf: {}, cards: {} })
const FRESH = (id) => ({ id, mails: [], at: 0, topic: null, state: null, request: false, line: null, term: null, amount: null, sure: false, by: null, who: null, address: null, files: [], touched: now() })
const add = (into, more) => { for (const [k, n] of Object.entries(more ?? {})) into[k] = (into[k] ?? 0) + n }
/** One card of its rows. A talk whose row a stop left out stands by its letters alone. */
function cardOf(id, talk, rows, sent) {
  const mails = rows.map((r) => ({ f: r.folder, u: r.uid, m: r.mid, n: r.letter, at: r.at, ...(r.mine ? { me: true } : { got: r.got_at }), ...(r.spam ? { spam: true } : {}), k: r.head, ...(r.re ? { re: true } : {}), ...(r.label ? { l: r.label } : {}), ...(r.seen_at ? { seen: r.seen_at } : {}), ...(r.said.length ? { said: r.said } : {}), ...(r.kind === 'junk' ? { j: true } : {}) }))
  const card = { ...FRESH(id), mails, at: Math.max(...mails.map((x) => x.at)) }, last = rows.find((r) => r.letter === lastOf(card).n)
  if (talk) {
    const x = talk.last ? rows.find((r) => r.letter === talk.last) : null
    Object.assign(card, { at: talk.at, topic: talk.topic, state: talk.state, request: talk.request === true, urgent: talk.urgent === true, sure: talk.sure === true, by: talk.by, who: talk.who, address: talk.address, touched: talk.touched })
    for (const [k, v] of [['refs', talk.refs], ['fixed', talk.fixed], ['rules', talk.rules], ['first', talk.first], ['marks', talk.marks], ['told', talk.word]]) if (v !== null) card[k] = v
    if (x) Object.assign(card, { shown: x.letter, line: x.gist, term: x.term, amount: x.amount, files: x.files.map((f) => f.name) }, x.kind === 'access' ? { code: true, ...(x.state === 'wait_me' ? { other: true } : {}), line: null, term: null, amount: null, files: [] } : {}, card.urgent ? { proven: x.proven, links: x.links === true } : {})
  }
  if (!last.sorted_at) card.todo = true
  if (sent.length) card.sent = sent.map((s) => ({ m: s.mid, at: s.at }))
  return card
}
/** @param {{ ids?: string[] }} [o] `ids` — these alone, by their names @returns {Promise<{ closed: Record<string, number>, closedAll: number, closedAt: Record<string, number>, closedOf: Record<string, Record<string, number>>, cards: Record<string, Card> }>} */
export async function readThreads(caller, env, { ids } = {}) {
  const box = await readBox(caller, env), t = NONE()
  if (!box) return t
  const of = { caller, box: box.id }, [{ talks, mails, sent }, counts] = await Promise.all([cardRows(of, ids?.map((id) => numberIn(box.id, id)).filter(Boolean), env), marks(of, env)])
  for (const { shut } of counts) { add(t.closed, shut.closed); t.closedAll += shut.closedAll ?? 0; add(t.closedAt, shut.closedAt); for (const [id, mine] of Object.entries(shut.closedOf ?? {})) add(t.closedOf[id] ??= {}, mine) }
  const row = new Map(talks.map((x) => [x.thread, x])), by = Map.groupBy(mails, (x) => x.thread), out = Map.groupBy(sent, (x) => x.thread)
  for (const k of new Set([...row.keys(), ...by.keys()])) if (by.has(k)) { const id = nameOf(box.id, k); t.cards[id] = cardOf(id, row.get(k), by.get(k), out.get(k) ?? []) }
  return t
}

const TALK = { topic: 'topic', state: 'state', by: 'by', sure: 'sure', request: 'request', urgent: 'urgent', who: 'who', address: 'address', fixed: 'fixed', first: 'first', marks: 'marks', word: 'told', touched: 'touched', last: 'shown', at: 'at' }, MAIL = { label: 'l', seen_at: 'seen', said: 'said' }
const cols = (names, x) => Object.fromEntries(Object.entries(names).map(([col, k]) => [col, JSON.stringify(x[k] ?? null)]))
const imageOf = (t) => new Map(Object.values(t.cards).map((c) => [c.id, { talk: cols(TALK, c), rules: c.rules ? [...c.rules] : null, mails: new Map(c.mails.map((x) => [x.n, cols(MAIL, x)])) }]))
/** Only what changed, a statement for each set of columns: letters, then talks. */
async function save(of, was, t, env) {
  const letters = new Map(), talks = new Map(), put = (into, key, diff) => { const k = Object.keys(diff); if (k.length) into.set(k.join(), [...(into.get(k.join()) ?? []), { ...key, ...diff }]) }
  const diffOf = (a, b) => Object.fromEntries(Object.entries(b).filter(([k, x]) => x !== a[k]).map(([k, x]) => [k, JSON.parse(x)]))
  for (const c of Object.values(t.cards)) {
    const old = was.get(c.id)
    if (!old) continue
    for (const x of c.mails) if (old.mails.has(x.n)) put(letters, { letter: x.n }, diffOf(old.mails.get(x.n), cols(MAIL, x)))
    const rules = c.rules && { add: c.rules.filter((r) => !old.rules?.includes(r)), drop: (old.rules ?? []).filter((r) => !c.rules.includes(r)) }
    put(talks, { thread: numberIn(of.box, c.id) }, { ...diffOf(old.talk, cols(TALK, c)), ...(rules && (!old.rules || rules.add.length || rules.drop.length) ? { rules } : {}) })
  }
  for (const [k, rows] of letters) await setLetters(of, k.split(','), rows, {}, env)
  for (const [k, rows] of talks) await setTalks(of, k.split(','), rows, env)
}
/** The one way to change the cards. `change` is given them as they stand NOW and writes nothing itself; `ids` — no others are needed; `then` — what is written after them. */
export const changeThreads = (caller, change, env, { ids, then } = {}) => inTurn(caller, 'cards', env, async () => {
  const box = await readBox(caller, env)
  if (!box) return change(NONE())
  const of = { caller, box: box.id }, t = await readThreads(caller, env, { ids }), was = imageOf(t), out = change(t)
  await save(of, was, t, env)
  await then?.(of, t, out)
  return out
})
/**
 * The answers go into the cards as they stand now, and each into the record of its own letter: four letters of one talk have four records. 🔒 `sorted_at` is the last statement: the power goes off before it, and the letters are simply asked about again.
 * @param {{ id: string, n: string, mine?: boolean, kind: 'letter' | 'junk' | 'access', other?: boolean, owed?: true, set: any }[]} list in a talk by the order of time; `other` — a day or a question stands beside the secret: the row says so by its state, no door gives it but as the card; `owed` — the card alone, the letter has no record yet @param {(card: Card, x: any) => void} put changes the card by the answer
 */
export const settleCards = (caller, list, put, env) => list.length ? changeThreads(caller, (t) => {
  const records = [], silent = []
  for (const x of list) {
    const c = t.cards[x.id], { set } = x, bare = x.kind !== 'letter'
    if (!c) continue
    put(c, x)
    if (x.owed) continue
    // what is asked of the person is said of a letter that came, never of their own
    const own = (v) => (x.mine ? null : v)
    records.push({ letter: x.n, kind: x.kind, topic: own(set.topic), state: own(x.kind === 'access' ? (x.other ? 'wait_me' : 'know') : set.state), request: own(set.request), urgent: set.urgent === true, steps: own(set.steps), sure: own(set.sure), language: bare ? null : set.language, gist: bare ? null : set.line, about: bare ? null : set.about, firm: bare ? null : set.firm, term: bare ? null : set.term, amount: bare ? null : set.amount, place: bare ? null : set.place,
      numbers: bare ? [] : set.numbers, files: bare ? [] : set.files, guess: bare ? null : set.guess, who: set.who, links: set.urgent ? set.links ?? null : null, sorted_at: now() })
    if (x.kind === 'junk' && !x.mine) silent.push(x.n)
  }
  return { records, silent }
}, env, { ids: [...new Set(list.map((x) => x.id))], then: async (of, _t, { records, silent }) => {
  if (silent.length) await eraseSenders(of, silent, env)
  if (records.length) await setLetters(of, Object.keys(records[0]).filter((k) => k !== 'letter'), records, {}, env)
} }) : null

const has = (labels, name) => [...(labels ?? [])].some((l) => l.toLowerCase() === name)
/** The head of a letter as code needs it. The subject was not asked for: nobody knows yet whether this sender is closed. */
export function headOf(msg, folder, box) {
  const h = headersOf(msg.headers), from = senderOf(h.from), at = Math.floor(new Date(msg.internalDate ?? h.date ?? Date.now()).getTime() / 1000)
  const me = folder.sent || has(msg.labels, '\\sent') || from === box.address, m = hash(h['message-id'] || `${from} ${h.date} ${msg.size ?? ''}`)
  const refs = [...new Set((`${h.references ?? ''} ${h['in-reply-to'] ?? ''}`.match(/<[^<>\s]+>/g) ?? []).slice(-20).map(hash))]
  return {
    draft: has(msg.labels, '\\draft') || has(msg.labels, '\\drafts') || Boolean(msg.flags?.has('\\Draft')), from, to: addressesOf(`${h.to ?? ''},${h.cc ?? ''}`), folders: [folder.path, ...[...(msg.labels ?? [])].filter((l) => !l.startsWith('\\'))],
    talk: box.google && msg.threadId ? nameOf(box.id, msg.threadId) : null, box: box.id, refs, proven: me ? null : provenOf(h, from, box.google ? GOOGLE : null), mail: { f: folder.path, u: msg.uid, m, n: letterNumber({ google: box.google, emailId: msg.emailId, id: h['message-id'], from, date: h.date, size: msg.size }), at, ...(me ? { me: true } : {}), ...(folder.spam ? { spam: true } : {}), k: isAutoReply(h) ? 'auto' : kindOf(h, from), ...(refs.length ? { re: true } : {}) },
  }
}

/** Of a closed letter that came only the quarter of its hour is counted (step 3.1): every clock of the world begins its day at a quarter. `id` — the person's own entry that closes it: three days, for the digest. No sender, no letter. */
export const QUARTER = 900
export const countClosed = (t, mail, id) => {
  if (mail.me) return
  const q = Math.floor(mail.at / QUARTER); (t.closedAt ??= {})[q] = (t.closedAt[q] ?? 0) + 1
  if (id) { const mine = ((t.closedOf ??= {})[id] ??= {}); mine[q] = (mine[q] ?? 0) + 1 }
}
/** Which of the closed ones wrote is known for so long (step 4.4): for «there is a letter from the bank» of one digest, no longer. */
const KEEP_CLOSED = 3 * 86_400

/** Puts one portion into the cards. → the letters that are not closed, each with its talk. @param {any} t @param {ReturnType<typeof headOf>[]} heads */
export function merge(t, heads, closed) {
  const byRef = new Map(), came = []
  for (const c of Object.values(t.cards)) if (!isGmail(c.id)) for (const r of [...c.mails.map((x) => x.m), ...(c.refs ?? [])]) byRef.set(r, c.id)
  for (const h of heads) {
    if (h.draft) continue
    const shut = closedBy(closed, { addresses: [h.from, ...(h.mail.me ? h.to : [])].filter(Boolean), folders: h.folders })
    if (shut) { t.closed[shut.id] = (t.closed[shut.id] ?? 0) + 1; t.closedAll++; countClosed(t, h.mail, shut.id); continue }
    const id = h.talk ?? [h.mail.m, ...h.refs].map((r) => byRef.get(r)).find(Boolean) ?? nameOf(h.box, `r${h.mail.m}`)
    const card = (t.cards[id] ??= FRESH(id))
    came.push({ id, h })
    if (!h.talk) { card.refs = [...new Set([...(card.refs ?? []), ...h.refs])].slice(-40); for (const r of [h.mail.m, ...h.refs]) byRef.set(r, id) }
    const same = card.mails.findIndex((x) => x.n === h.mail.n)
    // the same letter in another place: moved out of the spam, or a copy in the inbox of what was sent to oneself
    if (same >= 0) { const { me, got, seen, said } = card.mails[same]; card.mails[same] = { ...h.mail, ...(said ? { said } : {}), ...(me ? { me } : {}), ...(got ? { got } : {}), ...(seen ? { seen } : {}) }; continue }
    card.mails.push(h.mail.me ? h.mail : { ...h.mail, got: now() })
    card.at = Math.max(card.at, h.mail.at)
    card.touched = now()
    card.todo = true
  }
  return came
}

/** The letter that speaks for the talk now: the newest, and a robot's «we have received it» only when there is nothing else. @param {Card} card */
export const lastOf = (card) => { const by = (list) => list.reduce((a, b) => (!a || b.at > a.at || (b.at === a.at && b.u > a.u) ? b : a), null); return by(card.mails.filter((x) => x.k !== 'auto')) ?? by(card.mails) }

const old = (shut, at) => { const s = structuredClone(shut); for (const q of Object.keys(s.closedAt ?? {})) if (at - q * QUARTER > KEEP) delete s.closedAt[q]; for (const [id, mine] of Object.entries(s.closedOf ?? {})) { for (const q of Object.keys(mine)) if (at - q * QUARTER > KEEP_CLOSED) delete mine[q]; if (!Object.keys(mine).length) delete s.closedOf[id] } return s }
/** The hours of the closed letters go after 90 days, whose they were after three; the count itself stays. */
export async function dropOld(caller, env, at = now()) { const box = await readBox(caller, env), of = { caller, box: box.id }; for (const { folder, shut } of await marks(of, env)) { const next = old(shut, at); if (JSON.stringify(next) !== JSON.stringify(shut)) await setShut(of, folder, shut, next, env) } }

const shutOf = ({ closed, closedAll, closedAt, closedOf }) => ({ closed, closedAll, closedAt, closedOf })
/** One portion of a folder: its letters, their talks, and only then the mark, which carries the count of the closed ones. `was` — the counts of this folder as its mark has them. → the counts as they are now */
export const putPortion = (caller, box, { folder, v, last, was }, heads, closed, env) => inTurn(caller, 'cards', env, async () => {
  const of = { caller, box: box.id }, refs = [...new Set(heads.filter((h) => !h.talk).flatMap((h) => [h.mail.m, ...h.refs]))]
  const ids = [...new Set(heads.map((h) => h.talk).filter(Boolean)), ...(refs.length ? (await talksWith(of, refs, env)).map((k) => nameOf(box.id, k)) : [])]
  const t = { ...NONE(), ...structuredClone(was), cards: ids.length ? (await readThreads(caller, env, { ids })).cards : {} }
  const came = merge(t, heads, closed), at = now(), jobs = await jobsOf(of, [...new Set(came.flatMap(({ h }) => (h.mail.me ? [] : h.refs)))], env)
  /** The nearest letter of ours it names: `In-Reply-To` is the last of them. */
  const answers = (h) => (h.mail.me ? null : h.refs.map((r) => jobs.get(r)).filter(Boolean).at(-1) ?? null)
  await putHeads(of, came.map(({ id, h }) => ({ letter: h.mail.n, thread: numberIn(box.id, id), mid: h.mail.m, folder: h.mail.f, uid: h.mail.u, head: h.mail.k, mine: h.mail.me === true, spam: h.mail.spam === true, re: h.mail.re === true, at: h.mail.at, got_at: at, address: h.from, sent_to: h.to, proven: h.proven, answers: answers(h) })), env)
  // the hour of a talk is counted from its letters: a stop after them would have left it as it was
  await putTalks(of, [...new Set(came.map((x) => x.id))].map((id) => ({ thread: numberIn(box.id, id), at: Math.max(...t.cards[id].mails.map((x) => x.at)), refs: t.cards[id].refs ?? null, touched: at })), env)
  await putMark(of, { folder, v, last, shut: shutOf(t) }, env)
  return shutOf(t)
})
/** A sender is closed: every talk of theirs goes, and every letter of theirs that has no order yet; the count stays. The count is a row of its own, named by the letters it counts, and stands before they go: a stop between the two counts nothing twice. */
export const forgetClosed = (caller, entries, faces, env) => inTurn(caller, 'cards', env, async () => {
  const box = await readBox(caller, env)
  if (!box) return
  const of = { caller, box: box.id }, cards = Object.values((await readThreads(caller, env)).cards)
  // a letter nobody sorted yet has given its card no sender: its own row knows who wrote, and to whom we did (found in step 10.5: such a letter would have gone to the model)
  const bare = await letters(of, { owed: 'sorted_at' }, env), ofWhom = (r) => [r.address, ...(r.mine ? r.sent_to : [])].filter(Boolean)
  let gone = 0
  for (const c of entries) {
    const mine = cards.filter((x) => !x.gone && closedBy([c], { addresses: [x.address ?? faces.get(x.id)?.address].filter(Boolean), folders: [] })), alone = new Set(bare.filter((r) => closedBy([c], { addresses: ofWhom(r), folders: [] })).map((r) => r.letter)), mails = [...mine.flatMap((x) => { x.gone = true; return x.mails }), ...cards.filter((x) => !x.gone).flatMap((x) => { const out = x.mails.filter((m) => alone.has(m.n)); x.mails = x.mails.filter((m) => !alone.has(m.n)); return out })]
    if (!mails.length) continue
    const t = { ...NONE(), closed: { [c.id]: mails.length }, closedAll: mails.length }, list = mails.map((x) => x.n).sort()
    for (const m of mails) countClosed(t, m, c.id)
    await putMark(of, { folder: `#${c.id}.${hash(list.join())}`, v: '1', last: 1, shut: shutOf(t) }, env)
    await dropLetters(of, list, env)
    gone += mails.length
  }
  if (gone) await dropEmptyTalks(of, env)
})
/** The same at the beginning of a look: what a stop has left of it. */
export async function finishClosing(caller, closed, faces, env) { const box = await readBox(caller, env); if (closed.some((c) => c.on)) await forgetClosed(caller, closed.filter((c) => c.on), faces, env); await dropEmptyTalks({ caller, box: box.id }, env) }

/** A talk speaks by what is left in it. The letter it showed is still there — nothing changes but the count; and throwing a letter out never makes a talk wait that did not. @param {Card} c @param {any[]} stay rows, in the order of time */
function speakAgain(c, stay) {
  const waited = important(c), quiet = { state: 'know', request: false, urgent: false }
  if (!stay.length) return void Object.assign(c, quiet)
  c.mails = c.mails.filter((x) => stay.some((r) => r.letter === x.n))
  Object.assign(c, { at: stay.at(-1).at, touched: now() })
  if (!c.shown || stay.some((r) => r.letter === c.shown)) return
  const own = c.fixed ?? {}, sorted = stay.filter((r) => r.sorted_at), r = sorted.findLast((x) => x.kind !== 'junk' && x.head !== 'auto') ?? sorted.at(-1)
  // nothing of it was sorted yet: it is as new
  if (!r) return void Object.assign(c, { ...quiet, state: null, topic: own.topic ?? null, who: null, address: null, sure: false, by: null, shown: '' })
  const mine = r.mine || lastOf(c).me === true, state = own.state && own.at === c.at ? own.state : mine ? 'wait_them' : WAITS.includes(r.state) && (!waited || c.marks?.some((at) => at >= r.at)) ? 'know' : r.state, waits = WAITS.includes(state)
  Object.assign(c, { shown: r.letter, who: r.who, address: r.mine ? r.sent_to[0] ?? null : r.address, topic: own.topic ?? r.topic ?? sorted.findLast((x) => x.topic && x.kind === 'letter')?.topic ?? null, state, request: waits && r.request === true, urgent: waits && r.urgent === true, sure: r.sure !== false, by: c.by === 'you' ? 'you' : r.mine || r.kind === 'access' ? 'code' : 'model' })
}
/**
 * The letters the person threw out go: the talks first, then the rows. The mark stands on the row until it goes, so a stop between the two begins it again. One whose talk goes whole while an urgent word of it stands in the person's chat waits
 * no more, and its row stays till the caller has heard that (`settled` of word.mjs). @param {(card: Card) => void} after the rule «offers» of a card @returns {Promise<boolean>} is there such a one
 */
export const dropLeft = (caller, after, env) => inTurn(caller, 'cards', env, async () => {
  const box = await readBox(caller, env)
  if (!box) return false
  const of = { caller, box: box.id }, talks = Map.groupBy(await leftTalks(of, env), (r) => r.thread), go = []
  if (!talks.size) return false
  const t = await readThreads(caller, env, { ids: [...talks.keys()].map((k) => nameOf(box.id, k)) }), was = imageOf(t)
  let kept = false
  for (const [k, rows] of talks) {
    const c = t.cards[nameOf(box.id, k)], stay = rows.filter((r) => !r.left_at)
    if (c) { speakAgain(c, stay); after(c) }
    if (!stay.length && c?.told?.big) kept = true; else go.push(...rows.filter((r) => r.left_at).map((r) => r.letter))
  }
  await save(of, was, t, env)
  if (go.length) { await dropLetters(of, go, env); await dropEmptyTalks(of, env) }
  return kept
})

export const important = (c) => WAITS.includes(c.state)
/** What the person dealt with, and the second of it: an own letter right after one that came — `answered`, its hour is the letter's; an own mark that ended the waiting — `marked`. @param {Card} card @returns {{ did: 'answered' | 'marked', at: number }[]} */
export function deedsOf(card) {
  const mails = card.mails.filter((x) => x.k !== 'auto').sort((a, b) => a.at - b.at || a.u - b.u)
  const sent = (card.sent ?? []).filter((s) => !card.mails.some((x) => x.m === s.m)).map((s) => ({ did: 'answered', at: s.at }))
  return [...sent, ...mails.filter((x, i) => x.me && i > 0 && !mails[i - 1].me).map((x) => ({ did: 'answered', at: x.at })), ...(card.marks ?? []).map((at) => ({ did: 'marked', at }))].sort((a, b) => a.at - b.at)
}
/** The person's word changes a state: a talk that waited and waits no more gets the second of it. */
export const markOf = (card, state) => (state && important(card) && !important({ state }) ? { marks: [...(card.marks ?? []), now()].slice(-20) } : {})

/** Every letter in one row alone, so that the rows add up; those of closed senders are among the rest. `notices` stays 0 for one release. */
export async function countLetters(caller, env) {
  const n = { letters: 0, mailings: 0, notices: 0, access: 0, important: 0, rest: 0 }, box = await readBox(caller, env)
  if (!box) return n
  const of = { caller, box: box.id }, [rows, counts] = await Promise.all([rowsByKind(of, env), marks(of, env)])
  Object.assign(n, rows); n.rest += counts.reduce((k, x) => k + (x.shut.closedAll ?? 0), 0); n.letters = n.mailings + n.notices + n.access + n.important + n.rest
  return n
}
