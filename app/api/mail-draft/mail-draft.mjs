// The work of the door POST /api/mail-draft { id, words, was?, lang, zone, lines?, model?, effort? } (step 5.3): a reply in the person's words, for them to read. It is sent by nobody here.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse, shutBy } from '../../../lib/mail/box.mjs'
import { isZone } from '../../../lib/mail/day.mjs'
import { draftFor } from '../../../lib/mail/draft.mjs'
import { isTalk } from '../../../lib/mail/names.mjs'
import { keepZone, now, readBox, zoneOf } from '../../../lib/mail/store.mjs'
import { readThreads } from '../../../lib/mail/threads.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const isText = (v, n) => v === undefined || v === null || (typeof v === 'string' && v.length <= n)
async function work(input, caller, { env = process.env, at = now() } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), id = String(input?.id ?? ''), words = typeof input?.words === 'string' ? input.words.trim() : ''
  if (!box) return refuse(404, 'no_box', lang)
  const zone = input?.zone || zoneOf(box), lines = input?.lines ?? []
  const wrong = !(isTalk(box, id) || Object.hasOwn((await readThreads(me, env, { ids: [id] })).cards, id)) ? 'id' : !words || words.length > 1000 ? 'words' : !isText(input.was, 5000) ? 'was' : !isZone(zone) ? 'zone' : !Array.isArray(lines) || lines.length > 20 || lines.some((x) => typeof x !== 'string' || x.length > 200) ? 'lines' : null
  if (wrong) return refuse(422, 'bad_input', lang, wrong)
  await keepZone(me, input.zone, env)
  const shut = shutBy(box, me, env)
  if (shut) return refuse(412, shut, lang)
  return draftFor(me, { id, words, was: (input.was ?? '').trim(), lang, zone, lines, model: input.model ?? undefined, effort: input.effort ?? undefined }, env, { at })
}
export const handle = door(work)
