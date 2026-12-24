// WHERE A MAILBOX LIVES (core step 1011-7): the servers that read and send for an address. From the provider's own page (Gmail — developers.google.com/workspace/gmail/imap/imap-smtp;
// Migadu — migadu.com/guides/thunderbird; iCloud — support.apple.com/en-us/102525, read 2026-12-24), by the address itself or by whose servers take the mail of its domain; else what the
// domain says of itself (RFC 6186, RFC 8314); else the person names them. Nothing is asked of a third party.
import { resolveMx, resolveSrv } from 'node:dns/promises'

/** @typedef {{ host: string, port: number, secure: boolean }} Server — `secure`: TLS from the first byte; false — STARTTLS, required */
/** @typedef {{ imap: Server, smtp: Server, plus?: boolean, keepsSent?: boolean }} Hosts — `plus`: «name+tag@» comes to the same box; `keepsSent`: a letter that went out stands in Sent by itself */

const tls = (host, port) => ({ host, port, secure: true })
const GMAIL = { imap: tls('imap.gmail.com', 993), smtp: tls('smtp.gmail.com', 465), plus: true, keepsSent: true }
const MIGADU = { imap: tls('imap.migadu.com', 993), smtp: tls('smtp.migadu.com', 465), plus: true }
const ICLOUD = { imap: tls('imap.mail.me.com', 993), smtp: { host: 'smtp.mail.me.com', port: 587, secure: false } }
const BY_DOMAIN = { 'gmail.com': GMAIL, 'googlemail.com': GMAIL, 'icloud.com': ICLOUD, 'me.com': ICLOUD, 'mac.com': ICLOUD }
const BY_MX = [[/(^|\.)google(mail)?\.com$/, GMAIL], [/(^|\.)migadu\.com$/, MIGADU], [/(^|\.)icloud\.com$/, ICLOUD]]

/** Addresses here are given to anybody: two people of one such domain are strangers, and a box here is a person's own. */
const PUBLIC = new Set(('gmail.com googlemail.com icloud.com me.com mac.com outlook.com hotmail.com live.com msn.com hotmail.es outlook.es live.es yahoo.com yahoo.es yahoo.co.uk ymail.com aol.com gmx.com gmx.net gmx.de web.de '
  + 'proton.me protonmail.com pm.me zoho.com mail.com yandex.ru yandex.com ya.ru mail.ru bk.ru inbox.ru list.ru rambler.ru terra.es telefonica.net movistar.es orange.es orange.fr wanadoo.es wanadoo.fr free.fr laposte.net libero.it t-online.de tutanota.com fastmail.com').split(' '))
export const domainOf = (address) => String(address ?? '').split('@')[1]?.toLowerCase() ?? ''
export const isPublic = (address) => PUBLIC.has(domainOf(address))

const best = (list) => (list ?? []).filter((x) => x.name && x.name !== '.').sort((a, b) => a.priority - b.priority || b.weight - a.weight)[0]
const quiet = (p) => p.catch(() => [])

/** @param {string} address @param {{ mx?: typeof resolveMx, srv?: typeof resolveSrv }} [dns] @returns {Promise<Hosts | null>} */
export async function hostsOf(address, { mx = resolveMx, srv = resolveSrv } = {}) {
  const domain = domainOf(address)
  if (!domain) return null
  if (BY_DOMAIN[domain]) return BY_DOMAIN[domain]
  for (const { exchange } of await quiet(mx(domain))) {
    const known = BY_MX.find(([re]) => re.test(String(exchange).toLowerCase()))
    if (known) return known[1]
  }
  const imap = best(await quiet(srv(`_imaps._tcp.${domain}`))), smtps = best(await quiet(srv(`_submissions._tcp.${domain}`))), smtp = smtps ?? best(await quiet(srv(`_submission._tcp.${domain}`)))
  return imap && smtp ? { imap: tls(imap.name, imap.port), smtp: { host: smtp.name, port: smtp.port, secure: Boolean(smtps) } } : null
}

const HOST = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i
/** The servers the person named themselves. A name of this machine or of a house network is refused: this door is no way inside. Pure. @returns {Hosts | null} */
export function namedHosts(o, { local = false } = {}) {
  const one = (s) => {
    const port = Number(s?.port), host = String(s?.host ?? '').trim().toLowerCase()
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null
    if (local && host === '127.0.0.1') return { host, port, secure: false }
    return HOST.test(host) && !/^[\d.]+$/.test(host) && !/\.(local|localhost|internal|lan|home)$/.test(host) ? { host, port, secure: port !== 587 && port !== 143 } : null
  }
  const imap = one(o?.imap), smtp = one(o?.smtp)
  return imap && smtp ? { imap, smtp, ...(o.plus === true ? { plus: true } : {}) } : null
}
