// WHAT THE PERSON ASKED ELSEWHERE (step 6.2): a form on a site, a message in a map or a messenger. The caller tells it, 90 days it is kept, so that a letter that answers it is known. The same registrable
// domain or address — code says «yes»; anything else goes to the sorting as the list ASKED. 🔒 These are the person's own requests, in the caller's short words; of a letter nothing is kept here.
import { getDomain } from 'tldts'
import { domainOf } from './letter.mjs'
import { clean } from './lock.mjs'
import { askedRows, now, putAsked, setAnswered } from './store.mjs'

export const HOWS = ['form', 'maps', 'messenger', 'letter', 'other']
export const KEPT = 90 * 86_400
const MOST = 500, SLACK = 300
/** Behind these names stand millions: the same domain says nothing of who wrote, only the whole address does. */
const PUBLIC = new Set(['gmail.com', 'googlemail.com', 'google.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.es', 'yahoo.fr', 'yahoo.co.uk', 'icloud.com', 'me.com', 'mac.com', 'mail.ru', 'bk.ru', 'list.ru', 'inbox.ru', 'internet.ru', 'yandex.ru', 'yandex.com', 'ya.ru', 'rambler.ru',
  'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'gmx.net', 'gmx.de', 'web.de', 'aol.com', 'orange.fr', 'free.fr', 'libero.it', 'ukr.net', 'zoho.com', 'telefonica.net', 'facebook.com', 'instagram.com', 'whatsapp.com', 'telegram.org', 't.me'])
/** «mail.example.co.uk» → «example.co.uk»; two shops under one roof («a.myshopify.com», «b.myshopify.com») are two. */
export const siteOf = (host) => { const h = String(host ?? '').trim().toLowerCase(); return h ? getDomain(h, { allowPrivateDomains: true }) : null }

/** @typedef {{ key: string, how: string, host?: string, name?: string, address?: string, at: number, line?: string, answered?: true }} Asked */
/** @returns {Promise<Asked[]>} the freshest first */
export const askedList = (caller, env) => askedRows(caller, now() - KEPT, env)
export const openAsked = async (caller, env) => (await askedList(caller, env)).filter((a) => !a.answered)
/** One request is told once: the same key again changes nothing. Its line is the caller's, and passes the lock before the table. @returns {Promise<boolean>} was it new */
export const tellAsked = (caller, a, env) => putAsked(caller, a.line ? { ...a, line: clean(a.line) } : a, { from: now() - KEPT, most: MOST }, env)

/** Does a letter of this address, come at this second, answer this request — as far as code can know? */
export function answers(a, address, at) {
  if (!address || at < a.at - SLACK) return false
  if (a.address === address) return true
  const from = siteOf(domainOf(address))
  return Boolean(from) && !PUBLIC.has(from) && [a.host, a.address && domainOf(a.address)].some((h) => h && siteOf(h) === from)
}
/** A person's letter closes the request; a robot's «we have got it» fits, and the answer is still waited for. */
export async function askedBy(caller, { address, at, kind }, env) {
  const hit = (await askedList(caller, env)).filter((a) => answers(a, address, at)), keys = new Set(hit.filter((a) => !a.answered).map((a) => a.key))
  if (kind === 'letter' && keys.size) await setAnswered(caller, [...keys], env)
  return hit.length > 0
}
