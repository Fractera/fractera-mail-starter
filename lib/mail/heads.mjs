// THE TWO THOUGHTS OF THE SORTING, HOW THEY ARE ASKED AND WHAT IS MADE OF THEIR WORD (steps 9.4, 9.6): the entry (`mail-gate`), the router (`mail-route`). One place for the daily order (sort.mjs) and for the trial (trial.mjs): a trial that judged
// letters by a copy of the rules would try the copy. Nothing is written here: `write` and `put` of whoever asks do it, at once after each answer, so a stop asks nobody twice.
import { gateSaid, routeSaid } from './answers.mjs'
import { openAsked } from './asked.mjs'
import { offerOf } from './fit.mjs'
import { fitHead, GATE, GATE_MOST, gateInput, headLines, howMany, ROUTE, ROUTE_MOST, routeInput } from './inputs.mjs'
import { clean, hasMore } from './lock.mjs'
import { now } from './store.mjs'
import { think } from './think.mjs'

export const day = (at) => { const d = new Date(at * 1000), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
/** Whose letter it is, as a card says it. */
export const faceOf = (r, l) => (r.mine ? { who: l.to?.name ?? l.to?.address ?? r.sent_to[0] ?? null, address: l.to?.address ?? r.sent_to[0] ?? null } : { who: l.from.name ?? l.from.address, address: l.from.address })
export const subjectOf = (l) => l.subject.replace(/\s+/g, ' ').trim().slice(0, 90) || null
/** A closed letter waits for the person when a day, a sum or a question stands beside the secret. */
export const isOther = (r, l) => !r.mine && (l.access ? l.other === true : hasMore(l))
/** The entry's word against what is known without it. 🔒 A secret is heard always; junk is not, of a letter of a matter, one that answers what the person asked elsewhere, or one whose sender they pinned; `theirs` — they pinned it as junk themselves. @returns {'access' | 'junk' | 'letter'} */
export const enters = (a, { pin, rules, our }) => {
  const theirs = pin?.topic === 'mailings' && pin.state === 'noise' && !our, held = our || rules.includes('asked') || Boolean(pin?.topic || pin?.state)
  return a?.secret ? 'access' : theirs || (a?.kind === 'junk' && a.sure && !held) ? 'junk' : 'letter'
}
/** Where the router's word puts a letter, the person's own word above it. */
export const placeOf = (g, { pin, rules, our, mine }) => {
  const topic = pin?.topic ?? g.topic, state = mine ? 'wait_them' : pin?.state ?? ((our || rules.includes('asked')) && g.state === 'noise' ? 'know' : g.state)
  return { topic, state, junk: topic === 'mailings' && state === 'noise' && !our }
}

/** @param {{ ask?: any, env?: NodeJS.ProcessEnv, still?: () => Promise<void>, cut?: (where: string) => void }} o @returns `wait` — why nobody is asked any more: the limit, a silent core */
export function heads({ ask, env, still = async () => {}, cut = () => {} }) {
  const h = { wait: null }
  const call = async (pack, list, build, check) => { await still(); const said = await think({ letters: list.map((x) => x.letter), build }, { ask, env, pack }); if (said.wait) { h.wait = said; return null } cut('after the answer'); return check(said.decision, list.map((x) => x.letter)) }
  /** One call; what it did not name, or named twice, is asked once more alone. `put(rows, answers)` writes at once, so a stop asks nobody twice; its answer is null when the thought was silent both times. */
  const thought = async (pack, part, build, check, put) => {
    const one = (list) => call(pack, list, build, check), got = await one(part)
    if (!got) return
    const heard = part.filter((_, i) => got[i])
    if (heard.length) await put(heard, got.filter(Boolean))
    for (const x of part.filter((_, i) => !got[i])) { if (h.wait) return; const again = await one([x]); if (again) await put([x], again) }
  }
  const build = (list) => gateInput(list, { day: day(now()) }), isSure = (a) => a?.kind === 'junk' && a.sure

  /** Every letter of `hand` (it is emptied) goes through the entry. @param {any[]} hand each with its locked `letter` @param {(rows: any[], got: any[]) => Promise<void>} write */
  h.entry = async (hand, write) => {
    // 🔒 junk is said twice (packs.json, version 2): the entry errs by chance, so what it calls junk is asked once more, among itself, the last first. Until both have spoken nothing is written of it: a stop between them, and it is asked from the beginning
    const put = async (rows, got) => {
      const twice = rows.map((x, j) => ({ x, a: got[j] })).filter(({ a }) => isSure(a)).reverse(), rest = rows.map((_, j) => j).filter((j) => !isSure(got[j]))
      if (rest.length) await write(rest.map((j) => rows[j]), rest.map((j) => got[j]))
      if (!twice.length || h.wait) return
      const again = await call(GATE, twice.map(({ x }) => x), build, gateSaid)
      if (again) await write(twice.map(({ x }) => x), twice.map(({ a }, j) => { const b = again[j]; return { kind: isSure(b) ? 'junk' : 'letter', sure: isSure(b), urgent: b?.urgent === true, secret: a.secret || b?.secret === true } }))
    }
    while (hand.length && !h.wait) await thought(GATE, hand.splice(0, howMany(hand.map((x) => x.letter), build, GATE_MOST)), build, gateSaid, put)
  }
  /** The next call of the router: as many letters of `hand` as go into one. `before(n)` — said before it is asked; `put(rows, answers, known)` — `known`: the open requests and the rules that stood in the input. */
  h.route = async (hand, { caller, box, topics, matters = [], before = async () => {} }, put) => {
    const open = await openAsked(caller, env), offer = await offerOf(caller, open, env), offered = offer.map((r) => r.id)
    const lines = { day: day(now()), lang: box.lang, ...headLines({ topics: topics.filter((t) => t.own), rules: offer.filter((r) => r.id !== 'asked'), asked: open.map((a) => ({ ...a, day: day(a.at) })), matters: matters.map((m) => ({ line: clean(m.line) })) }) }
    const part = hand.splice(0, howMany(hand.map((x) => x.letter), (list) => routeInput(list, lines), ROUTE_MOST))
    await before(part.length)
    await thought(ROUTE, part, (list) => routeInput(list, list.length === 1 ? fitHead(list, lines) : lines), (d, l) => routeSaid(d, l, { topics: topics.map((t) => t.id), lang: box.lang, offered, matters }), (rows, got) => put(rows, got, { open, offer, offered }))
  }
  return h
}
