// The work of the door POST /api/mail-ask { text, lang, zone, day?, threads?, before?, model?, effort? } (step 3.3): a person's question about their own letters, asked in any chat.
import { callerName } from '../../../lib/callers/callers.mjs'
import { answerTo } from '../../../lib/mail/ask.mjs'
import { door, refuse, shutBy } from '../../../lib/mail/box.mjs'
import { isDay, isZone } from '../../../lib/mail/day.mjs'
import { lookSoon } from '../../../lib/mail/look.mjs'
import { keepZone, now, readBox, zoneOf } from '../../../lib/mail/store.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const list = (v) => v === undefined || v === null || Array.isArray(v)
async function work(input, caller, { env = process.env, at = now(), look = lookSoon } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), text = typeof input?.text === 'string' ? input.text.trim() : ''
  if (!box) return refuse(404, 'no_box', lang)
  const zone = input?.zone || zoneOf(box)
  const wrong = !text || text.length > 1000 ? 'text' : !isZone(zone) ? 'zone' : input?.day && !isDay(input.day) ? 'day' : !list(input?.threads) ? 'threads' : !list(input?.before) ? 'before' : null
  if (wrong) return refuse(422, 'bad_input', lang, wrong)
  await keepZone(me, input.zone, env)
  const shut = shutBy(box, me, env)
  if (shut) return refuse(412, shut, lang)
  const threads = [...new Set((input.threads ?? []).filter((x) => typeof x === 'string'))].slice(0, 50), before = (input.before ?? []).slice(-3).map((b) => ({ q: String(b?.q ?? ''), a: String(b?.a ?? '') }))
  const r = await answerTo(me, { text, lang, zone, day: input.day || null, threads, before, model: input.model, effort: input.effort }, env, { at })
  if (r.body.did?.length) look(me, { env }) // the labels in Gmail follow
  return r
}
export const handle = door(work)
