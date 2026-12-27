// THE MAILINGS TOGETHER (step 6.7; screens 33, 34): the ready rule «offers». Code weeds a mailing out as before, with no thought; of each letter its sender, subject and second are kept 30 days, at most 1000,
// and one line about it. The line and the one phrase about all come from ONE thought (pack `mail-offers`) for all the new ones, and only when somebody will see them: the group is opened, or the digest is near.
// 🔒 The first lines of a letter are read at that minute and kept nowhere. What the thought says is held against the letters; in doubt the subject stands. The rule deleted — no row, no line, only the count.
import { datesIn } from './ask-check.mjs'
import { openFor } from './box.mjs'
import { closedBy, closedList } from './closed.mjs'
import { offerOf, ordersRule } from './fit.mjs'
import { barsOf, readGroups } from './groups.mjs'
import { languageName } from './inputs.mjs'
import { digits, INPUT_MAX, numbersOf, oneLine, termOf } from './letter.mjs'
import { beside, locked } from './lock.mjs'
import { facesOf, wordsOfMails } from './read.mjs'
import { boxIn, nameOf } from './names.mjs'
import { dropOffers, now, offerRows, patch, readBox, readPhrase, readState, setLetters, zoneOf } from './store.mjs'
import { think } from './think.mjs'
import { changeThreads, lastOf, readThreads } from './threads.mjs'
import { unreadOf } from './unread.mjs'
import { dayAfter, timeIn } from './wall.mjs'

export const PACK_OFFERS = 'mail-offers', KEPT = 30 * 86_400, MOST = 1000, ONE_CALL = 40, SENDERS = 15
const PART = 200, ROOM = 370, AGAIN = 600, WAIT = 100_000
const newest = (a, b) => b.at - a.at || (a.m < b.m ? 1 : -1)

/** @typedef {{ m: string, n: string, id: string, at: number, who?: string, address?: string, subject?: string | null, lost?: true, asked?: true, line?: string, until?: string, deal?: true }} Row — `m`: the letter, `n`: its number, `id`: its card, `lost`: the box had it no more, `asked`: a thought was given to it, or it came beyond the forty */
/** @returns {Promise<{ box: string, rows: Row[], phrase: { text: string, day: string, of: string[] } | null, again?: number }>} `of` — the letters the phrase speaks about, `again` — after a refusal no thought before this second */
async function readKept(caller, env) {
  const box = await readBox(caller, env)
  if (!box) return { box: '', rows: [], phrase: null }
  const [rows, said] = await Promise.all([offerRows({ caller, box: box.id }, env), readPhrase(caller, env)])
  return { box: box.id, rows: rows.map(({ letter, thread, mid, at, offer }) => ({ m: mid, n: letter, id: nameOf(box.id, thread), at, ...offer })), phrase: null, ...said }
}
/** What is kept of these letters, or nothing any more. @param {Row[]} rows @param {Row[]} [gone] */
const keepRows = (caller, box, rows, env, gone = [], o = {}) => setLetters({ caller, box }, ['offer'], [...rows.map(({ m: _m, n, id: _i, at: _a, ...offer }) => ({ letter: n, offer })), ...gone.map((r) => ({ letter: r.n, offer: null }))], o, env)
const today = async (caller, env) => timeIn(now(), zoneOf(await readBox(caller, env))).day
export const offersOn = async (caller, env) => !(await readGroups(caller, env)).offers.gone
/** Puts a card under the rule or takes it away: it is there while it is a mailing nobody needs, whatever stood in the talk before. A card that no rule was held against yet stays so. */
export function markOffer(c, on) {
  const fits = on && c.topic === 'mailings' && c.state === 'noise' && !c.code && !lastOf(c).spam
  if (fits || c.rules) c.rules = [...(c.rules ?? []).filter((id) => id !== 'offers'), ...(fits ? ['offers'] : [])]
}
export async function forgetOffers(caller, env) { const box = await readBox(caller, env); if (!box) return; await dropOffers({ caller, box: box.id }, env); await patch(caller, 'offers', { phrase: undefined, again: undefined }, env) }

const stands = (r, cards) => r.at > now() - KEPT && Boolean(cards[r.id]?.rules?.includes('offers')) && cards[r.id].mails.some((x) => x.m === r.m)
/** The mailings as they stand now. `since` — as in `unreadOf`: a second page goes on from that second. @returns {(Row & { unread: boolean })[]} */
export async function offersOf(caller, env, since) {
  const bar = (await barsOf(caller, env)).get('offers'), { rows } = await readKept(caller, env)
  if (bar === undefined || !rows.length) return []
  const { cards } = await readThreads(caller, env, { ids: [...new Set(rows.map((r) => r.id))] }), open = new Set(Object.values(cards).filter((c) => c.rules?.includes('offers')).flatMap((c) => unreadOf(c, bar, since).map((x) => `${c.id} ${x.m}`)))
  return rows.filter((r) => !r.lost && stands(r, cards)).map((r) => ({ ...r, unread: open.has(`${r.id} ${r.m}`) }))
}
/** What cannot wait on this day: a deal whose last day is it or the next. */
const urgentOn = (rows, day) => rows.filter((r) => r.deal && r.until && (r.until === day || r.until === dayAfter(day))).map((r) => r.m).sort().join(' ')
/** The phrase, while it is still true: nothing new came, none of its letters is gone, and the same things are urgent as on its day. */
export async function phraseOf(caller, env, some) {
  const rows = some ?? await offersOf(caller, env)
  const { phrase } = await readKept(caller, env), unread = rows.filter((r) => r.unread)
  if (!phrase || unread.some((r) => !r.asked)) return null
  const of = rows.filter((r) => phrase.of.includes(r.m))
  return of.length === phrase.of.length && of.some((r) => r.unread) && urgentOn(of, phrase.day) === urgentOn(of, await today(caller, env)) ? phrase.text : null
}
/** For the digest and the list of rules; null — the rule is deleted. */
export async function offersBrief(caller, env) { if (!await offersOn(caller, env)) return null; const rows = await offersOf(caller, env); return { unread: rows.filter((r) => r.unread).length, phrase: await phraseOf(caller, env, rows) } }

/** Who wrote the freshest mailing of a card: the card itself names nobody. @returns {Map<string, { who: string, address: string, line: string | null }>} */
export const facesByCard = async (caller, env) => new Map((await offersOf(caller, env)).sort(newest).reverse().map((r) => [r.id, { who: r.who, address: r.address, line: r.subject }]))
/** The senders of mailings for the draft of a rule, each once by its freshest letter, as cards. */
export async function sendersOf(caller, env) {
  const { cards } = await readThreads(caller, env), met = new Set()
  return (await offersOf(caller, env)).sort(newest).filter((r) => r.address && !cards[r.id].who && !met.has(r.address) && met.add(r.address)).slice(0, SENDERS).map((r) => ({ ...cards[r.id], who: r.who, address: r.address, line: r.subject, at: r.at }))
}
/** A sender is closed: nothing of theirs stays, and the phrase that may name them goes too. */
export async function forgetSender(caller, entry, env) {
  const kept = await readKept(caller, env), rows = kept.rows.filter((r) => !r.address || !closedBy([entry], { addresses: [r.address], folders: [] }))
  // its talks went before this, their rows with them: the phrase that spoke of them goes too
  if (kept.phrase && kept.phrase.of.some((m) => !rows.some((r) => r.m === m))) await patch(caller, 'offers', { phrase: undefined }, env)
  if (rows.length < kept.rows.length) await keepRows(caller, kept.box, [], env, kept.rows.filter((r) => !rows.includes(r)))
}

/** After the sorting: a row for every mailing that has none, and the old rows go. A power cut before it costs nothing: the next look finds the same letters. */
export async function gatherOffers(caller, client, env) {
  // a stop may have left the rows of a rule that is deleted
  if (!await offersOn(caller, env)) return void await forgetOffers(caller, env)
  const box = await readBox(caller, env), { cards } = await readThreads(caller, env), { rows } = await readKept(caller, env), had = new Set(rows.map((r) => r.m))
  const fresh = Object.values(cards).filter((c) => c.rules?.includes('offers')).flatMap((c) => c.mails.filter((x) => !x.me && !x.spam && x.at > now() - KEPT && !had.has(x.m) && x.j).map((x) => ({ m: x.m, n: x.n, id: c.id, at: x.at, f: x.f, u: x.u })))
  // only what will stand among the thousand is asked of the box
  const want = [...rows, ...fresh].sort(newest).slice(0, MOST).filter((x) => x.f), got = []
  for (const f of new Set(want.map((x) => x.f))) { const here = want.filter((x) => x.f === f); for (let i = 0; i < here.length; i += PART) { const part = here.slice(i, i + PART), faces = await facesOf(client, f, part, await closedList(caller, env), box); for (const { m, n, id, at, u } of part) { const x = faces.get(u); got.push({ m, n, id, at, ...(x ? { who: oneLine(x.who, 60), address: x.address, subject: oneLine(x.subject, 160) || null } : { lost: true }) }) } } }
  // the box was asked meanwhile: the rule may be deleted by now, a sender closed
  if (!await offersOn(caller, env)) return
  const kept = await readKept(caller, env), t = await readThreads(caller, env), closed = await closedList(caller, env), next = [...kept.rows, ...got.filter((r) => !r.address || !closedBy(closed, { addresses: [r.address], folders: [] }))].filter((r) => stands(r, t.cards)).sort(newest).slice(0, MOST)
  const fits = new Set(next), gone = kept.rows.filter((r) => !fits.has(r)), came = next.filter((r) => got.includes(r))
  if (came.length || gone.length) await keepRows(caller, kept.box, came, env, gone)
}

/** The input of the pack `mail-offers`. 🔒 As in `inputOf`: a stranger's words never begin a line. What does not fit goes from the end of STANDS. @param {{ who: string, address: string, at: string, subject: string | null, text: string }[]} letters */
export function offersInput(letters, { day, words, rules = [], stood = [] }) {
  const list = letters.map((l, i) => `=== ${i + 1} ===\nFROM ${oneLine(l.who, 40).replace(/[<>]/g, '')} <${oneLine(l.address, 60)}>\nAT ${l.at}\nSUBJECT ${oneLine(l.subject, 120)}\n${String(l.text ?? '').replace(/https?:\/\/\S+|www\.\S+/gi, '[link]').split('\n').map((x) => oneLine(x, 300)).filter(Boolean).map((x) => `| ${x}`).join('\n')}`.slice(0, ROOM).replace(/[\ud800-\udbff]$/, '').trimEnd())
  const own = rules.map((r) => `${r.id}=${oneLine(r.label, 30)}: ${oneLine(r.text, 200)}`), old = stood.map((r) => `${r.day}${r.deal ? ' deal' : ''}: ${oneLine(r.line, 90)}`), lang = languageName(words)
  const whole = (n) => [`DAY ${day}`, `WORDS ${lang}`, ...(own.length ? [`RULES ${own.length}`, ...own] : []), ...(n ? [`STANDS ${n}`, ...old.slice(0, n)] : []), `OFFERS ${letters.length}`, ...list, '=== END ===', `Every "line" and "phrase" in ${lang}.`].join('\n')
  let n = old.length
  while (n && whole(n).length > INPUT_MAX) n--
  return { input: whole(n), stood: n }
}

/** Words of the model as they may be shown: whole, in the language asked for, with no address, and every number and date from `own` or from `days`. */
function saidOf(raw, max, { own, days, words, more = [] }) {
  const s = oneLine(raw, 1000).replace(/[.\s]+$/, ''), has = new Set([...digits(own), ...days.flatMap(numbersOf), ...more]), dates = new Set([...datesIn(own), ...days.map((d) => d.slice(5))])
  return s && s.length <= max && !(words === 'ru' && !/[а-яё]/i.test(s)) && !/https?:|www\.|@/i.test(s) && [...digits(s)].every((x) => has.has(x)) && [...datesIn(s)].every((x) => dates.has(x)) ? s : null
}
/**
 * The decision, held against the letters. A letter it did not name, or named twice, gets null.
 * @param {{ who: string, at: string, subject: string | null, text: string }[]} letters @param {{ day: string, words: string, offered?: { id: string, names: string[] }[], stood?: { line?: string, until?: string, deal?: true }[] }} o
 * @returns {{ rows: ({ line: string | null, until: string | null, deal: boolean, rules: string[] } | null)[], phrase: string | null }}
 */
export function checkedOffers(d, letters, { day, words, offered = [], stood = [] }) {
  const said = Array.isArray(d?.offers) ? d.offers : []
  const rows = letters.map((l, i) => {
    const mine = said.filter((x) => x?.n === i + 1), x = mine[0]
    if (mine.length !== 1) return null
    const own = `${l.who}\n${l.subject ?? ''}\n${l.text}`, until = termOf(x.until, own, l.at)
    return { line: saidOf(x.line, 90, { own, days: until ? [until] : [], words }), until, deal: x.deal === true && !(until && until < day), rules: offered.filter((r) => Array.isArray(x.rules) && x.rules.includes(r.id) && !ordersRule(own, r.names)).map((r) => r.id) }
  })
  const all = [...rows, ...stood].filter(Boolean), deals = all.filter((r) => r.deal).length
  const own = [...letters.map((l) => `${l.who}\n${l.subject ?? ''}`), ...all.map((r) => r.line ?? '')].join('\n')
  return { rows, phrase: d?.deals === deals ? saidOf(d.phrase, 80, { own, days: all.map((r) => r.until).filter(Boolean), words, more: [String(deals)] }) : null }
}

const busy = (globalThis.__mailOffers ??= new Map())
/**
 * One thought about all the new ones. Nothing new, the mail is off, a limit or a refusal a moment ago → null, and nothing begins; two who ask at once share one. `done` — its end; who does not need it does not wait.
 * @param {{ env?: NodeJS.ProcessEnv, client?: any, ask?: any, mayAsk?: boolean }} [o] `client` — the box is open already @returns {Promise<{ done: Promise<void> } | null>}
 */
export async function readOffers(caller, { env = process.env, client, ask, mayAsk = true } = {}) {
  if (busy.has(caller)) return { done: busy.get(caller) }
  const box = await readBox(caller, env), { trouble } = await readState(caller, env), at = now()
  if (!mayAsk || !box?.on || box.hold || ((await readKept(caller, env)).again ?? 0) > at || (trouble?.code === 'model_limit' && trouble.until > at) || !(await offersOf(caller, env)).some((r) => r.unread && !r.asked)) return null
  if (!busy.has(caller)) busy.set(caller, readAll(caller, box, { env, client, ask }).catch(async (e) => { console.warn(`[mail] the mailings of ${caller} were not read: ${String(e?.name)} ${String(e?.code ?? '')}`); await refused(caller, now() + AGAIN, env).catch(() => {}) }).finally(() => busy.delete(caller)))
  return { done: busy.get(caller) }
}
const refused = async (caller, again, env) => { if (await offersOn(caller, env)) await patch(caller, 'offers', { again }, env) }

/** The first lines of these letters; the box is silent — none, and the subjects speak alone. @returns {Promise<Map<string, string>>} */
async function firstWords(caller, box, part, { env, client }) {
  const { cards } = await readThreads(caller, env, { ids: part.map((r) => r.id) }), marks = part.map((r) => cards[r.id].mails.find((x) => x.m === r.m)), closed = await closedList(caller, env), out = new Map()
  const run = async (c) => { for (const f of new Set(marks.map((x) => x.f))) { const here = marks.filter((x) => x.f === f), words = await wordsOfMails(c, f, here, closed); for (const x of here) out.set(x.m, (words.get(x.u)?.text ?? '').slice(0, 2 * ROOM)) } }
  if (client) await run(client).catch(() => {})
  else await openFor(caller, box.lang, env, run)
  return out
}

async function readAll(caller, box, { env, client, ask }) {
  const zone = zoneOf(box), day = await today(caller, env), dayOf = (r) => timeIn(r.at, zone).day, unread = (await offersOf(caller, env)).filter((r) => r.unread).sort(newest)
  const fresh = unread.filter((r) => !r.asked), part = fresh.slice(0, ONE_CALL), old = unread.filter((r) => r.asked && r.line).map((r) => ({ ...r, day: dayOf(r), deal: r.deal && !(r.until && r.until < day) ? true : undefined })).sort((a, b) => Number(b.deal ?? false) - Number(a.deal ?? false) || newest(a, b)).slice(0, ONE_CALL)
  const text = await firstWords(caller, box, part, { env, client }), offered = await offerOf(caller, [], env)
  // the subject comes from the base and the text from the box: together they pass the lock once more
  const letters = part.map((r) => { const l = locked({ from: { name: r.who, address: r.address }, subject: r.subject, text: text.get(r.m) ?? '' }); return beside(l, { who: l.from.name ?? r.address, address: r.address, at: dayOf(r) }) }), o = { day, words: box.lang, rules: offered, stood: old }, { stood } = offersInput(letters, o)
  const a = await think({ letters, build: (l) => offersInput(l, o).input }, { ask, env, pack: PACK_OFFERS, timeout: WAIT })
  if (a.wait) return await refused(caller, a.until ?? now() + AGAIN, env)
  const spoken = [...part, ...old.slice(0, stood)].map((r) => r.m), got = checkedOffers(a.decision, letters, { day, words: box.lang, offered, stood: old.slice(0, stood) }), said = new Map(part.map((r, i) => [r.m, got.rows[i]]))
  // while the thought lasted the rule may have been deleted, a sender closed, a card moved: only what stands now is written
  const live = new Set((await offersOf(caller, env)).map((r) => r.m)), kept = await readKept(caller, env)
  if (!live.size) return
  const there = new Set((await readGroups(caller, env)).own.map((r) => r.id)), fits = part.flatMap((r) => (said.get(r.m)?.rules ?? []).filter((id) => there.has(id) && live.has(r.m)).map((id) => ({ card: r.id, id })))
  if (fits.length) await changeThreads(caller, (t) => { for (const x of fits) if (t.cards[x.card]) t.cards[x.card].rules = [...new Set([...(t.cards[x.card].rules ?? []), x.id])] }, env, { ids: fits.map((x) => x.card) })
  await patch(caller, 'offers', { phrase: got.phrase && spoken.every((m) => live.has(m)) ? { text: got.phrase, day, of: spoken } : undefined, again: undefined }, env)
  // 🔒 «asked» is the last word: a stop before it, and the same thought is asked once more
  const read = kept.rows.filter((r) => said.has(r.m) || fresh.some((y) => y.m === r.m))
  for (const r of read) { const x = said.get(r.m); r.asked = true; if (x) Object.assign(r, x.line ? { line: x.line } : {}, x.until ? { until: x.until } : {}, x.deal ? { deal: true } : {}) }
  await keepRows(caller, kept.box, read, env, [], { there: 'offer' })
}
