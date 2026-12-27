// WHAT THE THOUGHT OF A QUESTION READS (step 3.3): the input of the pack `mail-ask`, at most 20000 characters. Pure: no mailbox, no clock, no model.
// 🔒 A stranger's words never begin a line: a card is one line behind its number, a text stands behind «| ». What does not fit goes in this order: older days, texts, and last the lines of the day itself
// — and then the answer never says that all was looked through.
import { languageName } from './inputs.mjs'
import { ofCard } from './lock.mjs'
import { timeIn } from './day.mjs'

export const MAX = 20_000
export const TEXT_MAX = 900
/** How many letters bring their words to the first thought. */
export const TEXTS = 20
const OLDER = 8000
const oneLine = (v, n) => String(v ?? '').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '')
const cell = (v, n) => oneLine(v, n).replace(/\|/g, '/')

const LATIN = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
/** «Инвестиции» and «investment», «Елена» and «Elena» begin alike: small letters, no marks above them, Latin. */
export const latin = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/й/g, 'и').normalize('NFD').replace(/\p{M}+/gu, '').replace(/[а-я]/g, (c) => LATIN[c] ?? c)
export const wordsIn = (s) => latin(s).match(/[\p{L}\p{N}]+/gu) ?? []
const root = (w) => w.slice(0, w.length <= 5 ? 4 : 5)
export const rootsOf = (s) => new Set(wordsIn(s).filter((w) => w.length >= 4).map(root))
/** Does the text share a word's root with the question. */
export const shares = (roots, text) => { for (const r of rootsOf(text)) for (const q of roots) { const n = Math.min(r.length, q.length); if (r.slice(0, n) === q.slice(0, n)) return true } return false }

const when = (at, zone) => { const t = timeIn(at, zone); return `${t.day} ${t.hour}` }
/** One card (`ofCard` of lock.mjs) as one line: who, day and hour, state, topic, gist, term, sum, names of files. */
export const rowOf = (c, zone) => [cell(c.from.name ?? '?', 40), when(c.at, zone), c.state ?? 'not sorted', c.topic ?? '-', cell(c.subject || '-', 90), ...(c.term ? [`till ${c.term}`] : []), ...(c.amount ? [`sum ${cell(c.amount, 30)}`] : []), ...(c.files?.length ? [`files ${cell(c.files.join(', '), 60)}`] : [])].join(' | ')
/** One letter with its words, at most `max` characters. */
export function textOf(l, zone, max = TEXT_MAX) {
  const head = `letter ${when(l.mail.at, zone)} from ${l.mine ? 'the person themselves' : cell(l.from.address, 80)}, subject: ${cell(l.subject, 160)}`
  // the thought must know that a letter came, or «did the bank write» is answered «no»
  const body = l.access ? '| (a key or a code to sign in stands in this letter: it is not shown)' : String(l.text ?? '').replace(/https?:\/\/\S+|www\.\S+/gi, '[link]').split('\n').map((x) => oneLine(x, max)).filter(Boolean).map((x) => `| ${x}`).join('\n')
  return `${head}\n${body}`.slice(0, max).trimEnd()
}

/** @param {{ text: string, lang: string, zone: string, before: { q: string, a: string }[] }} q */
export function headOf(q, at, looked) {
  const t = timeIn(at, q.zone), weekday = new Date(`${t.day}T00:00:00Z`).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' })
  return [`Today: ${t.day}, ${weekday}, ${t.hour}`, `Answer in: ${languageName(q.lang)}`, ...q.before.flatMap((b) => [`Asked before: ${oneLine(b.q, 200)}`, ...(b.a ? [`Answered before: ${oneLine(b.a, 400)}`] : [])]), `Question: ${oneLine(q.text, 1000)}`, ...looked]
}

/**
 * @param {{ head: string[], main: any[], older?: any[], subjects?: Map<string, string>, texts?: Map<string, any[]>, order?: string[], zone: string, each?: number }} o `order` — ids, whose words go in first
 * @returns {{ letters: any[], build: (letters: any[]) => string, shown: any[], left: any[], read: Map<string, any[]> }} `letters` and `build` — what `think` takes: the cards and the texts in their order, and how they stand in the input; `left` — cards of the day that found no room; `read` — the letters whose words are inside
 */
export function compose({ head, main, older = [], subjects = new Map(), texts = new Map(), order = [], zone, each = TEXT_MAX }) {
  const start = head.join('\n'), end = '=== END ===', shown = [], left = [], read = new Map()
  let room = MAX - start.length - end.length - 120, spent = 0
  const put = (c, most) => { const l = ofCard(c, subjects.get(c.id)), row = `[${shown.length + 1}] ${rowOf(l, zone)}`; if (row.length + 1 > most) return 0; shown.push({ c, l }); room -= row.length + 1; return row.length + 1 }
  for (const c of main) if (left.length || !put(c, room)) left.push(c)
  const share = left.length ? 0 : Math.min(OLDER, Math.floor(room / 2))
  for (const c of older) { const n = put(c, share - spent); if (!n) break; spent += n }
  for (const id of order) for (const l of texts.get(id) ?? []) {
    const b = textOf(l, zone, each)
    if (!shown.some((x) => x.c.id === id) || b.length + 1 > room) continue
    read.set(id, [...(read.get(id) ?? []), l]); room -= b.length + 1
  }
  const plan = shown.flatMap(({ c, l }, i) => [{ l, say: (x) => `[${i + 1}] ${rowOf(x, zone)}` }, ...(read.get(c.id) ?? []).map((t) => ({ l: t, say: (x) => textOf(x, zone, each) }))])
  const build = (letters) => [start, `Letters ${shown.length}:`, ...letters.map((l, i) => plan[i].say(l)), ...(left.length ? [`${left.length} more did not fit and are not shown`] : []), end].join('\n')
  return { letters: plan.map((x) => x.l), build, shown: shown.map((x) => x.c), left, read }
}

const DO = ['tell', 'quiet', 'reply', 'remind', 'matter']
/** What the thought said, as code may use it; a form that is broken says nothing. */
export function formOf(d, count) {
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const nums = (v) => [...new Set(Array.isArray(v) ? v : [])].filter((n) => Number.isInteger(n) && n >= 1 && n <= count), one = (x) => ({ do: DO.includes(x?.do) ? x.do : 'tell', letters: nums(x?.letters), words: s(x?.words, 1000), at: s(x?.at, 16) })
  // `at` and `also` came with step 5.2: an answer of the older words has neither, and is read the same
  return { ...one(d), answer: s(d?.answer, 2000), find: s(d?.find, 200), also: (Array.isArray(d?.also) ? d.also : []).slice(0, 2).map(one) }
}
