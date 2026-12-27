// The work of the door GET /api/mail-day ?day&zone&lang (step 3.1): one day of the caller's mail — who waits, what is dealt with, what needs nothing, and the counts of the rest. From the cards alone.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { dayView, isDay, isZone, timeIn } from '../../../lib/mail/day.mjs'
import { keepZone, now, readBox, zoneOf } from '../../../lib/mail/store.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

async function work(input, caller, { env = process.env, at = now() } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), zone = input?.zone || zoneOf(box)
  if (!box) return refuse(404, 'no_box', lang)
  if (!isZone(zone)) return refuse(422, 'bad_input', lang, 'zone')
  const day = input?.day || timeIn(at, zone).day
  if (!isDay(day)) return refuse(422, 'bad_input', lang, 'day')
  await keepZone(me, input?.zone, env)
  return { status: 200, body: await dayView(me, { day, zone }, lang, env, at) }
}
export const handle = door(work)
