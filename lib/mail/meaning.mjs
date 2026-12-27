// LOOKING BACK BY MEANING (step 9.9): one vector for each living letter in the node's own store of vectors (`REMOTE_DATA_URL/vectors`, this element's key, no model of a provider, counted on this computer). What is given there is the text of the letter's
// RECORD, put together by code, never a word of the letter beyond it; a letter the lock closed, junk and the spam have none. The debt is an empty `vector_at`: the store is silent, and the next look pays.
// 🔒 A vector is erased with its row. The row goes first and leaves its name in `mail_gone`, so a store that was silent then forgets it later; the search is held against the rows, so a letter that is gone is not found meanwhile.
// 🔒 `vector_at` 0 stands before the vector is sent: a power cut between the two leaves a row that knows it may have one.
import { storeHeaders } from '../fractera/store-key.mjs'
import { nameOf } from './names.mjs'
import { dropGone, goneVectors, inTurn, letters, now, readBox, setLetters, vectorsOwed } from './store.mjs'
import { recordOf } from './tell.mjs'

/**
 * WHAT IS A FIND: nearer than `NEAR`; or nearer than `NEAR_BY_WORDS`, when `WORDS` words of what is looked for stand in the letter's `about` or `gist` (all of them, when it has fewer): the name of a firm and a second sentence blur a record
 * that is called just as the matter. The three stand here alone. Measured on 99 made-up records against 30 titles, three sets (`npm run test:mail-meaning -- --real`): 42 right ones of 73 and 3 wrong of 917; the lower one from 0.10 to 0.25 gives the
 * same. A stranger's letter in a matter is worse than one that is missed: the caller offers all that was found in one question.
 */
export const NEAR = 0.5, NEAR_BY_WORDS = 0.2, WORDS = 2
/** The words of a text: four letters and more, by their first five. No list of words, no language. */
const stems = (s) => new Set((String(s ?? '').normalize('NFC').toLowerCase().match(/\p{L}+/gu) ?? []).filter((w) => w.length > 3).map((w) => w.slice(0, 5)))
/** @param {string} about what is looked for @param {{ about: string | null, gist: string | null }} l */
export function isNear(about, score, l) {
  if (score >= NEAR) return true
  const asked = stems(about), has = stems(`${l.about ?? ''} ${l.gist ?? ''}`), shared = [...asked].filter((w) => has.has(w)).length
  return score >= NEAR_BY_WORDS && shared > 0 && shared >= Math.min(WORDS, asked.size)
}
/** A look pays so many, the newest first: about ten seconds. */
const MOST = 300, PART = 20, AT_ONCE = 4, FOUND = 200, SEEN = 500, WAIT = 15_000
const idOf = (name) => `mail-${name}`, shelfOf = (box) => `mail-${box}`

/** @returns {Promise<{ ok: boolean, status: number, body: any } | null>} null — the store is silent: nothing was said of the letter */
async function call(method, path, body, env) {
  const url = String(env.REMOTE_DATA_URL ?? '').trim().replace(/\/+$/, ''), headers = storeHeaders(env)
  if (!url || !Object.keys(headers).length) return null
  try {
    const r = await fetch(`${url}/vectors${path}`, { method, headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(WAIT) }), said = await r.json()
    return r.status >= 500 || [401, 403, 408, 429].includes(r.status) ? null : { ok: r.ok, status: r.status, body: said }
  } catch { return null }
}
/** Several at once; the first silence ends it. @returns {Promise<any[]>} those that were heard */
async function several(list, one) {
  const left = [...list], done = []
  let silent = false
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (left.length && !silent) { const x = left.shift(); if (await one(x)) done.push(x); else silent = true } }))
  return done
}

/** The vectors whose letters are gone. @returns {Promise<boolean>} false — the store is silent */
async function erase(env) {
  for (let list; (list = await goneVectors(FOUND, env)).length;) {
    const done = await several(list, (name) => call('DELETE', `/${encodeURIComponent(idOf(name))}`, null, env))
    if (done.length) await dropGone(done, env)
    if (done.length < list.length) return false
  }
  return true
}
/** One after another in this server: a letter that came back must not lose its new vector to the erasing of the old one. */
export const eraseGone = (env = process.env) => inTurn('', 'vectors', env, () => erase(env))

/** What is owed: after `here`, before the labels. What was erased goes first, for a box that was connected again bears the same names. @param {{ env?: NodeJS.ProcessEnv, still?: () => Promise<void> }} [o] @returns {Promise<number>} how many were paid */
export const payVectors = (caller, { env = process.env, still = async () => {} } = {}) => inTurn('', 'vectors', env, async () => {
  const box = await readBox(caller, env), of = { caller, box: box.id }
  let paid = 0
  if (!await erase(env)) return paid
  while (paid < MOST) {
    const rows = await vectorsOwed(of, PART, env)
    if (!rows.length || !(await readBox(caller, env))?.on) return paid
    await still()
    await setLetters(of, ['vector_at'], rows.map((r) => ({ letter: r.letter, vector_at: 0 })), {}, env)
    const done = await several(rows, async (r) => {
      const { text, gist, about } = recordOf(r, box, caller, box.lang)
      if (!gist && !about) return true // who wrote, and nothing else: there is no meaning to look for
      const said = await call('POST', '', { id: idOf(nameOf(box.id, r.letter)), collection: shelfOf(box.id), text, refTable: 'letter', refId: r.letter }, env)
      if (said && !said.ok) console.warn(`[mail] the store of vectors did not take the letter ${r.letter}: HTTP ${said.status}`)
      return Boolean(said)
    })
    if (done.length) await setLetters(of, ['vector_at'], done.map((r) => ({ letter: r.letter, vector_at: now() })), { there: 'vector_at' }, env)
    paid += done.length
    if (done.length < rows.length) return paid
  }
  return paid
})

/** The numbers of the letters near these words, the nearest first; null — nobody looked: the store is silent, or it knows nothing yet of letters that lie here. @param {{ caller: string, box: string }} of @returns {Promise<string[] | null>} */
export async function nearest(of, about, env = process.env) {
  const said = await call('POST', '/search', { collection: shelfOf(of.box), query: about, k: SEEN }, env)
  if (!said?.ok || !Array.isArray(said.body?.results)) return null
  const some = said.body.results.filter((r) => r.score >= NEAR_BY_WORDS).sort((a, b) => b.score - a.score), rows = new Map(some.length ? (await letters(of, { letters: some.map((r) => String(r.refId)) }, env)).map((r) => [r.letter, r]) : [])
  const near = some.filter((r) => { const l = rows.get(String(r.refId)); return l && isNear(about, r.score, l) }).slice(0, FOUND).map((r) => String(r.refId))
  return near.length || !(await vectorsOwed(of, 1, env)).length ? near : null
}
