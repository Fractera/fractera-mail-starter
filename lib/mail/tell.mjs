// A LETTER IS TOLD TO WHOEVER KEEPS THE MATTERS (step 10.5): the caller's door `POST /api/mail-letters`, by the contract `examples.json`. Twice in a look: `whose` — before a word of a letter is fetched: number, hour and addresses, and
// the caller says which of them are of its matters; `here` — after the sorting: the record of each letter, never its words. We know nothing of matters and keep nothing of them: `ours` lives as long as the look.
// 🔒 `told_at` is written after the answer and never before: a stop between the two tells the letter once more, and for the caller a letter told twice is one. No answer, 5xx, 408, 429 — nothing is thought and all stays owed.
// Not told at all: junk and the person's own letters that `whose` did not name. A closed sender has no row here, so there is nothing to tell.
import { neighbourFetch } from '../neighbour.mjs'
import { boxOf, gmailOf, nameOf, numberIn } from './names.mjs'
import { letters, nameJobs, now, putTold, readBox, seeJobs, setLetters } from './store.mjs'
import { recordWords } from './words.mjs'

export const MANY = 50, WAIT = 10_000
/** A refused letter is put aside and told again once a day. */
const AGAIN = 86_400

/** @typedef {{ said: any } | { none: true } | { silent: true, there?: true }} Heard `none` — an older caller has no such door, `silent` — nobody answered: later; `there` — the door itself said «not now», so it is there. 🔒 `none` closes the letters for ever, so it is the word
 *  of the caller's own server alone: a core that does not name the caller, a caller that is off or asleep, a line that breaks are silence (`neighbourFetch` throws), and everything stays owed */
/** @returns {Promise<Heard>} */
export async function callHand(caller, body, env) {
  if (caller === 'node') return { none: true } // the node itself keeps no matters
  try {
    const r = await neighbourFetch(caller, '/api/mail-letters', { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(WAIT) }, { env })
    if (r.status === 404) return { none: true } // a page and no JSON: it is not read
    const said = await r.json().catch(() => null)
    if (r.ok && said?.ok === true) return { said }
    if (r.status < 500 && ![408, 429].includes(r.status)) console.warn(`[mail] ${caller} did not take «${body.do}»: HTTP ${r.status}`)
    if (said) return { silent: true, there: true }
  } catch { /* nobody answered */ }
  return { silent: true }
}

const SIGNS = { '€': 'EUR', '£': 'GBP', '₽': 'RUB', '₴': 'UAH', '₺': 'TRY', 'zł': 'PLN', 'руб': 'RUB', 'eur': 'EUR', 'евро': 'EUR' }
/** The number and the currency of a sum as it was written. Two numbers, or a sign of several countries («$»), — nothing is made up. @returns {{ sum: number | null, currency: string | null }} */
export function sumOf(amount) {
  const s = String(amount ?? ''), found = s.match(/\d(?:[\d.,'’\s]*\d)?/g) ?? [], sign = Object.keys(SIGNS).find((k) => s.toLowerCase().includes(k)), currency = /(?<![A-Z])(?:EUR|USD|GBP|RUB|UAH|PLN|CHF|TRY|SEK|NOK|DKK|CZK)(?![A-Z])/.exec(s)?.[0] ?? (/US\$/.test(s) ? 'USD' : sign ? SIGNS[sign] : null)
  if (found.length !== 1) return { sum: null, currency }
  const bare = found[0].replace(/['’\s]/g, ''), last = Math.max(bare.lastIndexOf('.'), bare.lastIndexOf(',')), tail = last < 0 ? '' : bare.slice(last + 1), both = bare.includes('.') && bare.includes(',')
  // «1.200» is a thousand and more, «12.50» is not; where both signs stand, the last one parts the cents
  const cents = last >= 0 && (both || (tail.length !== 3 && bare.split(bare[last]).length === 2)), n = Number(cents ? `${bare.slice(0, last).replace(/[.,]/g, '')}.${tail}` : bare.replace(/[.,]/g, ''))
  return { sum: Number.isFinite(n) ? n : null, currency }
}

/** What stands after «+» in the person's own address. */
const tagOf = (box, caller, to) => { for (const a of to) { const [, who, tag, host] = /^([^+@]+)\+([^@]+)@(.+)$/.exec(a) ?? []; if (tag && boxOf(caller, `${who}@${host}`) === boxOf(caller, box.address)) return tag } return null }
const isAccess = (r) => r.kind === 'access'
/** `lookBack` of the store says the same in SQL: mail-find.test.mjs holds the two together. */
export const isJunk = (r) => !isAccess(r) && (r.spam || r.kind === 'junk')
/** What code knows of a letter before its words are fetched. */
const headOfRow = (r, box, caller) => { const tag = r.mine ? null : tagOf(box, caller, r.sent_to); return { id: nameOf(box.id, r.letter), thread: nameOf(box.id, r.thread), mine: r.mine, at: r.at, to: r.sent_to.slice(0, 20), ...(tag ? { tag } : {}), ...(r.job ? { job: r.job } : {}), ...(r.answers ? { answers: r.answers } : {}) } }
const whoseOf = (r, box, caller) => ({ ...headOfRow(r, box, caller), from: { address: r.address, proven: r.mine ? null : r.proven } })
const cut = (s, n) => (s ? String(s).slice(0, n).replace(/[\ud800-\udbff]$/, '') : null)
const ended = (s) => (/[.!?…]$/.test(s) ? s : `${s}.`)
/** The record of a letter in the one shape the contract has: every field stands, an empty one is null. Of a letter with a key or a code — who and when, nothing else. @param {any} r a row of the base */
export function recordOf(r, box, caller, lang) {
  const bare = isAccess(r), who = cut(r.who ?? (r.mine ? r.sent_to[0] : r.address), 80), gist = bare ? null : cut(r.gist, 160), about = bare ? null : cut(r.about, 60), firm = bare ? null : cut(r.firm, 60), amount = bare ? null : cut(r.amount, 40), own = (x) => (bare || r.mine ? null : x)
  const parts = [who && (r.mine ? recordWords(lang).you(who) : [who, firm === who ? null : firm].filter(Boolean).join(', ')), about, gist].filter(Boolean)
  return {
    ...headOfRow(r, box, caller), from: { address: r.address, name: r.mine ? box.name ?? null : r.who && r.who !== r.address ? cut(r.who, 80) : null, proven: r.mine ? null : r.proven },
    kind: bare ? 'access' : 'letter', language: bare ? null : r.language, who, firm, about, gist, text: bare || !parts.length ? null : cut(parts.map(ended).join(' '), 380), topic: own(r.topic), state: own(r.state), request: own(r.request === true), case: own(r.steps), term: bare ? null : r.term, amount,
    ...(amount ? (r.sum === null ? sumOf(amount) : { sum: r.sum, currency: r.currency }) : { sum: null, currency: null }), place: bare ? null : cut(r.place, 120), numbers: bare ? [] : r.numbers.slice(0, 3), files: bare ? [] : r.files, urgent: !bare && !r.mine && r.urgent === true, spam: r.spam, sure: own(r.sure), gmail: gmailOf(box, nameOf(box.id, r.letter)),
  }
}

/** What is owed now, in the order of time. One that was refused waits for its day; a mailing that names nobody was judged already. */
const owedNow = async (of, env) => (await letters(of, { owed: 'told_at' }, env)).filter((r) => (r.refused_at ?? 0) <= now() - AGAIN)
const nobody = (r) => !r.mine && !r.address

/**
 * Before the words are fetched. Nothing owed — nobody is called. @param {{ env?: NodeJS.ProcessEnv, hand?: typeof callHand, still?: () => Promise<void>, cut?: (where: string) => void }} o
 * @returns {Promise<{ ours: Map<string, string>, matters: { ref: string, line: string }[], silent?: true, none?: true }>} `ours` — the numbers the caller named, each with what a letter of theirs asked for, or empty; `matters` — the live ones, for the guess of the router
 */
export async function askWhose(caller, { env = process.env, hand = callHand, still = async () => {}, cut = () => {} } = {}) {
  const box = await readBox(caller, env), of = { caller, box: box.id }, ours = new Map()
  await nameJobs(of, env)
  await seeJobs(of, env)
  const owed = await owedNow(of, env), asked = owed.filter((r) => !nobody(r))
  let none = false, matters = []
  for (let i = 0; i < asked.length && !none; i += MANY) {
    await still()
    const part = asked.slice(i, i + MANY), heard = await hand(caller, { do: 'whose', lang: box.lang, letters: part.map((r) => whoseOf(r, box, caller)) }, env)
    if ('silent' in heard) return { ours, matters: [], silent: true }
    if ('none' in heard) { none = true; ours.clear(); matters = []; continue }
    const there = new Set(part.map((r) => r.letter))
    for (const x of Array.isArray(heard.said.ours) ? heard.said.ours : []) { const n = numberIn(box.id, x?.id); if (there.has(n)) ours.set(n, typeof x.asked === 'string' ? x.asked : '') }
    if (Array.isArray(heard.said.matters)) matters = heard.said.matters.filter((m) => typeof m?.ref === 'string' && m.ref && typeof m.line === 'string' && m.line)
  }
  cut('after whose')
  return { ours, matters, ...(none ? { none } : {}) }
}

/** After the sorting. @param {{ env?: NodeJS.ProcessEnv, hand?: typeof callHand, still?: () => Promise<void>, cut?: (where: string) => void, ours: Map<string, string>, none?: true }} o @returns {Promise<{ told: number, silent?: true }>} */
export async function tellHere(caller, { env = process.env, hand = callHand, still = async () => {}, cut = () => {}, ours, none }) {
  const box = await readBox(caller, env), of = { caller, box: box.id }, over = [], ready = [], waits = new Set()
  for (const r of await owedNow(of, env)) {
    if (!ours.has(r.letter) && (r.mine || (r.sorted_at && isJunk(r)))) over.push(r.letter)
    // it has no record yet: it waits, and what came after it in the talk waits with it
    else if (!r.sorted_at || waits.has(r.thread)) waits.add(r.thread)
    else ready.push(r)
  }
  if (none) over.push(...ready.splice(0).map((r) => r.letter)) // there is nobody to tell
  if (over.length) await putTold(of, over, now(), env)
  let told = 0
  for (let rest = ready; rest.length;) {
    await still()
    const part = rest.slice(0, MANY), heard = await hand(caller, { do: 'here', lang: box.lang, letters: part.map((r) => ({ ...recordOf(r, box, caller, box.lang), guess: ours.has(r.letter) || isAccess(r) ? null : r.guess })) }, env)
    cut('after here')
    if ('none' in heard) { await putTold(of, rest.map((r) => r.letter), now(), env); break }
    if ('silent' in heard) return { told, silent: true }
    const names = (list) => new Set((Array.isArray(list) ? list : []).map((x) => numberIn(box.id, x?.id ?? x))), taken = names(heard.said.taken), refused = names(heard.said.refused)
    const done = part.filter((r) => taken.has(r.letter)), aside = part.filter((r) => !taken.has(r.letter) && refused.has(r.letter)), left = new Set(part.filter((r) => !taken.has(r.letter) && !refused.has(r.letter)).map((r) => r.thread))
    if (done.length) await putTold(of, done.map((r) => r.letter), now(), env)
    if (aside.length) await setLetters(of, ['refused_at'], aside.map((r) => ({ letter: r.letter, refused_at: now() })), { owed: 'told_at' }, env)
    for (const r of aside) console.warn(`[mail] ${caller} refused the letter ${r.letter}: told again in a day`)
    told += done.length
    rest = rest.slice(part.length).filter((r) => !left.has(r.thread))
  }
  return { told }
}
