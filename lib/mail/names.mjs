// THE NAME OF A LETTER AND OF A TALK (step 10.2): `<box>-<number>`, the same in every door, link and row. `box` — six signs counted from the caller and the address, so the same mailbox connected again has the same name and the
// address itself stands in no link. The number is Gmail's own (64 bits, always text); another server gives none, there it is counted from the head of the letter, and a talk is `r` and the letter that began it.
// 🔒 A letter and its talk may bear ONE name: Gmail calls a talk by its first letter. Which of the two it is says the field it stands in, never the name.
import { createHash } from 'node:crypto'

const NAME = /^([a-z0-9]{6})-([a-z0-9]{1,20})$/, GMAIL = /^\d{1,20}$/
export const hash = (v) => createHash('sha256').update(String(v)).digest('hex').slice(0, 16)
/** Gmail reads no dots in a name and drops what stands after «+»: it is one mailbox, however it was typed. */
const plain = (address) => { const [who, host] = String(address).trim().toLowerCase().split('@'); return ['gmail.com', 'googlemail.com'].includes(host) ? `${who.split('+')[0].replace(/\./g, '')}@gmail.com` : `${who}@${host}` }
export const boxOf = (caller, address) => (BigInt(`0x${hash(`box ${caller} ${plain(address)}`)}`) % 36n ** 6n).toString(36).padStart(6, '0')
export const nameOf = (box, number) => `${box}-${number}`
export const isName = (v) => typeof v === 'string' && NAME.test(v)
/** The number of a name of THIS box; anything else — null: a letter of another mailbox is not looked for here. */
export const numberIn = (box, name) => { const m = NAME.exec(typeof name === 'string' ? name : ''); return m && m[1] === box ? m[2] : null }
export const boxIn = (name) => NAME.exec(name)?.[1] ?? null
/** A talk that Gmail itself can be asked for. */
export const isGmail = (name) => GMAIL.test(NAME.exec(typeof name === 'string' ? name : '')?.[2] ?? '')
/** A talk or a letter of this very mailbox that Gmail can be asked for by its number. */
export const isTalk = (box, id) => Boolean(box.google) && isGmail(id) && numberIn(box.id, id) !== null
/** The address of a letter or of a talk in Gmail: its number in hexadecimal. Google's pages do not promise it (step 3, «Unproven»). */
export const gmailOf = (box, id) => (isTalk(box, id) ? `https://mail.google.com/mail/u/0/#all/${BigInt(numberIn(box.id, id)).toString(16)}` : null)
/** 🔒 Outside Gmail the letter's own number alone is not enough: a stranger may write the number of another's letter into theirs, and the sender and the hour stand in it too. */
export const letterNumber = ({ google, emailId, id, from, date, size }) => (google && GMAIL.test(emailId ?? '') ? emailId : hash(`${id ?? ''} ${from} ${date} ${id ? '' : size ?? ''}`))
