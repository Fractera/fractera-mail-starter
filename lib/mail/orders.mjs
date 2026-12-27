// SEVERAL ORDERS OF ONE SENTENCE (step 5.2; screens 13, 14): «I will answer Marta myself, remind me at seven. The rest is not important». The thought names them, code holds each against the person's own
// words. Pure. 🔒 A letter may ask for an order too: one whose words stand in a letter and share nothing with what the person said is dropped, and nobody is guessed — two letters under a reply go out as two.
import { alike } from './ask-check.mjs'
import { wordsIn } from './ask-input.mjs'
import { timeIn } from './wall.mjs'

export const ORDERS = 3
const NAMED = 3
const YEAR = 400 * 86_400_000
/** An hour said in words, or a stretch of time from now, in the three languages of the bench; roots without marks, as `wordsIn` gives them. */
const HOUR = /^(chas\w{0,3}|polchasa|minut\w*|polden|poldn\w*|polnoch\w*|polovin\w*|chetvert|odin|odnogo|dva|dvukh|dvuh|tri|trekh|treh|chetyre\w*|pyat|pyati|shest|shesti|sem|semi|vosem|vosmi|devyat|devyati|desyat|desyati|odinnadtsat\w*|dvenadtsat\w*|(?:pervogo|vtorogo|tretego|chetvertogo|pyatogo|shestogo|sedmogo|vosmogo|devyatogo|desyatogo|odinnadtsatogo|dvenadtsatogo)|hora|horas|minuto|minutos|mediodia|medianoche|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|hour|hours|minute|minutes|noon|midnight|clock|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/

/** Do these words name an hour: figures that are no date, or a word for one. */
export function namesHour(words) {
  const s = String(words ?? '')
  if (/(?<!\d)\d{1,2}[:.]\d{2}(?!\d)/.test(s) || /(?<!\d)\d{1,2}\s*(?:am|pm|ч)(?!\p{L})/iu.test(s)) return true
  const w = wordsIn(s)
  // «at 7», «в 19», «a las 7» — a figure right after such a word is an hour, «29 December» is not
  return w.some((x, i) => HOUR.test(x) || (/^\d{1,2}$/.test(x) && Number(x) < 24 && ['v', 'k', 'posle', 'do', 'at', 'by', 'las', 'after'].includes(w[i - 1]) && !/^\p{L}{3,}/u.test(w[i + 1] ?? '')))
}
/** The minute of a reminder on the person's wall, or empty: no hour was said, it is over, or it says another minute than they did. */
export function minuteOf(at, words, now, zone) {
  const m = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(at ?? ''), day = m ? Date.parse(`${m[1]}T00:00:00Z`) : NaN, t = timeIn(now, zone)
  if (!m || Number.isNaN(day) || new Date(day).toISOString().slice(0, 10) !== m[1] || !namesHour(words) || at <= `${t.day}T${t.hour}` || day - now * 1000 > YEAR) return ''
  const said = /(?<!\d)(\d{1,2})[:.](\d{2})(?!\d)/.exec(words)
  return said && (Number(said[1]) % 12 !== Number(m[2]) % 12 || said[2] !== m[3]) ? '' : at
}

/**
 * What the thought handed over, as code may use it.
 * @param {{ do: string, letters: number[], words: string, at?: string, also?: any[] }} f @param {any[]} shown the cards by number
 * @param {{ said: string, letters?: string, wrong: (words: string) => boolean, now: number, zone: string }} o `said` — the person's words, those of before too; `letters` — what the strangers wrote; `wrong` — do these words hold a fact the person did not say
 * @returns {{ orders: { do: string, ids: string[], words: string, at?: string }[], quiet: any[] | null }} `quiet` — the cards to put away, never one that another order holds; null — nobody asked for it
 */
export function ordersOf(f, shown, { said, letters = '', wrong, now, zone }) {
  const all = [f, ...(f.also ?? [])].filter((x) => x.do !== 'tell'), own = wordsIn(said), stranger = [...new Set(wordsIn(letters))]
  // «refuse them» may well become «no, thank you»: words that are neither the person's nor a letter's are the thought's own, and they stay
  const theirs = (words) => { const l = wordsIn(words).filter((x) => x.length > 2 || /\d/.test(x)), of = (list) => l.filter((x) => list.some((y) => alike(x, y))).length; return !l.length || of(own) > 0 || of(stranger) * 2 < l.length }
  const orders = all.filter((x) => x.do !== 'quiet' && theirs(x.words)).slice(0, ORDERS).map((x) => {
    const words = wrong(x.words) ? '' : x.words
    return { do: x.do, ids: x.letters.slice(0, NAMED).map((n) => shown[n - 1].id), words, ...(x.do === 'remind' ? { at: minuteOf(x.at, words, now, zone) } : {}) }
  })
  const hush = all.filter((x) => x.do === 'quiet'), held = new Set(orders.flatMap((o) => o.ids))
  return { orders, quiet: hush.length ? [...new Set(hush.flatMap((x) => x.letters))].map((n) => shown[n - 1]).filter((c) => !held.has(c.id)) : null }
}
