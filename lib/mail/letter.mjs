// A LETTER OF OURS (core step 1011-7; Roma, the owner of Fractera, 2026-12-24, Telegram 4159, 4167): an ordinary letter of a person from their own mailbox, one to each — nobody sees whom else we
// asked. Three things make its answer findable wherever it lands: its own Message-ID, the correspondent's own address in Reply-To (`name+tag@`), and the talk's thread.
// 🔒 The Message-ID and the tag grow out of the job and a secret of this mailbox: the same job makes the same letter, and nobody outside can guess them.
import { createHmac } from 'node:crypto'
import MailComposer from 'nodemailer/lib/mail-composer'
import { domainOf } from './hosts.mjs'

const ABC = 'abcdefghijkmnpqrstuvwxyz23456789'
const mac = (secret, text) => createHmac('sha256', secret).update(text).digest()
/** The mark of one correspondent: ten letters, the same for every letter to them. */
export const tagOf = (secret, address) => [...mac(secret, `tag ${address.toLowerCase()}`).subarray(0, 10)].map((b) => ABC[b % 32]).join('')
export const tagged = (own, tag) => own.replace('@', `+${tag}@`)
export const messageIdOf = (secret, key, address, own) => `<${mac(secret, `letter ${key} ${address.toLowerCase()}`).toString('hex').slice(0, 32)}@${domainOf(own)}>`

/**
 * The letter as it goes to the wire → a Buffer.
 * @param {{ box: { address: string, name?: string | null, plus?: boolean }, to: string, subject: string, text: string, id: string, tag: string, at: number, thread?: string[] }} o `thread` — the ids of the talk so far, the last one is answered
 */
export function letterRaw({ box, to, subject, text, id, tag, at, thread = [] }) {
  const mail = new MailComposer({
    from: box.name ? { name: box.name, address: box.address } : box.address, to, subject, text, messageId: id, date: new Date(at * 1000),
    ...(box.plus ? { replyTo: box.name ? { name: box.name, address: tagged(box.address, tag) } : tagged(box.address, tag) } : {}),
    ...(thread.length ? { inReplyTo: thread.at(-1), references: thread.slice(-10) } : {}),
    disableFileAccess: true, disableUrlAccess: true,
  })
  return mail.compile().build()
}
