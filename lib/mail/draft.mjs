// THE DRAFT OF A REPLY (step 5.3; screen 11). Code says to whom, in which talk and under which subject; the core's door thinks once about the words, once more when the check finds a fault, never a third time.
// 🔒 Nothing is sent from here and nothing is kept: no draft, no line the caller brought, no word of a letter — in no file and in no log. The line to the mailbox is closed while the thought lasts.
import { openFor, refuse } from './box.mjs'
import { closedList } from './closed.mjs'
import { BOX, THOUGHT, waitOf, WHOLE, within } from './ask.mjs'
import { MAX, textOf } from './ask-input.mjs'
import { draftOf } from './draft-check.mjs'
import { languageName } from './inputs.mjs'
import { cardOf } from './lists.mjs'
import { clean } from './lock.mjs'
import { lettersOfTalk, strayCard } from './open.mjs'
import { readBox } from './store.mjs'
import { answerOf, headsOfTalk } from './talk.mjs'
import { think } from './think.mjs'
import { readThreads } from './threads.mjs'
import { timeIn } from './wall.mjs'

export const PACK_DRAFT = 'mail-draft'
const oneLine = (v, n) => String(v ?? '').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '')

/**
 * The input of the pack `mail-draft`, at most 20000 characters; the newest letter last. 🔒 Letters stand behind «| », what stood before behind «> », so neither draws a line of its own.
 * @param {{ words: string, was: string, lang: string, zone: string, lines: string[] }} q @param {any[]} letters the oldest first
 */
export function draftInput(q, letters, { at, sign }) {
  const t = timeIn(at, q.zone), weekday = new Date(`${t.day}T00:00:00Z`).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' })
  const head = [
    `Today: ${t.day}, ${weekday}, ${t.hour}`, `Sign with: ${oneLine(sign, 80) || '(no name)'}`, `They read: ${languageName(q.lang)}`, `They say: ${oneLine(q.words, 1000)}`,
    ...(q.was ? ['Stood before:', ...q.was.split(/\r?\n/).map((x) => `> ${oneLine(x, 1000)}`)] : []), ...(q.lines.length ? ['Beside the letter:', ...q.lines.map((x, i) => `[${i + 1}] ${oneLine(x, 200)}`)] : []), 'The correspondence, the newest letter last:',
  ].join('\n').slice(0, 14_000), room = MAX - head.length - 220, texts = []
  // the newest has its place first, the older ones share what is left
  let left = room
  for (const [i, l] of [...letters].reverse().entries()) { const x = textOf(l, q.zone, Math.min(i ? 2500 : 6000, left)); if (left < 200) break; texts.unshift(x); left -= x.length + 1 }
  return [head, ...texts, '=== END ==='].join('\n')
}

/** @param {{ id: string, words: string, was: string, lang: string, zone: string, lines: string[], model?: unknown, effort?: unknown }} q @returns {Promise<{ status: number, body: any }>} */
export async function draftFor(caller, asks, env, { at, ask }) {
  // the lines beside the letter are the caller's, made of letters too: they pass the lock; the words of the person do not
  const q = { ...asks, lines: asks.lines.map(clean) }
  const began = Date.now(), box = await readBox(caller, env), closed = await closedList(caller, env), kept = (await readThreads(caller, env, { ids: [q.id] })).cards[q.id]
  const r = await within(openFor(caller, q.lang, env, async (client) => {
    const heads = await headsOfTalk(client, box, q.id, kept?.mails ?? null, closed), to = answerOf(heads, box, closed)
    return { empty: !heads.length, to, letters: 'error' in to ? [] : (await lettersOfTalk(client, box, q.id, heads.filter((h) => !h.shut).map((h) => h.mail), closed)).letters }
  }), BOX)
  if (r.refused) return refuse(r.refused === 'server_silent' ? 503 : 412, r.refused, q.lang, r.detail)
  const { empty, to, letters } = r.got
  if (empty) return refuse(422, 'bad_input', q.lang, 'id')
  if ('error' in to) return refuse(to.error === 'closed' ? 403 : 422, to.error === 'nobody_wrote' ? 'nobody_reads' : to.error, q.lang, to.error)
  if (!letters.length) return refuse(422, 'bad_input', q.lang, 'id')

  const known = [...letters.flatMap((l) => [l.from.name, l.from.address, l.to?.address, l.subject, l.text]), to.to.address, q.words, q.was, box.address, box.name].filter(Boolean).join('\n')
  const thought = (more) => think({ letters: [...letters].reverse(), build: (l) => [draftInput(q, l, { at, sign: box.name }), ...(more ? [more] : [])].join('\n') }, { ask, env, pack: PACK_DRAFT, model: q.model, effort: q.effort, timeout: Math.max(5000, Math.min(THOUGHT, WHOLE - (Date.now() - began))) })
  const row = await cardOf(caller, kept ?? strayCard(q.id, letters), q.lang, env)
  let said = null
  for (let i = 0; i < 2; i++) {
    const a = await thought(said ? `Your reply just now could not be taken: ${said.wrong}. Write the whole of it again.` : '')
    if (a.wait) return waitOf(a, q.lang)
    said = draftOf(a.decision, { known, lang: q.lang, lines: q.lines.length })
    if ('ask' in said) return { status: 200, body: { ok: true, card: row, ask: said.ask, draft: null } }
    if (!('wrong' in said)) return { status: 200, body: { ok: true, card: row, draft: { to: to.to, subject: to.subject, ...said } } }
    console.warn(`[mail] a draft was dropped: ${said.wrong}`)
  }
  return refuse(422, 'unsure', q.lang)
}
