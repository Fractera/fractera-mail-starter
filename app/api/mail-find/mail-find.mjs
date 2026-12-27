// The work of the door POST /api/mail-find (step 10.7): looking back. The letters of these talks and of these addresses that stand in the base, as records and never with their words: no line to the mail server, no model.
// So a box that is off, on hold or without its password answers too. `about` is looked for by meaning (step 9.9) and stands after what the talks and addresses gave, the nearest first; `meaning: false` — nobody looked: the store of vectors is silent.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { isName, numberIn } from '../../../lib/mail/names.mjs'
import { dayStart } from '../../../lib/mail/read.mjs'
import { nearest } from '../../../lib/mail/meaning.mjs'
import { lookAt, lookBack, now, readBox } from '../../../lib/mail/store.mjs'
import { recordOf } from '../../../lib/mail/tell.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const MOST = 50, ADDRESS = /^[^\s@<>"]+@[^\s@<>"]+$/
const isList = (v, ok) => Array.isArray(v) && v.length <= MOST && v.every((x) => typeof x === 'string' && ok(x))

async function work(input, caller, { env = process.env } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), no = (what) => refuse(422, 'bad_input', lang, what)
  if (!box) return refuse(404, 'no_box', lang)
  const { threads = [], addresses = [], about, until = now(), limit = MOST } = input ?? {}
  if (!isList(threads, isName)) return no('threads')
  if (!isList(addresses, (a) => ADDRESS.test(a))) return no('addresses')
  if (about !== undefined && (typeof about !== 'string' || !about.trim() || about.length > 500)) return no('about')
  if (!Number.isInteger(until) || until < 0) return no('until')
  if (!Number.isInteger(limit) || limit < 1 || limit > MOST) return no('limit')
  if (!threads.length && !addresses.length && about === undefined) return no('threads, addresses, about')
  const of = { caller: me, box: box.id }, beside = threads.length || addresses.length, { letters, more } = beside ? await lookBack(of, { threads: threads.map((t) => numberIn(box.id, t)).filter(Boolean), addresses: addresses.map((a) => a.toLowerCase()), until, most: limit }, env) : { letters: [], more: false }
  const near = about === undefined ? null : await nearest(of, about, env), had = new Set(letters.map((r) => r.letter)), found = near ? await lookAt(of, near.filter((n) => !had.has(n)), until, env) : [], room = limit - letters.length
  return { status: 200, body: { ok: true, letters: [...letters, ...found.slice(0, room)].map((r) => recordOf(r, box, me, lang)), since: Math.floor(dayStart(box.since).getTime() / 1000), more: beside ? more : found.length > room, meaning: near !== null } }
}
export const handle = door(work)
