// THE LINE A LETTER GOES OUT BY (step 5.4): SMTP of the caller's own box, with the password of the same vault. The library is loaded at the first letter. nodemailer 10.0.14, the copy the tests' server brings too.
import { createHmac, randomBytes } from 'node:crypto'
import { mailboxKey } from '../callers/mailbox-key.mjs'
import { smtpOf } from './hosts.mjs'
import { domainOf } from './letter.mjs'
import { once } from './store.mjs'

const TIMES = { connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000 }
/** @returns {Promise<any | null>} null — nobody told us where this box sends from */
export async function openSmtp(caller, box, env) {
  const at = smtpOf(box), password = mailboxKey(caller, env)
  if (!at) return null
  const { default: nodemailer } = await import('nodemailer'), bare = !at.secure && at.host === '127.0.0.1' // the tests' server; anywhere else a password never goes unencrypted
  return nodemailer.createTransport({ host: at.host, port: at.port, secure: at.secure, requireTLS: !at.secure && !bare, ignoreTLS: bare, auth: { user: box.address, pass: box.google ? password.replace(/\s+/g, '') : password }, disableFileAccess: true, disableUrlAccess: true, ...TIMES })
}

/**
 * Is it PROVEN that nothing went out: the server answered with its own «no», or no line to it was ever opened. 🔒 The library's word `CONN` proves nothing: it stands on a refused connection and on a line that
 * broke after the last word of the letter alike (measured 24 and 26 December 2026). Whatever is not on this list may have gone.
 */
export const nothingWent = (e) => Boolean(e?.responseCode) || ['connect', 'getaddrinfo'].includes(e?.syscall) || /^(?:connect|getaddrinfo) E[A-Z_]+/.test(String(e?.message ?? '')) || e?.code === 'EDNS'
/** The server said «no» for good; a «later» (4xx) or a line that broke is asked again. */
export const forGood = (e) => Number(e?.responseCode) >= 500
export const passwordRefused = (e) => e?.code === 'EAUTH' && forGood(e)
/** Gmail's day is full (support.google.com/mail/answer/22839): it opens again in 1 to 24 hours. */
export const dayIsFull = (e) => /5\.4\.5|sending limit|limit exceeded/i.test(String(e?.response ?? ''))

/** The number of a letter grows out of the job and a secret of this box: the same job makes the same letter, and nobody outside can guess it. */
export async function messageIdOf(caller, box, key, address, env) {
  const secret = box.secret ?? await once(caller, 'secret', randomBytes(24).toString('hex'), env)
  return `<${createHmac('sha256', secret).update(`letter ${key} ${address}`).digest('hex').slice(0, 32)}@${domainOf(box.address)}>`
}
/** The letter as it goes to the wire. 🔒 The text is the one that was brought: no signature, no word of ours. @param {{ box: any, to: string, subject: string, text: string, id: string, at: number, refs: string[] }} o @returns {Promise<Buffer>} */
export async function letterRaw({ box, to, name = null, subject, text, id, at, refs }) {
  const { default: MailComposer } = await import('nodemailer/lib/mail-composer')
  return new MailComposer({ from: box.name ? { name: box.name, address: box.address } : box.address, to: { name: name ?? '', address: to }, subject, text, messageId: id, date: new Date(at * 1000), ...(refs.length ? { inReplyTo: refs.at(-1), references: refs.length > 10 ? [refs[0], ...refs.slice(-9)] : refs } : {}), disableFileAccess: true, disableUrlAccess: true }).compile().build()
}
