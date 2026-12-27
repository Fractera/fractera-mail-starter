// WHAT THE TWO THOUGHTS OF THE SORTING READ (step 9.3): the entry (`mail-gate`) and the router (`mail-route`). Byte for byte with the core's file `packs.json`: its packs were tried on inputs built by the same rule. Pure: no mailbox, no
// clock, no model. 🔒 A stranger's words never begin a line: a text stands behind «| », a name, a subject and the names of files are folded into one line, so no letter draws a border of its own.
import { oneLine } from './letter.mjs'

export const GATE = 'mail-gate', ROUTE = 'mail-route'
export const TOPICS = ['family', 'home', 'money', 'health', 'work', 'travel', 'shopping', 'mailings']
/** How many letters go in one call, and how long its input may be. The core's door takes 20000. */
export const GATE_MOST = { letters: 6, chars: 18_000 }, ROUTE_MOST = { letters: 5, chars: 19_000 }
/** The router reads so many letters a look and a day of the person: a mailbox of three months must not eat their day. The entry has no ceiling. */
export const LOOK_MOST = 60, DAY_MOST = 300
/** What a letter brings of its text: its beginning and its end, for the point of a long one often stands last. */
export const TEXT = { whole: 3000, first: 2200, last: 700 }
export const ASKED_MAX = 30, MATTERS_MAX = 50
/** The language of the gist by its English name: a code alone was read as nothing, and lines came in the letter's own language (the bench, 26 December). */
export const languageName = (code) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? 'English' } catch { return 'English' } }

/** No half of a sign at a cut. */
const start = (s, n) => s.slice(0, n).replace(/[\ud800-\udbff]$/, ''), tail = (s, n) => s.slice(-n).replace(/^[\udc00-\udfff]/, '')
/** The sender's own words, a line after a line and no empty one; what they quote of the talk was cut off where the letter was read. */
function wordsOf(text) {
  const whole = String(text ?? '').split('\n').map((x) => oneLine(x)).filter(Boolean).join('\n')
  const kept = whole.length > TEXT.whole ? `${start(whole, TEXT.first)}\n[…]\n${tail(whole, TEXT.last)}` : whole
  return kept.split('\n').map((x) => oneLine(x)).filter(Boolean).map((x) => `| ${x}`)
}
const field = (name, value, n) => `${name} ${oneLine(value, n)}`.trimEnd()
const fromOf = ({ name, address }) => field('FROM', `${oneLine(name, 60).replace(/[<>]/g, '')} <${oneLine(address, 80)}>`, 150)
const filesOf = (l) => (l.files?.length ? [field('FILES', l.files.join(', '), 200)] : [])
const headOf = (l, i) => [`=== ${i + 1} ===`, fromOf(l.from), `AT ${l.at}`, field('SUBJECT', l.subject, 160)]

/** @param {{ from: any, at: string, subject: string, bulk: boolean, files?: string[], text: string | null }[]} letters `bulk` — the header of a mailing: a fact, never a verdict @param {{ day: string }} head */
export const gateInput = (letters, { day }) => [`DAY ${day}`, `LETTERS ${letters.length}`, ...letters.flatMap((l, i) => [...headOf(l, i), `BULK ${l.bulk ? 'yes' : 'no'}`, ...filesOf(l), ...wordsOf(l.text)]), '=== END ==='].join('\n')

/**
 * @param {{ from: any, at: string, subject: string, own?: string, ours?: string, files?: string[], text: string | null }[]} letters `own` — to whom the person wrote it, `ours` — it stands in a matter of the caller: what a job of theirs asked for, or empty
 * @param {{ day: string, lang: string, topics?: string[], rules?: string[], asked?: string[], matters?: string[] }} head the lines as they stand, the freshest request first (`headLines` makes them)
 */
export function routeInput(letters, { day, lang, topics = [], rules = [], asked = [], matters = [] }) {
  const list = (name, lines) => (lines.length ? [`${name} ${lines.length}`, ...lines] : [])
  return [`DAY ${day}`, `WORDS ${languageName(lang)}`, `TOPICS ${[...TOPICS, ...topics].join(', ')}`, ...list('RULES', rules), ...list('ASKED', asked), ...list('MATTERS', matters.map((m, i) => `m${i + 1}=${m}`)), `LETTERS ${letters.length}`,
    ...letters.flatMap((l, i) => [...headOf(l, i), ...(l.own ? [field('OWN to', l.own, 80)] : []), ...(l.ours === undefined ? [] : [field('OURS', l.ours, 160)]), ...filesOf(l), ...wordsOf(l.text)]), '=== END ===', `Every "about", "gist" and "why" in ${languageName(lang)}.`].join('\n')
}
/** What stands above the letters, in lines. `day` of a request is written out by the caller. */
export const headLines = ({ topics = [], rules = [], asked = [], matters = [] }) => ({
  topics: topics.map((t) => `${t.id}=${oneLine(t.name, 40).replace(/[,=]/g, ' ')}`), rules: rules.map((r) => `${r.id}=${oneLine(r.label, 30)}: ${oneLine(r.text, 200)}`),
  asked: asked.slice(0, ASKED_MAX).map((a) => oneLine(`${a.day} ${a.how}${a.host ? ` ${a.host}` : ''}${a.name ? `, ${a.name}` : ''}${a.address ? ` <${a.address}>` : ''}: ${a.line ?? ''}`, 150)), matters: matters.slice(0, MATTERS_MAX).map((m) => oneLine(m.line, 100)),
})
/** How many of these letters go in one call: at least one. @param {(letters: any[]) => string} build */
export function howMany(letters, build, most) {
  let n = Math.min(letters.length, most.letters)
  while (n > 1 && build(letters.slice(0, n)).length > most.chars) n--
  return n
}
/** One letter alone and still too long: the oldest requests go, then the last matters. */
export function fitHead(letters, head) {
  const h = { ...head, asked: [...head.asked], matters: [...head.matters] }
  while (routeInput(letters, h).length > ROUTE_MOST.chars && (h.asked.length || h.matters.length)) (h.asked.length ? h.asked : h.matters).pop()
  return h
}
