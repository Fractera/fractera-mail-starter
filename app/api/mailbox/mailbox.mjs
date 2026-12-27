// The work of the door /api/mailbox: POST — name the box and sign in; GET — its state. 🔒 No password comes here or goes from here: the person types it in the core's window, it lands in the vault.
import { callerName } from '../../../lib/callers/callers.mjs'
import { hasMailboxKey } from '../../../lib/callers/mailbox-key.mjs'
import { door, foldersOf, refuse, view, withBox } from '../../../lib/mail/box.mjs'
import { homeOf, namedHome } from '../../../lib/mail/hosts.mjs'
import { lookSoon } from '../../../lib/mail/look.mjs'
import { dropMarks, nameBox, now, patch, readBox, readState } from '../../../lib/mail/store.mjs'
import { boxOf } from '../../../lib/mail/names.mjs'
import { langOf } from '../../../lib/mail/words.mjs'

const ADDRESS = /^[^\s@"'<>(),;:]{1,64}@[^\s@"'<>(),;:]{1,190}\.[^\s@"'<>(),;:.]{2,63}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const SECRET = /pass|pwd|secret|token|letters16/i
/** Is there a password anywhere in the body: it would lie in somebody's log by now, so it is refused, not used. */
const brings = (v) => Boolean(v && typeof v === 'object' && Object.entries(v).some(([k, x]) => SECRET.test(k) || brings(x)))
const realDay = (d) => DAY.test(d ?? '') && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d) && Date.parse(d) <= Date.now() + 86_400_000

export const state = door(async (caller, lang, { env = process.env } = {}) => ({ status: 200, body: await view(callerName(caller), langOf(lang), env) }))

async function work(input, caller, { env = process.env, home = homeOf, look = lookSoon } = {}) {
  const me = callerName(caller), lang = langOf(input?.lang), address = String(input?.address ?? '').trim().toLowerCase()
  if (brings(input)) return refuse(422, 'password_not_here', lang)
  if (input?.consent !== true) return refuse(422, 'no_consent', lang)
  if (!ADDRESS.test(address)) return refuse(422, 'bad_input', lang, 'address')
  if (!realDay(input.since)) return refuse(422, 'bad_input', lang, 'since')
  const had = await readBox(me, env), same = had?.address === address
  const found = input.imap ? namedHome(input.imap, { local: env.MAIL_LOCAL === '1' }) : same ? had : await home(address)
  if (!found) return input.imap ? refuse(422, 'bad_input', lang, 'imap') : refuse(422, 'servers_unknown', lang, address)
  // another mailbox, or a day earlier than before: the marks of what was read no longer hold
  if (had && boxOf(me, address) === had.id && input.since < had.since) { await patch(me, 'state', { first: null }, env); await dropMarks({ caller: me, box: had.id }, env) }
  const { imap, smtp, provider, google, account, passwordPage } = found, name = String(input.name ?? had?.name ?? '').replace(/[\r\n"<>]+/g, ' ').trim().slice(0, 80) || null
  const box = await nameBox(me, { address, name, imap, ...(smtp ? { smtp } : {}), provider, google, account, passwordPage, since: input.since, lang, consentAt: now(), on: true, offAt: null, worked: same ? had.worked === true : false, settings: had?.settings ?? {}, ...(same && had.secret ? { secret: had.secret } : {}), ...(same && had.keepsId ? { keepsId: true } : {}), ...(had?.zone ? { zone: had.zone } : {}), ...(had?.digestSet ? { digestSet: had.digestSet } : {}), at: now() }, env)
  if (!hasMailboxKey(me, env)) return refuse(412, 'no_password', lang)
  const t = Date.now(), r = await withBox(me, box, async (client) => (await foldersOf(client)).length, env)
  await patch(me, 'state', { tried: now(), trouble: r.trouble ?? ((await readState(me, env)).trouble?.code === 'model_limit' ? (await readState(me, env)).trouble : null) }, env)
  if (!r.trouble) { await patch(me, 'box', { worked: true }, env); look(me, { env }) }
  return { status: 200, body: { ...await view(me, lang, env), check: { signedIn: !r.trouble, folders: r.got ?? 0, ms: Date.now() - t } } }
}
export const handle = door(work)
