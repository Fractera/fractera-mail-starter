// A DRAFT HELD AGAINST THE LETTERS (step 5.3). 🔒 What the person reads (`meaning`) and what goes (`text`) have the same numbers; an address, a link or an account that stands neither in the letters nor in the
// person's words is not theirs. Pure. Not seen from here: an invented consent or a reason without a number — that is for the person's eyes, they read every reply before it goes.
import { isDay } from './wall.mjs'

const ADDRESS = /[^\s@<>()«»"*]+@[^\s@<>()«»"*]+|https?:\/\/[^\s)*]+|www\.[^\s)*]+|(?<![\p{L}\d.-])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?![\p{L}\d])/giu
const ACCOUNT = /(?<![\p{L}\d])(?:[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{2,4}){2,8}|\d(?:[ -]?\d){7,})(?![\p{L}\d])/gu
const CYRILLIC = /[а-яё]/i
const solid = (s) => String(s).replace(/[\s-]+/g, '').toLowerCase()
const valueOf = (s) => { const t = s.replace(/[\s\u00a0\u202f]/g, ''), m = /^(.*)[.,](\d{1,2})$/.exec(t); return Number(m ? `${m[1].replace(/[.,]/g, '')}.${m[2]}` : t.replace(/[.,]/g, '')) }

/** The numbers a person reads in a text: «16:00» and «16» are one, «1 238,20» and «1238.20» too, and «29/12» is 29 and 12. */
export function numbersOf(text) {
  const out = new Set()
  let s = String(text ?? '').replace(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g, (_, h, m) => { out.add(m === '00' ? String(Number(h)) : `${Number(h)}:${m}`); return ' ' })
  s = s.replace(/(?<![\d.,/])(\d{1,2})[./](\d{1,2})(?:[./](\d{4}|\d{2}))?(?![\d]|[.,/]\d)/g, (all, d, m, y) => { if (Number(m) < 1 || Number(m) > 12 || Number(d) < 1 || Number(d) > 31) return all; for (const x of [d, m, y]) if (x) out.add(String(Number(x))); return ' ' })
  for (const [n] of s.matchAll(/\d+(?:[.,\s\u00a0\u202f]\d{3}(?!\d))*(?:[.,]\d{1,2}(?!\d))?/g)) out.add(String(valueOf(n)))
  return out
}

/**
 * @param {any} d the decision of the pack `mail-draft` @param {{ known: string, lang: string, lines: number }} o `known` — the letters, their addresses, the person's words and the text that stood before; `lines` — how many lines stood beside
 * @returns {{ wrong: string } | { ask: string } | { language: string, text: string, meaning: string, lines: number[], day: string }} `wrong` — for a second thought, without a word of a letter
 */
export function draftOf(d, { known, lang, lines }) {
  const s = (v, n) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, n + 1) : ''), text = s(d?.text, 5000), ask = s(d?.ask, 400).replace(/\s+/g, ' '), language = s(d?.language, 8).toLowerCase().slice(0, 2)
  const low = known.toLowerCase(), all = solid(known)
  const strange = (x) => {
    for (const [a] of x.matchAll(ADDRESS)) if (!low.includes(a.replace(/[.,;:!?»"]+$/, '').toLowerCase())) return 'an address or a link that nobody wrote'
    for (const [a] of x.matchAll(ACCOUNT)) if (!all.includes(solid(a))) return 'an account or a long number that nobody wrote'
    return null
  }
  if (!text) return !ask ? { wrong: 'both the text and the question are empty' } : strange(ask) ? { wrong: strange(ask) ?? '' } : ask.length > 400 ? { wrong: 'the question is too long' } : { ask }
  const same = language === lang, meaning = same ? '' : s(d?.meaning, 5000)
  if (text.length > 5000 || meaning.length > 5000) return { wrong: 'the reply is too long' }
  if (!/^[a-z]{2}$/.test(language) || (language === 'ru' && !CYRILLIC.test(text))) return { wrong: 'the language of the text is not the one it is said to be' }
  if (!same && (!meaning || (lang === 'ru' && !CYRILLIC.test(meaning)))) return { wrong: 'the meaning is missing or is not in the language they read' }
  if (/\[[^\]\n]{2,}\]|<[\p{L} ]{2,}>|_{3,}/u.test(text)) return { wrong: 'a gap to fill in is left in the text' }
  const odd = strange(text) ?? strange(meaning)
  if (odd) return { wrong: odd }
  if (!same) { const a = numbersOf(text), b = numbersOf(meaning); if (a.size !== b.size || [...a].some((x) => !b.has(x))) return { wrong: 'the numbers of the text and of the meaning differ' } }
  return { language, text, meaning, lines: [...new Set(Array.isArray(d?.lines) ? d.lines : [])].filter((n) => Number.isInteger(n) && n >= 1 && n <= lines), day: isDay(d?.day) ? d.day : '' }
}
