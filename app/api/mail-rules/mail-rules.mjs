// The work of the door /api/mail-rules (step 6.1; screens 10-13): GET — the rules, `asked` first; POST { text } — how the words were understood, { draft, text } — a correction of that, { keep } — it is kept,
// { id, chat } — the switch; DELETE { id }. Only { keep } makes a rule.
import { callerName } from '../../../lib/callers/callers.mjs'
import { hasMailboxKey } from '../../../lib/callers/mailbox-key.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { draftRule, dropRule, keepRule, rulesView, switchRule, TEXT_MAX } from '../../../lib/mail/groups.mjs'
import { lookSoon } from '../../../lib/mail/look.mjs'
import { keepZone, now, readBox, zoneOf } from '../../../lib/mail/store.mjs'
import { isZone } from '../../../lib/mail/wall.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const isId = (v) => typeof v === 'string' && /^[a-z0-9]{1,20}$/.test(v)
async function work(input, caller, { method = 'GET', env = process.env, at = now(), look = lookSoon } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), bad = (x) => refuse(422, 'bad_input', lang, x)
  if (!box) return refuse(404, 'no_box', lang)
  if (method === 'GET') return { status: 200, body: { ok: true, list: await rulesView(me, lang, env) } }
  // the label in Gmail follows at once
  const follow = (r) => { if (r.status === 200 && box.on && hasMailboxKey(me, env)) look(me, { env }); return r }
  if (method === 'DELETE') return isId(input?.id) ? follow(await dropRule(me, input.id, lang, env)) : bad('id')

  const doing = ['text', 'keep', 'id'].filter((k) => input?.[k] !== undefined)
  if (doing.length !== 1) return bad(doing[1] ?? 'text')
  if (input.keep !== undefined) return !isId(input.keep) ? bad('keep') : !['undefined', 'boolean'].includes(typeof input.chat) ? bad('chat') : follow(await keepRule(me, input, lang, env))
  if (input.id !== undefined) return !isId(input.id) ? bad('id') : typeof input.chat !== 'boolean' ? bad('chat') : await switchRule(me, input, lang, env)

  const text = typeof input.text === 'string' ? input.text.trim() : '', zone = input.zone || zoneOf(box)
  const wrong = !text || text.length > TEXT_MAX ? 'text' : !isZone(zone) ? 'zone' : input.draft !== undefined && !isId(input.draft) ? 'draft' : null
  if (wrong) return bad(wrong)
  await keepZone(me, input.zone, env)
  if (!box.on || box.hold) return refuse(412, box.on ? 'hold' : 'off', lang)
  return draftRule(me, { text, draft: input.draft, lang, zone, model: input.model ?? undefined, effort: input.effort ?? undefined }, env, { at })
}
export const handle = door(work)
