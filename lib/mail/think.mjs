// ONE DOOR TO A MODEL (steps 2.4, 9.2): the core's door `POST /api/agents/decide` with a pack — a bare call, no tools, a form to fill in. 🔒 It takes letters and a builder, never a ready text: every letter bears the mark of the lock, or nothing
// is sent at all. Nobody else calls the core's door (`npm run check:mail-lock`). No words of a letter in a log.
import { coreUrlOf } from '../neighbour.mjs'
import { isLocked } from './lock.mjs'

/** @typedef {{ decision: any } | { wait: 'limit', until: number } | { wait: 'later' | 'unavailable', why?: 'pack' | 'busy' }} Said `until` in seconds */
/** `model` and `effort` go on as they came: the core's door knows the names itself. @returns {Promise<Said>} */
async function decide(input, { env = process.env, pack, model, effort, timeout = 200_000 } = {}) {
  const core = coreUrlOf(env), key = String(env.SETTINGS_SECRET ?? '').trim()
  if (!core || !key) return { wait: 'unavailable' }
  let r, b
  try {
    r = await fetch(`${core}/api/agents/decide`, { method: 'POST', headers: { 'X-Node-Key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ pack, input, ...(model !== undefined ? { model } : {}), ...(effort !== undefined ? { effort } : {}) }), signal: AbortSignal.timeout(timeout) })
    b = await r.json()
  } catch { return { wait: 'later', why: 'busy' } }
  if (r.ok && b?.ok && b.decision && typeof b.decision === 'object') return { decision: b.decision }
  if (b?.reason === 'limit') return { wait: 'limit', until: Math.ceil((Number(b.until) || Date.now() + 1_800_000) / 1000) }
  if (['walled', 'no-account'].includes(b?.reason)) return { wait: 'unavailable' }
  if (r.status === 503) return { wait: 'later', why: 'busy' }
  console.warn(`[mail] the core did not take the pack ${pack}: HTTP ${r.status} ${String(b?.reason ?? '').slice(0, 60)}`)
  return { wait: 'unavailable', ...(b?.reason === 'pack' ? { why: 'pack' } : {}) }
}

/**
 * One thought. `build` is given the letters it asked for and nothing else of them; what it says beside them is the person's own words and what code knows.
 * @param {{ letters: any[], build: (letters: any[]) => string | Promise<string> }} what no letters — the person's words alone
 * @param {{ env?: NodeJS.ProcessEnv, pack?: string, model?: unknown, effort?: unknown, timeout?: number, ask?: typeof decide }} [o] `ask` — the tests' own thought in place of the core's door @returns {Promise<Said>}
 */
export async function think({ letters, build }, { ask = decide, ...o } = {}) {
  if (!Array.isArray(letters) || typeof build !== 'function') throw new Error('a thought takes letters and a builder')
  if (!letters.every(isLocked)) throw new Error('a letter without the mark of the lock goes to no model')
  return ask(await build(letters), o)
}
