// THE SAME LABELS IN GMAIL: a topic, a state and every rule that fits (steps 2.5, 6.3; X-GM-LABELS — developers.google.com/workspace/gmail/imap/imap-extensions). A label stands on a letter, so every letter of a talk gets them all; letters in the spam
// get none, Google says nothing about labels there. 🔒 Only labels under ONE parent of ours are ever added, changed or removed, and each is written down BEFORE it is made. A parent of that name that was
// there before us is the person's: we take another name. No letter is moved, read, archived or deleted: a label goes by DELETE of the label, which in Gmail is no letter.
import { allRules } from './groups.mjs'
import { readBox, readLabels, writeLabels } from './store.mjs'
import { topicsOf } from './sort.mjs'
import { changeThreads, readThreads } from './threads.mjs'
import { wordsOf } from './words.mjs'

const MANY = 200
const clean = (name) => String(name).replace(/[/\\*%"|<>\u0000-\u001f]+/g, ' ').trim()
const paths = async (client) => new Set((await client.list()).map((f) => f.path))
/** The label as it is spelled in the box already: Gmail does not tell «дом» from «Дом». */
const spelled = (there, path) => { const low = path.toLowerCase(); return there.has(path) ? path : [...there].find((x) => x.toLowerCase() === low) ?? path }
/** What of `a` is not in `b`, whatever the capitals. */
const without = (a, b) => { const low = b.map((x) => x.toLowerCase()); return a.filter((x) => !low.includes(x.toLowerCase())) }
const inTurn = function* (list, n) { for (let i = 0; i < list.length; i += n) yield list.slice(i, i + n) }

/** Puts what is missing, takes what changed. → how many letters were touched */
export async function putLabels(caller, client, folder, { env, cut = () => {} } = {}) {
  const box = await readBox(caller, env), w = wordsOf(box.lang), spelling = new Map()
  // one name — one label, spelled as it is met first — a rule may be called like a topic, a state or another rule
  const one = (name) => { const k = name.toLowerCase(); if (!spelling.has(k)) spelling.set(k, name); return spelling.get(k) }
  const names = Object.fromEntries((await topicsOf(caller, env)).map((t) => [t.id, one(clean(t.own ? t.name : w.topics[t.id]))])), states = Object.fromEntries(Object.entries(w.states).map(([k, v]) => [k, one(v)]))
  const rules = Object.fromEntries((await allRules(caller, box.lang, env)).map((r) => [r.id, one(clean(r.label.name))])), wants = new Map()
  for (const c of Object.values((await readThreads(caller, env)).cards)) {
    const l = [...new Set([names[c.topic], states[c.state], ...(c.rules ?? []).map((id) => rules[id])].filter(Boolean))].join('|')
    // a card that waits for its answer keeps what it had
    if (!c.todo && l) for (const x of c.mails) if (x.f === folder && !x.spam && (x.l ?? '') !== l) { const k = `${x.l ?? ''}>${l}`; wants.set(k, [...(wants.get(k) ?? []), { id: c.id, m: x.m, u: x.u }]) }
  }
  if (!wants.size) return 0
  let there = await paths(client), ours = await readLabels(caller, env)
  if (!ours) {
    let parent = w.parent, n = 1
    const taken = (p) => [...there].some((x) => x.toLowerCase() === p.toLowerCase() || x.toLowerCase().startsWith(`${p.toLowerCase()}/`))
    while (taken(parent)) parent = `${w.parent} ${++n}`
    ours = { parent, made: [] }
    await writeLabels(caller, ours, env)
  }
  // one that stands there already keeps its spelling; if we did not make it, it is the person's: our letters get it, and it is never written down as ours
  const pathOf = (name) => spelled(there, `${ours.parent}/${name}`)
  const make = async (path) => {
    if (there.has(path)) return
    if (!ours.made.includes(path)) { ours.made.push(path); await writeLabels(caller, ours, env) }
    await client.mailboxCreate(path)
    there.add(path)
  }
  await make(ours.parent)
  let touched = 0
  const lock = await client.getMailboxLock(folder)
  try {
    for (const [k, list] of wants) {
      const [had, want] = k.split('>').map((x) => x.split('|').filter(Boolean)), add = without(want, had), gone = without(had, want)
      for (const name of add) await make(pathOf(name))
      for (const part of inTurn(list, MANY)) {
        const range = part.map((x) => x.u).join(',')
        if (add.length) await client.messageFlagsAdd(range, add.map(pathOf), { uid: true, useLabels: true })
        if (gone.length) await client.messageFlagsRemove(range, gone.map(pathOf), { uid: true, useLabels: true })
        cut('after a label')
        await changeThreads(caller, (t) => { for (const x of part) { const mail = t.cards[x.id]?.mails.find((y) => y.m === x.m); if (mail) mail.l = want.join('|') } }, env, { ids: [...new Set(part.map((x) => x.id))] })
        touched += part.length
      }
    }
  } finally { lock.release() }
  return touched
}

/** Takes away every label of ours and nothing else. A label the person made under our parent stays, and the parent with it. */
export async function takeLabels(caller, client, folder, { env } = {}) {
  const ours = await readLabels(caller, env)
  if (!ours) return 0
  const mails = Object.values((await readThreads(caller, env)).cards).flatMap((c) => c.mails.filter((x) => x.l && x.f === folder)), byLabels = Map.groupBy(mails, (x) => x.l), there = await paths(client)
  const lock = await client.getMailboxLock(folder)
  try {
    for (const [l, list] of byLabels) for (const part of inTurn(list, MANY)) await client.messageFlagsRemove(part.map((x) => x.u).join(','), l.split('|').map((n) => spelled(there, `${ours.parent}/${n}`)), { uid: true, useLabels: true })
  } finally { lock.release() }
  const foreign = [...there].some((p) => p.startsWith(`${ours.parent}/`) && !ours.made.includes(p))
  for (const p of [...ours.made].sort((a, b) => b.length - a.length)) if (there.has(p) && !(p === ours.parent && foreign)) await client.mailboxDelete(p)
  await changeThreads(caller, (t) => { for (const c of Object.values(t.cards)) for (const x of c.mails) delete x.l }, env)
  await writeLabels(caller, null, env)
  return mails.length
}
