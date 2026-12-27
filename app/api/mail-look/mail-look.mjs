// The work of the door POST /api/mail-look: a look now, not in ten minutes. It does not wait for the end: the state of the box says how far it is.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, shutBy } from '../../../lib/mail/box.mjs'
import { isLooking, lookSoon } from '../../../lib/mail/look.mjs'
import { readBox, readState } from '../../../lib/mail/store.mjs'

async function work(_input, caller, { env = process.env, look = lookSoon } = {}) {
  const me = callerName(caller), box = await readBox(me, env), began = Boolean(box && !shutBy(box, me, env) && !isLooking(me))
  if (began) look(me, { env })
  return { status: 200, body: { ok: true, began, looked: (await readState(me, env)).looked ?? null } }
}
export const handle = door(work)
