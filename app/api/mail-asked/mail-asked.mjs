// The work of the door POST /api/mail-asked { key, how, host?, name?, address?, at, matter?, line? } (step 6.2): the caller tells what its person asked on a site, in a map or a messenger. A letter that answers
// it fits the first rule, «Ответы на мои запросы».
import { callerName } from '../../../lib/callers/callers.mjs'
import { answers, HOWS, KEPT, tellAsked } from '../../../lib/mail/asked.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { fitTold } from '../../../lib/mail/fit.mjs'
import { addressesOf } from '../../../lib/mail/letter.mjs'
import { now, readBox } from '../../../lib/mail/store.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const MOST = { name: 80, matter: 80, line: 150 }
const words = (v, n) => String(v).replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n)
/** A host as the caller has it, an address of a page too. */
const hostOf = (v) => { try { const { hostname } = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); return hostname.includes('.') ? hostname.toLowerCase() : null } catch { return null } }

async function work(input, caller, { env = process.env } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang)
  if (!box) return refuse(404, 'no_box', lang)
  const has = (k) => input?.[k] !== undefined && input[k] !== null && input[k] !== '', text = (k) => !has(k) || typeof input[k] === 'string'
  const host = has('host') && typeof input.host === 'string' ? hostOf(input.host.trim()) : null, address = has('address') && typeof input.address === 'string' ? addressesOf(input.address)[0] ?? null : null
  const wrong = typeof input?.key !== 'string' || !input.key.trim() || input.key.length > 120 ? 'key' : !HOWS.includes(input.how) ? 'how' : !Number.isInteger(input.at) || input.at > now() + 86_400 || input.at <= now() - KEPT ? 'at'
    : has('host') && !host ? 'host' : has('address') && !address ? 'address' : ['name', 'matter', 'line'].find((k) => !text(k)) ?? (!['host', 'address', 'name', 'line'].some(has) ? 'line' : null)
  if (wrong) return refuse(422, 'bad_input', lang, wrong)
  const a = { key: input.key.trim(), how: input.how, at: input.at, ...(host ? { host } : {}), ...(address ? { address } : {}), ...Object.fromEntries(['name', 'matter', 'line'].filter(has).map((k) => [k, words(input[k], MOST[k])])) }
  // its answer may have come a minute before the word of it
  if (await tellAsked(me, a, env)) await fitTold(me, a, answers, env)
  return { status: 200, body: { ok: true } }
}
export const handle = door(work)
