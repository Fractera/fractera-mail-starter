// WHAT THE TWO THOUGHTS OF THE SORTING SAID, AS CODE MAY USE IT (step 9.4). Pure. 🔒 An answer is checked like a letter: first the lock, then the letter itself — a number, a sum, a day, an address or a name that does not stand in it is dropped, the
// letter is not. Only the fields named here are taken: one more in an answer (the entry writes `own`) goes nowhere, neither into the base nor into a log. A letter the answer does not name, or names twice, is null: it is asked once more, alone.
import { digits, numbersOf, oneLine, termOf, WAITS } from './letter.mjs'
import { clean } from './lock.mjs'

export const STATES = ['wait_me', 'wait_them', 'act', 'know', 'noise'], NUMBERS = ['order', 'invoice', 'booking', 'parcel']
/** The language of a text as it is kept: two or three small letters. */
export const isLanguage = (v) => typeof v === 'string' && /^[a-z]{2,3}$/.test(v)
const plain = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const about = (decision, i) => (Array.isArray(decision?.letters) ? decision.letters : []).filter((d) => d?.n === i + 1)

/** @returns {({ kind: 'letter' | 'junk', secret: boolean, urgent: boolean, sure: boolean } | null)[]} a secret is heard even from an answer that names the letter twice */
export const gateSaid = (decision, letters) => letters.map((_, i) => {
  const mine = about(decision, i), [d] = mine, secret = mine.some((x) => x.secret === true)
  if (!secret && (mine.length !== 1 || !['letter', 'junk'].includes(d.kind))) return null
  return { kind: d.kind === 'junk' ? 'junk' : 'letter', secret, urgent: d.urgent === true, sure: d.sure === true }
})

/**
 * @param {any} decision @param {any[]} letters as the thought had them @param {{ topics: string[], lang: string, offered?: string[], matters?: { ref: string }[] }} o `offered` — the ids of the rules that stood in the input, `matters` — in the order of its lines
 * @returns {({ topic: string, state: string, request: boolean, urgent: boolean, steps: boolean, language: string | null, about: string | null, gist: string | null, firm: string | null, term: string | null, amount: string | null, place: string | null, numbers: { kind: string, value: string }[], sure: boolean, rules: string[], guess: { ref: string, why: string, sure: boolean } | null } | null)[]}
 */
export function routeSaid(decision, letters, { topics, lang, offered = [], matters = [] }) {
  return letters.map((l, i) => {
    const mine = about(decision, i), [d] = mine
    if (mine.length !== 1 || !topics.includes(d.topic) || !STATES.includes(d.state)) return null
    const own = `${l.subject}\n${l.text}`, has = digits(`${own}\n${l.at}`), all = (s) => [...digits(s)].every((x) => has.has(x)), term = termOf(d.term, own, l.at)
    if (term) for (const n of numbersOf(term)) has.add(n)
    const open = (v, n) => { const s = typeof v === 'string' ? oneLine(v, n) : ''; return s && clean(s) === s && all(s) && !/https?:|www\.|@/i.test(s) ? s : null }
    /** The words of the thought itself: in the language they were asked in. */
    const said = (v, n) => { const s = open(v, n); return s && lang === 'ru' && !/[а-яё]/i.test(s) ? null : s }
    /** A name or a place: every word of it stands in the letter or in the name of who wrote. */
    const words = new Set(plain(`${own} ${l.from.name ?? ''} ${l.from.address ?? ''}`).split(' ')), stands = (v, n) => { const s = open(v, n); return s && plain(s) && plain(s).split(' ').every((w) => words.has(w)) ? s : null }
    const proof = plain(d.proof), amount = typeof d.amount === 'string' && digits(d.amount).size ? open(d.amount, 40) : null, at = /^m([1-9]\d?)$/.exec(d.matter?.id ?? ''), ref = at && l.ours === undefined ? matters[at[1] - 1]?.ref : null, why = ref ? said(d.matter.why, 80) : null
    return {
      topic: d.topic, state: d.state, request: d.request === true, urgent: d.urgent === true && WAITS.includes(d.state), steps: d.case === true, language: isLanguage(d.language) ? d.language : null, about: said(d.about, 60), gist: said(d.gist, 160), firm: stands(d.firm, 60), term, amount, place: stands(d.place, 120),
      numbers: (Array.isArray(d.numbers) ? d.numbers : []).filter((x) => NUMBERS.includes(x?.kind)).map((x) => ({ kind: x.kind, value: stands(x.value, 60) })).filter((x) => x.value && /\d/.test(x.value)).slice(0, 3),
      sure: d.sure === true && proof.length > 0 && ` ${plain(own)} `.includes(` ${proof} `), rules: offered.filter((id) => Array.isArray(d.rules) && d.rules.includes(id)), guess: why ? { ref, why, sure: d.matter.sure === true } : null,
    }
  })
}
