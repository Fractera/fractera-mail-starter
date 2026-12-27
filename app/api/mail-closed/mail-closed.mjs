// The work of the door /api/mail-closed (screen 11): whose letters are never read. GET the list, POST adds or switches, DELETE takes out. Closing forgets the cards of that sender; their count stays.
import { randomBytes } from 'node:crypto'
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { closedList, closedValue } from '../../../lib/mail/closed.mjs'
import { facesByCard, forgetSender } from '../../../lib/mail/offers.mjs'
import { dropClosed, now, putClosed, readBox } from '../../../lib/mail/store.mjs'
import { forgetClosed, readThreads } from '../../../lib/mail/threads.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const rows = async (me, env) => { const { closed } = await readThreads(me, env, { ids: [] }); return (await closedList(me, env)).map((c) => ({ ...c, count: closed[c.id] ?? 0 })) }
const answer = async (me, env) => ({ status: 200, body: { ok: true, list: await rows(me, env) } })
/** What is known of a sender that is closed now goes; the letters stay in the box. */
const forget = async (me, c, env) => { await forgetClosed(me, [c], await facesByCard(me, env), env); await forgetSender(me, c, env) }

async function work(input, caller, { method = 'POST', lang: said, env = process.env } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? said ?? box?.lang), list = await closedList(me, env), one = list.find((c) => c.id === input?.id)
  if (method === 'GET') return answer(me, env)
  if (method === 'DELETE') { if (!one) return refuse(422, 'bad_input', lang, 'id'); await dropClosed(me, one.id, env); return answer(me, env) }
  if (input?.id !== undefined) {
    if (!one || typeof input.on !== 'boolean') return refuse(422, 'bad_input', lang, one ? 'on' : 'id')
    const next = { ...one, on: input.on, ...(input.on && !one.on ? { closedAt: now() } : {}) }
    await putClosed(me, next, env)
    if (next.on) await forget(me, next, env)
    return answer(me, env)
  }
  const v = closedValue(input?.value)
  if (!v || list.length >= 500) return refuse(422, 'bad_input', lang, 'value')
  const had = list.find((c) => c.kind === v.kind && c.value.toLowerCase() === v.value.toLowerCase()), name = String(input.name ?? had?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || v.value.replace(/^@/, '')
  const next = { id: had?.id ?? randomBytes(4).toString('hex'), ...v, name, on: true, closedAt: had?.on ? had.closedAt : now() }
  await putClosed(me, next, env)
  await forget(me, next, env)
  return answer(me, env)
}
export const handle = door(work)
