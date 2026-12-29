// npm run check:screens — EVERY PICTURE OF THE GUIDE SAYS WHAT IS ON IT: the alt a blind person listens to, the question it answers, the whole screen from top to bottom. A part of prebuild, so a new screen
// without its words cannot reach a page. How a picture is described — `_data/guide/README.md`. `--spoil` breaks one thing after another and wants each of them red.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const DATA = join(import.meta.dirname, '..', 'app/[lang]/(publicLayer)/_data/guide'), json = (f) => JSON.parse(readFileSync(join(DATA, f), 'utf8'))
/** Words about the state of the work: the owner forbade them on pages (26 December 2026). */
const WORK = /\b(?:not yet|soon|coming|planned|unfinished|under construction)\b/i
const isText = (v) => typeof v === 'string' && v.trim() !== '' && v === v.trim()

/** @returns {string[]} what is wrong, each with the name of its picture */
export function faults(screens, covers) {
  const bad = [], seen = new Map()
  const once = (name, kind, t) => { const k = `${kind} ${t.toLowerCase()}`; if (seen.has(k)) bad.push(`${name}: the same ${kind} as ${seen.get(k)}`); else seen.set(k, name) }
  const alt = (name, t, least) => {
    if (!isText(t)) return bad.push(`${name}: no alt`)
    if (!t.includes('Fractera')) bad.push(`${name}: the alt does not say «Fractera»`)
    if (t.length < least || t.length > 220) bad.push(`${name}: the alt has ${t.length} letters, not ${least}-220`)
    if (/[+|]/.test(t)) bad.push(`${name}: the alt is a chain with «+» or «|», not a sentence`)
    once(name, 'alt', t)
  }
  for (const [name, x] of Object.entries(screens)) {
    const say = (t) => bad.push(`${name}: ${t}`), parts = x.figure?.parts
    alt(name, x.alt, 120)
    if ('when' in x) say('`when` is now `question` and `answer`')
    if (!isText(x.question) || !isText(x.answer)) say('no question with its answer')
    if (x.question) { if (!x.question.endsWith('?')) say('the question has no «?»'); once(name, 'question', x.question) }
    for (const t of [x.alt, x.question, x.answer]) if (t && WORK.test(t)) say(`a word about the state of the work: ${WORK.exec(t)[0]}`)
    if (!isText(x.figure?.what) || !Array.isArray(parts) || !parts.length || !parts.every((p) => isText(p.words) && isText(p.kind))) { say('no description of the whole screen'); continue }
    const numbers = parts.flatMap((p) => p.n ?? []).join(), want = x.notes.map((_, i) => i + 1).join()
    if (numbers !== want) say(`the numbers on the picture are ${want}, the description has ${numbers || 'none'}`)
    // the words an alt quotes stand on the picture
    const words = JSON.stringify([parts, x.figure.what])
    for (const [, q] of (x.alt ?? '').matchAll(/“([^“”]+)”/g)) if (!words.includes(q)) say(`the alt quotes «${q}», and the description has no such words`)
  }
  for (const [page, [, t]] of Object.entries(covers)) alt(`the cover of ${page}`, t, 40)
  return bad
}

const screens = json('screens.json'), covers = json('covers.json'), names = Object.keys(screens), first = names[0]
if (process.argv.includes('--spoil')) {
  const SPOIL = {
    'no alt': (s) => { delete s[first].alt }, 'no Fractera': (s) => { s[first].alt = s[first].alt.replaceAll('Fractera', 'the app') }, 'short': (s) => { s[first].alt = 'Fractera shows a bill' }, 'long': (s) => { s[first].alt += ' and more'.repeat(20) },
    'plus': (s) => { s[first].alt += ' + mail' }, 'the same alt': (s) => { s[names[1]].alt = s[names[0]].alt }, 'no question': (s) => { s[first].question = null }, 'no answer': (s) => { s[first].answer = null }, 'no figure': (s) => { delete s[first].figure },
    'a number missed': (s) => { delete s[first].figure.parts.find((p) => p.n).n }, 'words not there': (s) => { s[first].alt = s[first].alt.replace(/“[^”]+”/, '“Buy now”') }, 'not yet': (s) => { s[first].answer = `Not yet: ${s[first].answer}` }, 'when': (s) => { s[first].when = 'someone asks' },
    'the same question': (s) => { s[names[1]].question = s[first].question }, 'a cover': (_, c) => { c['/'][1] = c['/'][1].replaceAll('Fractera', 'the app') },
  }
  const green = Object.entries(SPOIL).filter(([, spoil]) => { const s = structuredClone(screens), c = structuredClone(covers); spoil(s, c); return !faults(s, c).length }).map(([k]) => k)
  console.log(green.length ? `===SCREENS_SPOIL_FAILED=== not noticed: ${green.join(', ')}` : `===SCREENS_SPOIL_OK=== ${Object.keys(SPOIL).length} spoiled, each noticed`)
  process.exit(green.length ? 1 : 0)
}
const bad = faults(screens, covers)
for (const t of bad) console.error(`  ✗ ${t}`)
console.log(`screens: ${names.length}, covers: ${Object.keys(covers).length}`)
console.log(bad.length ? `===SCREENS_FAILED=== ${bad.length} · how a picture is described: app/[lang]/(publicLayer)/_data/guide/README.md` : '===SCREENS_OK===')
process.exit(bad.length ? 1 : 0)
