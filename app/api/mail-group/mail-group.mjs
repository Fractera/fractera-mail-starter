// The work of the door /api/mail-group (step 6.4; screens 30-31): GET ?id&lang&cursor — the letters of one rule, the unread first; POST { id, seen: true } — the person has opened it. In the mailbox nothing becomes read.
// `id: "trial"` (step 9.6) — the trial of a box on hold: GET — how far it is and its list; POST { begin: true } · { letter, wrong: true | null } · { end: true }.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { groupPage, isCursor, isRule, seeGroup } from '../../../lib/mail/group.mjs'
import { readBox } from '../../../lib/mail/store.mjs'
import { pressOnTrial, seeTrial } from '../../../lib/mail/trial.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

async function work(input, caller, { method = 'GET', env = process.env, soon } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), bad = (x) => refuse(422, 'bad_input', lang, x)
  if (!box) return refuse(404, 'no_box', lang)
  if (input?.id === 'trial') return method === 'POST' ? pressOnTrial(me, box, input, lang, env, soon) : seeTrial(me, box, input, lang, env)
  if (typeof input?.id !== 'string' || !await isRule(me, input.id, env)) return bad('id')
  if (method === 'POST') return input.seen === true ? { status: 200, body: await seeGroup(me, input.id, env) } : bad('seen')
  if (input.cursor && !isCursor(input.cursor)) return bad('cursor')
  return { status: 200, body: await groupPage(me, input, lang, env) }
}
export const handle = door(work)
