// The work of the door /api/mail-threads: GET ?topic&state&important&cursor or ?ids — the correspondences behind screens 9 and 28; POST { id, topic?, state?, remember } — the person's correction.
import { callerName } from '../../../lib/callers/callers.mjs'
import { hasMailboxKey } from '../../../lib/callers/mailbox-key.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { STATES } from '../../../lib/mail/answers.mjs'
import { correct, threads } from '../../../lib/mail/lists.mjs'
import { lookSoon } from '../../../lib/mail/look.mjs'
import { topicsOf } from '../../../lib/mail/sort.mjs'
import { readBox } from '../../../lib/mail/store.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

/** «g1,g2» → its names, each once; no such field — undefined. */
const idsOf = (v) => (v === undefined || v === null ? undefined : [...new Set(String(v).split(',').map((x) => x.trim()).filter(Boolean))])
async function work(input, caller, { method = 'GET', env = process.env, look = lookSoon } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang)
  if (!box) return refuse(404, 'no_box', lang)
  const wrong = input?.topic && !(await topicsOf(me, env)).some((t) => t.id === input.topic) ? 'topic' : input?.state && !STATES.includes(input.state) ? 'state' : null
  if (wrong) return refuse(422, 'bad_input', lang, wrong)
  if (method === 'GET') {
    const ids = idsOf(input?.ids)
    if (ids && (!ids.length || ids.length > 20)) return refuse(422, 'bad_input', lang, 'ids')
    return { status: 200, body: await threads(me, { ...input, ids }, lang, env) }
  }
  if (!input?.topic && !input?.state) return refuse(422, 'bad_input', lang, 'topic')
  if (!['thread', 'sender'].includes(input.remember ?? 'thread')) return refuse(422, 'bad_input', lang, 'remember')
  const body = await correct(me, { ...input, remember: input.remember ?? 'thread' }, lang, env)
  if (!body) return refuse(422, 'bad_input', lang, 'id')
  if (box.on && hasMailboxKey(me, env)) look(me, { env }) // the label in Gmail follows
  return { status: 200, body }
}
export const handle = door(work)
