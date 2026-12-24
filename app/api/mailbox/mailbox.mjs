// The work of the door /api/mailbox (core step 1011-7): from which box the caller's letters go. The caller says the ADDRESS; its password never comes here — the person types it in the core's window
// (the integration MAIL_PASSWORD of the card, `payer: caller`), and it lies in this element's vault, the caller's cell. «Ready» is said only by the box itself, at this very minute.
import { callerName, paidCall } from '../../../lib/callers/callers.mjs'
import { readBox, saveBox, tryBox, whyOf } from '../../../lib/mail/box.mjs'
import { hostsOf, namedHosts } from '../../../lib/mail/hosts.mjs'

const ADDRESS = /^[^\s@+"'<>(),;:]{1,64}@[^\s@"'<>(),;:]{1,190}\.[^\s@"'<>(),;:.]{2,63}$/
const no = (status, error, reason, extra = {}) => ({ status, body: { ok: false, error, reason, ...extra } })
const seen = (box) => ({ address: box.address, name: box.name, plus: box.plus, moves: box.moves, perDay: box.perDay })

/** Is the caller's box alive now. */
export async function state(caller, { lang = 'en', env = process.env } = {}) {
  const box = readBox(callerName(caller), env)
  if (!box) return no(404, 'no_box', 'no mailbox is named for you yet: POST { address: "<the mailbox to write from>" }')
  const r = await paidCall(caller, { env: 'MAIL_PASSWORD', who: 'mailbox', free: true, run: async (password) => { try { return { live: await tryBox(box, password) } } catch (e) { return { bad: whyOf(e, box, lang) } } } }, { env })
  if (!r.ok) return { status: r.status, body: { ok: false, ...r.body, box: seen(box) } }
  return r.result.bad ? no(502, r.result.bad.error, r.result.bad.why, { box: seen(box) }) : { status: 200, body: { ok: true, box: seen(box), spam: r.result.live.spam } }
}

/** The box is named (its servers are found by its address, or named too) and tried at once. */
export async function name(input, caller, { lang = 'en', env = process.env, hosts = hostsOf } = {}) {
  const address = typeof input?.address === 'string' ? input.address.trim().toLowerCase() : ''
  if (!ADDRESS.test(address)) return no(422, 'bad_address', 'address: the mailbox itself, name@domain')
  const own = input.imap || input.smtp ? namedHosts(input, { local: env.MAIL_LOCAL === '1' }) : null
  if ((input.imap || input.smtp) && !own) return no(422, 'bad_servers', 'imap and smtp: { host, port }, both, public names of mail servers')
  const found = own ?? await hosts(address)
  if (!found) return no(422, 'servers_unknown', `the domain of ${address} does not say where its mail lives: name them — imap: { host, port }, smtp: { host, port } (the provider's help page has them)`)
  saveBox(callerName(caller), { address, name: input.name, hosts: found, moves: input.moves, perDay: input.perDay }, env)
  return state(caller, { lang, env })
}
