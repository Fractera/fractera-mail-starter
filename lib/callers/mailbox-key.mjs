// THE PASSWORD OF A CALLER'S MAILBOX (step 2.2; the core's main agent, 2026-12-26). The person types it in the core's secure window (`POST /api/node/my-keys`), it lands in this element's vault,
// `callers/<caller>/secrets.env`. 🔒 This file is its one reader (`check:callers`, rule A) and the only one that erases it. Not `paidCall`: a look costs nothing, and a ledger line every ten minutes
// would only bury the paid ones.
import { chmodSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { callerSecret } from './callers.mjs'

const NAME = 'MAIL_PASSWORD'
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/
/** What the caller passes on to the core's window. */
export const MAILBOX_KEY = { name: NAME, gives: 'mailbox' }
const vault = (caller, env) => { if (!ID.test(caller) || !env.SERVICE_DATA_DIR?.trim()) throw new Error('no vault of this caller'); return join(env.SERVICE_DATA_DIR.trim(), 'callers', caller, 'secrets.env') }

export const mailboxKey = (caller, env = process.env) => callerSecret(NAME, caller, env)
export const hasMailboxKey = (caller, env = process.env) => mailboxKey(caller, env) !== ''
/** When the vault last changed: a password that was refused is not tried again until a new one comes. */
export const mailboxKeyTime = (caller, env = process.env) => { try { return Math.floor(statSync(vault(caller, env)).mtimeMs) } catch { return 0 } }
/** Its line goes, every other line of the caller stays as it was. → was there one */
export function forgetMailboxKey(caller, env = process.env) {
  const file = vault(caller, env)
  let text
  try { text = readFileSync(file, 'utf8') } catch { return false }
  const mine = new RegExp(`^${NAME}=.*(?:\\r?\\n|$)`, 'gm')
  if (!mine.test(text)) return false
  const next = `${file}.${process.pid}.tmp`
  writeFileSync(next, text.replace(mine, ''), { mode: 0o600 })
  renameSync(next, file)
  chmodSync(file, 0o600)
  return true
}
