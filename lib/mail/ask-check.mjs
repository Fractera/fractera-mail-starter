// WHAT THE THOUGHT SAID, HELD AGAINST THE LETTERS (step 3.4). 🔒 A number, a date, an hour, a sum, an address or a name that stands neither in the letters it named nor in the question drops the whole
// answer, and the cards speak for themselves. Pure. Numbers, sums, dates and addresses are strict; a name is compared loosely, for «Илье» is «Илья» and «Елена» is «Elena» — in doubt it is dropped.
// Not seen from here: a number written as a word, and an unknown name that begins a sentence without being set in bold.
import { latin, wordsIn } from './ask-input.mjs'
import { digits } from './letter.mjs'
import { timeIn } from './day.mjs'

const DAYS = [['voskresen', 'domingo', 'sunday'], ['ponedelnik', 'lunes', 'monday'], ['vtornik', 'martes', 'tuesday'], ['sreda', 'sredu', 'srede', 'sredy', 'miercoles', 'wednesday'], ['chetverg', 'jueves', 'thursday'], ['pyatnits', 'viernes', 'friday'], ['subbot', 'sabado', 'saturday']]
const MONTHS = [['yanvar', 'enero', 'january'], ['fevral', 'febrero', 'february'], ['mart', 'marzo', 'march'], ['aprel', 'abril', 'april'], ['mai', 'maya', 'mayo', 'may'], ['iyun', 'junio', 'june'], ['iyul', 'julio', 'july'], ['avgust', 'agosto', 'august'], ['sentyabr', 'septiembre', 'september'], ['oktyabr', 'octubre', 'october'], ['noyabr', 'noviembre', 'november'], ['dekabr', 'diciembre', 'december']]
const weekday = (w) => DAYS.findIndex((l) => l.some((x) => (x.startsWith('sred') ? w === x : w.startsWith(x))))
const month = (w) => MONTHS.findIndex((l) => l.some((x) => (x.length < 5 ? w === x || (x === 'mart' && w === 'marta') : w.startsWith(x))))
const TODAY = /^(segodnya|hoy|today|tonight)$/, TOMORROW = /^(zavtra|manana|tomorrow)$/
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const wd = (day) => new Date(`${day}T00:00:00Z`).getUTCDay()
const p2 = (n) => String(n).padStart(2, '0')

/** Days named in words or figures, as «MM-DD». */
export function datesIn(text) {
  const w = wordsIn(text), out = new Set(), day = (x) => (/^\d{1,2}$/.test(x ?? '') && Number(x) >= 1 && Number(x) <= 31 ? Number(x) : null)
  w.forEach((x, i) => {
    const m = month(x)
    if (m < 0) return
    const before = day(['de', 'of', 'go', 'e'].includes(w[i - 1]) ? w[i - 2] : w[i - 1]), after = before === null ? day(w[i + 1]) : null
    for (const d of [before, after]) if (d !== null) out.add(`${p2(m + 1)}-${p2(d)}`)
  })
  for (const m of String(text).matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) out.add(`${m[2]}-${m[3]}`)
  for (const m of String(text).matchAll(/(?<![\d.,/])(\d{1,2})[./](\d{1,2})(?:[./](?:\d{4}|\d{2}))?(?![\d€]|[.,/]\d)/g)) if (Number(m[2]) >= 1 && Number(m[2]) <= 12 && day(m[1])) out.add(`${p2(m[2])}-${p2(m[1])}`)
  return out
}
const hoursIn = (text) => new Set([...String(text).matchAll(/(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/g)].map((m) => `${Number(m[1])}:${m[2]}`))
const valueOf = (s) => { const t = s.replace(/[\s\u00a0\u202f]/g, ''), m = /^(.*)[.,](\d{1,2})$/.exec(t); return Number(m ? `${m[1].replace(/[.,]/g, '')}.${m[2]}` : t.replace(/[.,]/g, '')) }
const NUM = '\\d+(?:[.,\\s\\u00a0\\u202f]\\d{3})*(?:[.,]\\d{1,2})?(?!\\d)', COIN = '€|\\$|£|₽|eur|usd|gbp|руб|евро|доллар|фунт|euro|dollar|pound'
const SUM = new RegExp(`(?<![\\d.,])(${NUM})\\s*(?:${COIN})|(?:€|\\$|£|₽)\\s*(${NUM})`, 'gi')
const ADDRESS = /[^\s@<>()«»"*]+@[^\s@<>()«»"*]+|https?:\/\/[^\s)*]+|www\.[^\s)*]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi

const fold = (w) => latin(w).replace(/qu/g, 'k').replace(/ch/g, 'q').replace(/c/g, 'k').replace(/z/g, 's').replace(/y/g, 'i').replace(/w/g, 'v').replace(/j/g, 'h')
/** One name in two endings or two alphabets. */
export function alike(a, b) {
  const x = fold(a), y = fold(b), n = Math.min(x.length, y.length), m = Math.max(x.length, y.length); let p = 0
  while (p < n && x[p] === y[p]) p++
  return n <= 2 ? x === y : m - n <= 4 && p >= (n <= 4 ? n - 1 : Math.max(4, n - 2))
}
const PLAIN = /^(Вы|Вас|Вам|Вами|Ваш\p{L}*|I|Gmail)$/u

/**
 * @param {string} answer
 * @param {{ question: string, cards: { c: any, subject?: string, letters?: any[] }[], others?: (string | null)[], counts?: number[], at: number, zone: string }} o `others` — who wrote the letters it did not name; `counts` — what code counted itself
 * @returns {string | null} what is wrong, without a word of a letter; null — every fact stands in the letters
 */
export function wrongIn(answer, { question, cards, others = [], counts = [], at, zone }) {
  const today = timeIn(at, zone).day, texts = [question], days = new Set([today]), hours = new Set()
  for (const { c, subject, letters = [] } of cards) {
    texts.push([c.who, c.address, c.line, c.amount, subject, ...(c.files ?? [])].join('\n'))
    if (c.term) days.add(c.term)
    const own = [{ at: c.at, text: `${c.line ?? ''}\n${subject ?? ''}` }, ...letters.map((l) => ({ at: l.mail.at, text: `${l.from.name ?? ''} ${l.from.address}\n${l.subject}\n${l.text ?? ''}\n${(l.files ?? []).join('\n')}` }))]
    for (const l of own) {
      texts.push(l.text); const t = timeIn(l.at, zone); days.add(t.day); hours.add(`${Number(t.hour.slice(0, 2))}:${t.hour.slice(3)}`)
      // «el martes» of a letter is a day too: the next such day after it
      for (const w of new Set(wordsIn(l.text))) { const n = weekday(w); if (n >= 0) days.add(plus(t.day, ((n - wd(t.day) + 6) % 7) + 1)); if (TOMORROW.test(w)) days.add(plus(t.day, 1)); if (TODAY.test(w)) days.add(t.day) }
    }
  }
  const all = texts.join('\n'), low = all.toLowerCase(), words = new Set(wordsIn(all)), known = digits(all), dates = datesIn(all)
  for (const d of days) { dates.add(d.slice(5)); known.add(d.slice(0, 4)) }
  for (const d of dates) { known.add(String(Number(d.slice(3)))); known.add(String(Number(d.slice(0, 2)))) }
  for (const h of hoursIn(all)) hours.add(h)

  let rest = answer
  for (const [x] of answer.matchAll(ADDRESS)) { const clean = x.replace(/[.,;:!?»"]+$/, ''); if (!low.includes(clean.toLowerCase())) return 'an address'; rest = rest.replace(clean, ' ') }
  const sums = new Set([...all.matchAll(new RegExp(`(?<![\\d.,])${NUM}`, 'g'))].map((m) => valueOf(m[0])))
  for (const m of rest.matchAll(SUM)) if (!sums.has(valueOf(m[1] ?? m[2]))) return 'a sum'
  rest = rest.replace(SUM, ' ')
  for (const d of datesIn(rest)) if (!dates.has(d)) return 'a date'
  rest = rest.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
  for (const h of rest.matchAll(/(?<!\d)(\d{1,2}):(\d{2})(?!\d)/g)) { const t = `${Number(h[1])}:${h[2]}`; if (!hours.has(t) && !(h[2] === '00' && known.has(String(Number(h[1]))))) return 'an hour' }
  rest = rest.replace(/(?<!\d)\d{1,2}:\d{2}(?!\d)/g, ' ').replace(/(?<![\d.,/])\d{1,2}[./]\d{1,2}(?:[./](?:\d{4}|\d{2}))?(?![\d]|[.,/]\d)/g, (x) => (datesIn(x).size ? ' ' : x))
  for (const n of digits(rest)) if (!known.has(n) && ![cards.length, ...counts].includes(Number(n))) return 'a number'

  const weekdays = new Set([...words].map(weekday).filter((n) => n >= 0)), year = today.slice(0, 4)
  for (const d of days) weekdays.add(wd(d))
  for (const d of dates) for (const y of [year, String(Number(year) + 1)]) { const x = Date.parse(`${y}-${d}T00:00:00Z`); if (!Number.isNaN(x)) weekdays.add(new Date(x).getUTCDay()) }
  for (const w of wordsIn(answer)) { const n = weekday(w); if (n >= 0 && !weekdays.has(n)) return 'a day of the week' }

  const has = (w) => [...words].some((x) => alike(w, x)), strangers = others.flatMap((x) => wordsIn(x)).filter((x) => x.length > 2 && !has(x))
  const bold = [...answer.matchAll(/\*\*(.+?)\*\*/g)].map((m) => ({ from: m.index, to: m.index + m[0].length, hit: wordsIn(m[1]).some(has) }))
  for (const m of answer.matchAll(/[\p{L}][\p{L}\p{M}]*/gu)) {
    const w = m[0]
    if (!/^\p{Lu}/u.test(w) || w.length < 2 || PLAIN.test(w) || has(w) || weekday(latin(w)) >= 0 || month(latin(w)) >= 0) continue
    const before = answer.slice(0, m.index).replace(/[*«»"“„(\s]+$/u, (x) => (x.includes('\n') ? '\n' : '')), starts = !before || /[.!?:;\n•–—-]$/.test(before), b = bold.find((x) => m.index >= x.from && m.index < x.to)
    // «**Школа Sur**» — the first word may be a translation, when the rest of the name stands in the letter
    if (!starts || (b && !b.hit) || strangers.some((x) => alike(w, x))) return 'a name'
  }
  return null
}
