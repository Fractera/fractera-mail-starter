// THE RULES OF THE MAIL (step 6.1; screens 10-13): «from family and friends — into «Личные», orange». Two are ready: `asked` is always there, `offers` (step 6.7) may be deleted and brought back; own ones are the person's words, understood once by the core's door
// (pack `mail-rule`) and shown before anything is kept. 🔒 A draft changes no card, no label and no rule; it lives an hour. A card of a stranger is data in one line of the input: it cannot draw a line of its own.
import { randomBytes } from 'node:crypto'
import { waitOf } from './ask.mjs'
import { refuse } from './box.mjs'
import { atKeep, ordersRule } from './fit.mjs'
import { languageName } from './inputs.mjs'
import { cardsOf as cardsOut } from './lists.mjs'
import { ofCard } from './lock.mjs'
import { facesByCard, forgetOffers, offersBrief, offersOf, sendersOf } from './offers.mjs'
import { topicsOf } from './sort.mjs'
import { inTurn, now, patch, readBox, readState, reteach, taught, teach, unteach } from './store.mjs'
import { think } from './think.mjs'
import { changeThreads, lastOf, readThreads } from './threads.mjs'
import { countUnread } from './unread.mjs'
import { timeIn } from './wall.mjs'
import { groupWords } from './words.mjs'

export const PACK_RULE = 'mail-rule'
export const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey']
export const TEXT_MAX = 1000, OWN_MAX = 20, SHOWN = 60, DRAFT_LIVES = 3600
const LISTED = 5
const oneLine = (v, n) => String(v ?? '').replace(/[\s|\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '')
/** The name of a label as Gmail and our own marks can hold it: «/» would make a folder in a folder, «|» and «>» part the marks. */
const labelName = (v) => oneLine(String(v ?? '').replace(/[/\\*%"<>]+/g, ' '), 30)

/** @typedef {{ id: string, name: string, letters: string, text: string, label: { name: string, color: string }, people: boolean, who: string[], chat: boolean, at: number, from: string, left?: string[] }} Own — `who`: the senders its words name, `from`: the draft it was kept from, `left`: cards of the past still to be held against it */
/** @typedef {{ id: string, name: string, letters: string, text: string, label: { name: string, color: string }, people: boolean, fits: string[], seen: Record<string, string>, open?: true, until: number }} Draft — `fits`: cards by their id, `seen`: the last letter each of them had when it was looked at; `open`: the words named no letters yet */
/** @returns {{ asked: { chat: boolean }, offers: { chat: boolean, gone?: true, at?: number, set?: number }, own: Own[], last: number, drafts: Draft[], said?: Record<string, { card?: boolean, m?: string, tries?: number, day?: string, end?: true }> }} `set`: when its switch was turned on, `said`: group-word.mjs */
export async function readGroups(caller, env) {
  const [rows, { said }] = await Promise.all([taught(caller, ['ready', 'own', 'draft'], env), readState(caller, env)]), ready = Object.fromEntries(rows.filter((r) => r.sort === 'ready').map((r) => [r.id, r.body])), of = (sort) => rows.filter((r) => r.sort === sort)
  const own = of('own').map((r) => ({ id: r.id, ...r.body }))
  return { asked: ready.asked ?? { chat: true }, offers: ready.offers ?? { chat: false }, own, last: Math.max(ready.last?.n ?? 0, ...own.map((r) => Number(r.id.slice(1)) || 0)), drafts: of('draft').filter((r) => r.until > now()).map((r) => ({ id: r.id, ...r.body, until: r.until })), ...(said ? { said } : {}) }
}
/** The one way to change them: read, change, and only what changed is written: a rule is a row, a name of its body is written alone. What was said of the rules goes with the mailbox, so it stands in the state of the box. */
export const changeGroups = (caller, change, env) => inTurn(caller, 'rules', env, async () => {
  const g = await readGroups(caller, env), was = structuredClone(g), out = change(g), same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  for (const id of ['asked', 'offers']) if (!same(g[id], was[id])) await teach(caller, { id, sort: 'ready', body: g[id] }, env)
  if (g.last !== was.last) await teach(caller, { id: 'last', sort: 'ready', body: { n: g.last } }, env)
  for (const [sort, list, before] of [['own', g.own, was.own], ['draft', g.drafts, was.drafts]]) for (const { id, until, ...body } of list) {
    const old = before.find((r) => r.id === id)
    if (!old || until !== old.until) { await teach(caller, { id, sort, body, until: until ?? null }, env); continue }
    const part = Object.fromEntries([...new Set([...Object.keys(body), ...Object.keys(old)])].filter((k) => k !== 'id' && k !== 'until' && !same(body[k], old[k])).map((k) => [k, body[k]]))
    if (Object.keys(part).length) await reteach(caller, id, part, env)
  }
  const gone = [...was.own, ...was.drafts].filter((r) => ![...g.own, ...g.drafts].some((x) => x.id === r.id)).map((r) => r.id)
  if (gone.length) await unteach(caller, gone, env)
  if (!same(g.said, was.said)) await patch(caller, 'state', { said: g.said }, env)
  return out
})

/** Every rule in the order of the screens, the ready ones in the words of this language; `bar` — the second it began to work, 0 — from the start: the one list for the views, the labels and the counts. */
export async function allRules(caller, lang, env) {
  const g = await readGroups(caller, env), w = groupWords(lang), start = (await readBox(caller, env))?.consentAt ?? 0, { chat, gone, at } = g.offers
  return [{ id: 'asked', fixed: true, ready: true, ...w.asked, chat: g.asked.chat, at: start, bar: 0 }, ...(gone ? [] : [{ id: 'offers', fixed: false, ready: true, ...w.offers, chat, at: at ?? start, bar: at ?? 0 }]), ...g.own.map((r) => ({ ...r, fixed: false, ready: false, bar: r.at }))]
}
/** From which second the letters of each rule count as unread: later than the rule and than the first pass. A ready rule was there from the start: its `at` moves when the box is named again, its bar does not. */
export async function barsOf(caller, env) { const ended = (await readState(caller, env)).first?.ended ?? Infinity; return new Map((await allRules(caller, 'en', env)).map((r) => [r.id, Math.max(r.bar, ended)])) }
/** The correspondences that fit a rule. */
export const cardsOf = async (caller, id, env) => Object.values((await readThreads(caller, env)).cards).filter((c) => c.rules?.includes(id))
/** A rule as the screens show it. */
export async function ruleView(caller, id, lang, env) {
  const r = (await allRules(caller, lang, env)).find((x) => x.id === id)
  if (!r) return undefined
  const row = { id, fixed: r.fixed, ready: r.ready, name: r.name, text: r.text, label: { ...r.label }, chat: r.chat }
  if (id === 'offers') return { ...row, letters: (await offersOf(caller, env)).length, ...await offersBrief(caller, env), at: r.at }
  const cards = await cardsOf(caller, id, env), letters = cards.reduce((n, c) => n + c.mails.filter((x) => !x.me).length, 0)
  return { ...row, letters, unread: countUnread(cards, (await barsOf(caller, env)).get(id)), at: r.at }
}
export const rulesView = async (caller, lang, env) => Promise.all((await allRules(caller, lang, env)).map((r) => ruleView(caller, r.id, lang, env)))

/** The cards a rule is held against, the freshest first: who wrote is known, and it is no spam. A mailing names nobody on its card: its sender comes from `sendersOf`. */
export const cardsForRules = async (caller, env) => Object.values((await readThreads(caller, env)).cards).filter((c) => c.who && !c.code && !lastOf(c).spam).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))

/** The rows of the cards by number, for the pack `mail-rule`. @param {any[]} cards each as `ofCard` of lock.mjs gives it */
export async function rowsOf(caller, cards, zone, env) {
  const names = Object.fromEntries((await topicsOf(caller, env)).map((t) => [t.id, t.own ? t.name : t.id]))
  return cards.map((c, i) => { const t = timeIn(c.at, zone); return `[${i + 1}] | ${oneLine(c.from.name, 60)} | ${oneLine(c.from.address, 80)} | ${t.day} ${t.hour} | ${oneLine(names[c.topic], 40) || 'not sorted'} | ${oneLine(c.subject, 90)}` })
}
const today = (at, zone) => { const t = timeIn(at, zone); return `Today: ${t.day}, ${new Date(`${t.day}T00:00:00Z`).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' })}, ${t.hour}` }
const describe = (r) => `name «${r.name}»; letters «${r.letters}»; text «${r.text}»; label «${r.label.name}», ${r.label.color}`

/** @param {{ text?: string, lang: string, zone: string }} q @param {any[]} cards as in `rowsOf` @param {{ at: number, taken: { name: string, color: string }[], before?: Draft | null, kept?: Own | null }} o */
export async function ruleInput(caller, q, cards, { at, taken, before = null, kept = null }, env) {
  const fits = before ? cards.flatMap((c, i) => (before.fits.includes(c.id) ? [i + 1] : [])) : []
  return [
    today(at, q.zone), `Answer in: ${languageName(q.lang)}`, `Labels taken: ${taken.map((l) => `${l.name} (${l.color})`).join(', ')}`, ...(before ? [`Stood before: ${describe(before)}; fits ${fits.join(', ') || 'none'}`] : []),
    kept ? `Kept rule: ${describe(kept)}` : `They say: ${oneLine(q.text, TEXT_MAX)}`, `Letters ${cards.length}:`, ...await rowsOf(caller, cards, q.zone, env), '=== END ===',
  ].join('\n')
}
/** The numbers the model named, as cards; one that is not in the list is dropped. */
export const fitsOf = (decision, cards) => { const n = new Set(Array.isArray(decision?.fits) ? decision.fits : []); return cards.filter((_, i) => n.has(i + 1)) }

/** What the model understood, held to what a rule may be. `open` — the words name no letters, `unclear` is the question. */
export function understood(d, cards, { taken, lang }) {
  const question = oneLine(d?.unclear, 200), said = lang === 'ru' && question && !/[а-яё]/i.test(question) ? '' : question, w = groupWords(lang)
  const name = oneLine(d?.name, 40), letters = oneLine(d?.letters, 80), text = oneLine(d?.text, 200), label = labelName(d?.label) || labelName(name)
  if (question || !name || !letters || !text || !label) return { unclear: said || w.which }
  const color = COLORS.includes(d.color) ? d.color : COLORS.find((c) => !taken.some((l) => l.color === c)) ?? 'grey'
  return { name, letters, text, label: { name: label, color }, people: d.people === true, fits: fitsOf(d, cards).filter((c) => !ordersRule(`${c.who}\n${c.line ?? ''}`, [label, name])) }
}

const shown = async (caller, d, lang, env) => { const { cards } = await readThreads(caller, env, { ids: d.fits }), faces = await facesByCard(caller, env), list = d.fits.map((id) => cards[id]).filter(Boolean).sort((a, b) => b.at - a.at); return { count: list.length, list: (await cardsOut(caller, list.slice(0, LISTED), lang, env)).map((c) => ({ ...c, ...(c.who ? {} : faces.get(c.id)) })) } }
const draftBody = async (caller, d, lang, env, unclear) => ({ status: 200, body: { ok: true, draft: { id: d.id, name: d.name, letters: d.letters, text: d.text, label: d.label, chat: true }, fits: await shown(caller, d, lang, env), ...(unclear ? { unclear } : {}) } })

/** The person's words → how they were understood. One thought; nothing but the draft is written. @param {{ text: string, draft?: string, lang: string, zone: string, model?: unknown, effort?: unknown }} q */
export async function draftRule(caller, q, env, { at = now(), ask } = {}) {
  const g = await readGroups(caller, env), before = q.draft ? g.drafts.find((d) => d.id === q.draft) ?? null : null
  if (q.draft && !before) return refuse(422, 'bad_input', q.lang, 'draft')
  if (g.own.length >= OWN_MAX) return refuse(409, 'rules_full', q.lang)
  const senders = await sendersOf(caller, env), cards = [...(await cardsForRules(caller, env)).slice(0, SHOWN - senders.length), ...senders], taken = (await allRules(caller, q.lang, env)).map((r) => r.label)
  const a = await think({ letters: cards.map((c) => ofCard(c)), build: (l) => ruleInput(caller, q, l, { at, taken, before }, env) }, { ask, env, pack: PACK_RULE, model: q.model, effort: q.effort, timeout: 90_000 })
  if (a.wait) return waitOf(a, q.lang)
  const u = understood(a.decision, cards, { taken, lang: q.lang }), id = before?.id ?? randomBytes(6).toString('hex')
  // a question: a draft that was understood stays as it was; of a new one the words are remembered, for the answer will not repeat them
  const next = 'unclear' in u ? (before && !before.open ? before : { id, name: '', letters: '', text: oneLine([before?.text, q.text].filter(Boolean).join('. '), 200), label: { name: '', color: 'grey' }, people: false, fits: [], seen: {}, open: true }) : { id, name: u.name, letters: u.letters, text: u.text, label: u.label, people: u.people, fits: u.fits.map((c) => c.id), seen: Object.fromEntries(cards.map((c) => [c.id, lastOf(c).m])) }
  await changeGroups(caller, (x) => { x.drafts = [...x.drafts.filter((d) => d.id !== id), { ...next, until: now() + DRAFT_LIVES }].slice(-OWN_MAX) }, env)
  return await draftBody(caller, next, q.lang, env, u.unclear)
}

/** «Сохранить правило»: it works from now. The same word said twice gives the same rule. */
export async function keepRule(caller, { keep, chat = true }, lang, env) {
  const g = await readGroups(caller, env), had = g.own.find((r) => r.from === keep), d = g.drafts.find((x) => x.id === keep)
  if (had) return { status: 200, body: { ok: true, rule: await ruleView(caller, had.id, lang, env) } }
  if (!d || d.open) return refuse(422, 'bad_input', lang, 'keep')
  if (g.own.length >= OWN_MAX) return refuse(409, 'rules_full', lang)
  const { cards } = await readThreads(caller, env), faces = await facesByCard(caller, env), id = `r${g.last + 1}`, who = d.people ? [...new Set(d.fits.map((k) => cards[k]?.address ?? faces.get(k)?.address).filter(Boolean))] : [], { fits, left } = await atKeep(caller, d, who, env)
  // the cards first: a stop between the two leaves them a rule that is not there, and that is nothing; the rule first — it would stand without its letters for good
  await changeThreads(caller, (t) => { for (const k of fits) if (t.cards[k]) t.cards[k].rules = [...new Set([...(t.cards[k].rules ?? []), id])] }, env, { ids: fits })
  await changeGroups(caller, (x) => {
    x.last = g.last + 1
    x.own.push({ id, name: d.name, letters: d.letters, text: d.text, label: d.label, people: d.people, who, chat, at: now(), from: d.id, ...(left.length ? { left } : {}) })
    x.drafts = x.drafts.filter((y) => y.id !== d.id)
  }, env)
  return { status: 200, body: { ok: true, rule: await ruleView(caller, id, lang, env) } }
}

export async function switchRule(caller, { id, chat }, lang, env) {
  const known = id === 'asked' || id === 'offers' || (await readGroups(caller, env)).own.some((r) => r.id === id)
  if (!known) return refuse(422, 'bad_input', lang, 'id')
  await changeGroups(caller, (g) => {
    // deleted and wanted again: it begins anew, from this second and empty
    if (id === 'offers') g.offers = { chat, ...(chat ? { set: g.offers.chat ? g.offers.set : now() } : {}), ...(g.offers.gone ? { at: now() } : g.offers.at ? { at: g.offers.at } : {}) }
    else (id === 'asked' ? g.asked : g.own.find((r) => r.id === id)).chat = chat
  }, env)
  return { status: 200, body: { ok: true, rule: await ruleView(caller, id, lang, env) } }
}

/** The letters stay where they are; the label goes at the next look, for no card wants it any more. */
export async function dropRule(caller, id, lang, env) {
  if (id === 'asked') return refuse(409, 'fixed', lang)
  if (!(await allRules(caller, lang, env)).some((r) => r.id === id)) return refuse(422, 'bad_input', lang, 'id')
  await changeGroups(caller, (g) => { if (id === 'offers') g.offers = { chat: false, gone: true }; else g.own = g.own.filter((r) => r.id !== id); if (g.said) delete g.said[id] }, env)
  if (id === 'offers') await forgetOffers(caller, env)
  await changeThreads(caller, (t) => { for (const c of Object.values(t.cards)) if (c.rules?.includes(id)) c.rules = c.rules.filter((x) => x !== id) }, env)
  return { status: 200, body: { ok: true } }
}
