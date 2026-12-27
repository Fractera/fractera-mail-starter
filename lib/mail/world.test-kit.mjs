// The common part of the mail's tests: a caller with a made-up Gmail, its doors, and a look that can be cut like the power.
import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { baseOffice } from './base.test-server.mjs'
import { handle as closedDoor } from '../../app/api/mail-closed/mail-closed.mjs'
import { handle as threadsDoor } from '../../app/api/mail-threads/mail-threads.mjs'
import { handle as topicsDoor } from '../../app/api/mail-topics/mail-topics.mjs'
import { handle as dayDoor } from '../../app/api/mail-day/mail-day.mjs'
import { handle as askDoor } from '../../app/api/mail-ask/mail-ask.mjs'
import { handle as draftDoor } from '../../app/api/mail-draft/mail-draft.mjs'
import { handle as findDoor } from '../../app/api/mail-find/mail-find.mjs'
import { handle as letterDoor } from '../../app/api/mail-letter/mail-letter.mjs'
import { handle as askedDoor } from '../../app/api/mail-asked/mail-asked.mjs'
import { handle as rulesDoor } from '../../app/api/mail-rules/mail-rules.mjs'
import { handle as groupDoor } from '../../app/api/mail-group/mail-group.mjs'
import { handle as settingsDoor } from '../../app/api/mail-settings/mail-settings.mjs'
import { handle as mailboxDoor, state } from '../../app/api/mailbox/mailbox.mjs'
import { lookNow } from './look.mjs'
import { HQ, OWN, plainAnswer, plainGate, plainOffers, postOffice, thinker, world } from './office.test-server.mjs'
import { boxOf, nameOf } from './names.mjs'
import { countOwed, offerRows, readPhrase, setHold } from './store.mjs'
import { lastOf, readThreads } from './threads.mjs'

/** The name of a talk of the made-up mailbox by its number. */
export const g = (n, caller = HQ.id) => nameOf(boxOf(caller, OWN), n)

const still = () => {}
const open = []
export async function person({ box = {}, answer = (input) => plainAnswer(input), think = () => ({}), write = () => ({}), rule = () => ({}), offers = (input) => plainOffers(input), gate = (input) => plainGate(input), account = 'personal', hold = false, base: given = null } = {}) {
  const post = await postOffice(box), mind = await thinker((...a) => p.answer(...a), (...a) => p.think(...a), (...a) => p.write(...a), (...a) => p.rule(...a), (...a) => p.offers(...a), (...a) => p.gate(...a)), base = given ?? await baseOffice(), w = world({ core: mind.url, base, ...(box.gmail === false ? { password: post.state.password } : {}) })
  const p = {
    // what the caller's door was told; `take(body)` answers for it
    told: [], take: () => 'end', tell: async (caller, body) => { p.told.push(structuredClone(body)); return p.take(body, caller) },
    // the caller's door of the letters: `heard` — what it was told, `whose(body)` answers for it; by default an older caller that has no such door (step 10.5)
    heard: [], whose: () => ({ none: true }), hand: async (caller, body) => { p.heard.push(structuredClone(body)); return p.whose(body, caller) },
    base, post, mind, answer, think, write, rule, offers, gate, env: w.env, dir: w.dir, vault: w.vault,
    home: async () => ({ imap: { host: '127.0.0.1', port: post.port, secure: false }, ...(post.smtpPort ? { smtp: { host: '127.0.0.1', port: post.smtpPort, secure: false } } : {}), provider: box.gmail === false ? 'mail.example' : 'Gmail', google: box.gmail !== false, account, passwordPage: null }),
    name: (o = {}) => mailboxDoor({ address: OWN, since: '2026-12-15', lang: 'ru', consent: true, ...o }, HQ, { env: w.env, home: p.home, look: still }).then(async (r) => { if (!hold) return r.body; await p.held(); return { ...r.body, ...await p.state() } }),
    /** A box is born without a pause; `person({ hold: true })` stands on it, as the one that came from a file does. */
    held: () => setHold({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, true, w.env), free: () => setHold({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, false, w.env),
    /** The door of the trial; nothing goes behind the answer: a test runs it itself. */
    trial: (input = {}, who = HQ) => groupDoor({ id: 'trial', lang: 'ru', ...input }, who, { method: ['begin', 'end', 'letter'].some((k) => k in input) ? 'POST' : 'GET', env: w.env, soon: still }),
    look: (deps = {}) => lookNow(HQ.id, { env: w.env, tell: p.tell, hand: p.hand, ...deps }),
    /** How many letters have no record yet. */
    owed: () => countOwed({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, 'sorted_at', w.env),
    /** Looks until none is owed: the router reads 60 letters a look (step 9.4). */
    looks: async (deps) => { for (let i = 0; i < 9; i++) { await p.look(deps); if (!await p.owed()) return i + 1 } throw new Error(`${await p.owed()} letters are still owed`) },
    state: (who = HQ) => state(who, 'ru', { env: w.env }).then((r) => r.body),
    topics: (input, method = 'GET', who = HQ) => topicsDoor(input, who, { method, env: w.env }).then((r) => r.body),
    list: (input = {}, who = HQ) => threadsDoor(input, who, { env: w.env }).then((r) => r.body),
    day: (input = {}, who = HQ) => dayDoor({ zone: 'Europe/Lisbon', lang: 'ru', ...input }, who, { env: w.env, at: p.now }).then((r) => r.body),
    /** One letter by its name; `{ talk: '1' }` — with the talk around it. */
    letter: (id, more = {}, who = HQ) => letterDoor({ id, lang: 'ru', ...more }, who, { env: w.env }),
    /** The name of the last letter of a talk; no card — the number is a letter's own. */
    last: async (id) => { const c = (await readThreads(HQ.id, w.env, { ids: [g(id)] })).cards[g(id)]; return c ? nameOf(boxOf(HQ.id, OWN), lastOf(c).n) : g(id) },
    /** The talk as a screen opens it: by its last letter. */
    open: async (id, who = HQ) => p.letter(await p.last(id), { talk: '1' }, who),
    find: (input, who = HQ) => findDoor({ lang: 'ru', ...input }, who, { env: w.env }),
    ask: (text, more = {}, who = HQ) => askDoor({ text, lang: 'ru', zone: 'Europe/Lisbon', ...more }, who, { env: w.env, at: p.now, look: still }),
    draft: (id, words, more = {}, who = HQ) => draftDoor({ id: /^\d+$/.test(id) ? g(id) : id, words, lang: 'ru', zone: 'Europe/Lisbon', ...more }, who, { env: w.env, at: p.now }),
    /** The door of the rules; `rules('GET')` — the list. */
    rules: (input, method = 'POST', who = HQ) => rulesDoor(input === 'GET' ? { lang: 'ru' } : { lang: 'ru', zone: 'Europe/Lisbon', ...input }, who, { method: input === 'GET' ? 'GET' : method, env: w.env, at: p.now, look: still }),
    /** The door of one group; `seen(id)` — the person has opened it. */
    group: (id, more = {}, who = HQ) => groupDoor({ id, lang: 'ru', ...more }, who, { env: w.env }),
    /** «offers» asked again until its words have come, as the caller does. */
    ads: async () => { for (let i = 0; ; i++) { const { body } = await p.group('offers'); if (!body.reading || i > 200) return body; await new Promise((ok) => setImmediate(() => setTimeout(ok, 10))) } },
    seen: (id, more = {}, who = HQ) => groupDoor({ id, seen: true, ...more }, who, { method: 'POST', env: w.env }),
    asked: (input, who = HQ) => askedDoor({ lang: 'ru', how: 'form', at: p.now ?? Math.floor(Date.now() / 1000), ...input }, who, { env: w.env }),
    fix: (input, who = HQ) => threadsDoor(input, who, { method: 'POST', env: w.env, look: still }).then((r) => r.body),
    shut: (input, method = 'POST') => closedDoor(input, HQ, { method, env: w.env }).then((r) => r.body),
    set: (input) => settingsDoor(input, HQ, { env: w.env, look: still }).then((r) => r.body),
    cards: async () => Object.values((await readThreads(HQ.id, w.env)).cards),
    /** Everything that is kept, as one text. */
    kept: () => JSON.stringify(base.picture()),
    /** What is kept of the mailings: rows, the phrase, the hour before which nothing is asked. */
    offersKept: async () => { const of = { caller: HQ.id, box: boxOf(HQ.id, OWN) }; return { rows: (await offerRows(of, w.env)).map((r) => ({ m: r.mid, n: r.letter, at: r.at, ...r.offer })), phrase: null, ...await readPhrase(HQ.id, w.env) } },
    end: async () => { await post.close(); await mind.close(); await base.close(); rmSync(w.dir, { recursive: true, force: true }) },
  }
  open.push(p)
  return p
}
export const endAll = async () => { for (const p of open) await p.end() }
/** The power goes off at the n-th passage of this place. */
export const cutAt = (where, n = 1) => (w) => { if (w === where && --n === 0) throw new Error('the power went off') }

let done = 0
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null
export async function test(name, run) { if (only && !name.includes(only)) return; await run(); console.log(`ok   ${++done} ${name}`) }

/** The names inside a value, lists by their first member: two answers of one shape have the same. */
const shape = (v, at = '') => (Array.isArray(v) ? (v.length ? shape(v[0], `${at}[]`) : []) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [`${at}.${k}`, ...shape(x, `${at}.${k}`)]) : []).sort()
export const same = (live, example, free = []) => { const a = shape(live), b = shape(example), odd = [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))].filter((x) => !free.some((f) => x.startsWith(f))); assert.deepEqual(odd, []) }
