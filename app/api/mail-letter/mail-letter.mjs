// The work of the door GET /api/mail-letter ?id&talk&lang (steps 3.2, 10.7): `id` is a letter — its words, read from the mailbox now and kept nowhere; `talk=1` — the newest letters of its talk too.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { openLetter } from '../../../lib/mail/open.mjs'
import { readBox } from '../../../lib/mail/store.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

async function work(input, caller, { env = process.env } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang), talk = input?.talk
  if (!box) return refuse(404, 'no_box', lang)
  if (talk !== undefined && !['0', '1'].includes(String(talk))) return refuse(422, 'bad_input', lang, 'talk')
  return openLetter(me, String(input?.id ?? ''), lang, env, { talk: String(talk) === '1' })
}
export const handle = door(work)
