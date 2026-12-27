// WHERE A MAILBOX LIVES (step 2.2; from the draft of core step 1011-7): the server that lets us read an address. From the provider's own page (Gmail — developers.google.com/workspace/gmail/imap/imap-smtp;
// Migadu — migadu.com/guides/thunderbird; iCloud — support.apple.com/en-us/102525), the one that sends too (step 5.4), by the address itself or by whose servers take the mail of its domain; else what the domain says of itself
// (RFC 6186); else the person names it. Nothing is asked of a third party.
import { resolveMx, resolveSrv } from 'node:dns/promises'
import { domainOf } from './letter.mjs'

/** @typedef {{ host: string, port: number, secure: boolean }} Server — `secure`: TLS from the first byte; false — STARTTLS, required */
/** @typedef {{ imap: Server, smtp?: Server | null, provider: string, google: boolean, account: 'personal' | 'organisation', passwordPage: string | null }} Home */

const tls = (host, port = 993) => ({ host, port, secure: true })
const PAGE = 'https://myaccount.google.com/apppasswords'
const GMAIL = { imap: tls('imap.gmail.com'), smtp: tls('smtp.gmail.com', 465), provider: 'Gmail', google: true, account: 'personal', passwordPage: PAGE }
const ICLOUD = { imap: tls('imap.mail.me.com'), smtp: { host: 'smtp.mail.me.com', port: 587, secure: false }, provider: 'iCloud', google: false, account: 'personal', passwordPage: 'https://account.apple.com' }
const MIGADU = { imap: tls('imap.migadu.com'), smtp: tls('smtp.migadu.com', 465), provider: 'Migadu', google: false, account: 'organisation', passwordPage: null }
const BY_DOMAIN = { 'gmail.com': GMAIL, 'googlemail.com': GMAIL, 'icloud.com': ICLOUD, 'me.com': ICLOUD, 'mac.com': ICLOUD }
// a domain of its own behind Google's servers is a work or a school account: it may have no app passwords
const BY_MX = [[/(^|\.)google(mail)?\.com$/, { ...GMAIL, account: 'organisation' }], [/(^|\.)migadu\.com$/, MIGADU], [/(^|\.)icloud\.com$/, ICLOUD]]
const quiet = (p) => p.catch(() => [])

/** @param {string} address @param {{ mx?: typeof resolveMx, srv?: typeof resolveSrv }} [dns] @returns {Promise<Home | null>} */
export async function homeOf(address, { mx = resolveMx, srv = resolveSrv } = {}) {
  const domain = domainOf(address)
  if (BY_DOMAIN[domain]) return BY_DOMAIN[domain]
  for (const { exchange } of await quiet(mx(domain))) {
    const known = BY_MX.find(([re]) => re.test(String(exchange).toLowerCase()))
    if (known) return known[1]
  }
  const first = async (name) => (await quiet(srv(`${name}._tcp.${domain}`))).filter((x) => x.name && x.name !== '.').sort((a, b) => a.priority - b.priority || b.weight - a.weight)[0], best = await first('_imaps')
  if (!best) return null
  const tlsOut = await first('_submissions'), out = tlsOut ?? (await first('_submission'))
  return best ? { imap: tls(best.name, best.port), smtp: out ? { host: out.name, port: out.port, secure: Boolean(tlsOut) } : null, provider: best.name, google: false, account: 'organisation', passwordPage: null } : null
}

const HOST = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i
/** The server the person named. A name of this machine or of a house network is refused: this door is no way inside. `local` — the tests' server alone. @returns {Home | null} */
export function namedHome(s, { local = false } = {}) {
  const port = Number(s?.port), host = String(s?.host ?? '').trim().toLowerCase(), at = (imap) => ({ imap, provider: host, google: false, account: 'organisation', passwordPage: null })
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null
  if (local && host === '127.0.0.1') return at({ host, port, secure: false })
  return HOST.test(host) && !/^[\d.]+$/.test(host) && !/\.(local|localhost|internal|lan|home)$/.test(host) ? at({ host, port, secure: port !== 143 }) : null
}

/** Where a box sends from: what was found for it, else by the server it is read from (a box kept before step 5.4, a server the person named). Unknown — null, and nothing is guessed. @returns {Server | null} */
export const smtpOf = (box) => box.smtp ?? [GMAIL, ICLOUD, MIGADU].find((x) => x.imap.host === box.imap.host)?.smtp ?? null
