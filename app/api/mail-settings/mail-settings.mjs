// The work of the door POST /api/mail-settings: the switches of screen 10. «Отключить почту» erases the password from the vault; the labels and the letters stay as they are.
import { callerName } from '../../../lib/callers/callers.mjs'
import { forgetMailboxKey, hasMailboxKey } from '../../../lib/callers/mailbox-key.mjs'
import { door, refuse, settingsOf } from '../../../lib/mail/box.mjs'
import { isZone } from '../../../lib/mail/day.mjs'
import { lookSoon } from '../../../lib/mail/look.mjs'
import { now, patch, readBox } from '../../../lib/mail/store.mjs'
import { langOf, wordsOf } from '../../../lib/mail/words.mjs'

const FLAGS = ['on', 'gmailLabels', 'urgentNow', 'spamOut']
async function work(input, caller, { env = process.env, look = lookSoon } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang)
  if (!box) return refuse(404, 'no_box', lang)
  const wrong = FLAGS.find((k) => input?.[k] !== undefined && typeof input[k] !== 'boolean') ?? (input?.digest !== undefined && !(typeof input.digest?.on === 'boolean' && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.digest?.at ?? '')) ? 'digest' : null) ?? (input?.name !== undefined && typeof input.name !== 'string' ? 'name' : null) ?? (input?.zone !== undefined && !isZone(input.zone) ? 'zone' : null)
  if (wrong || ![...FLAGS, 'digest', 'name', 'zone'].some((k) => input?.[k] !== undefined)) return refuse(422, 'bad_input', lang, wrong ?? 'nothing to change')
  const settings = { ...box.settings }
  for (const k of ['gmailLabels', 'urgentNow', 'spamOut']) if (input[k] !== undefined) settings[k] = input[k]
  if (input.digest) settings.digest = { on: input.digest.on, at: input.digest.at }
  // the hour of the digest was set now: one that has passed today begins tomorrow
  const was = settingsOf(box).digest, moved = settings.digest && (was.at !== settings.digest.at || was.on !== settings.digest.on)
  const off = input.on === false, erased = off && forgetMailboxKey(me, env)
  await patch(me, 'box', { settings, ...(moved ? { digestSet: now() } : {}), ...(input.zone !== undefined ? { zone: input.zone } : {}), ...(input.name !== undefined ? { name: input.name.replace(/[\r\n"<>]+/g, ' ').trim().slice(0, 80) || null } : {}), ...(off ? { on: false, offAt: box.on ? now() : box.offAt } : input.on === true ? { on: true, offAt: null } : {}) }, env)
  const next = await readBox(me, env)
  if (input.on === true && !hasMailboxKey(me, env)) return refuse(412, 'no_password', lang)
  if (next.on && (input.on === true || input.gmailLabels !== undefined)) look(me, { env })
  const w = wordsOf(lang)
  return { status: 200, body: { ok: true, settings: settingsOf(next), ...(off ? { off: { passwordErased: erased || !hasMailboxKey(me, env), note: box.google ? w.off : w.offOther, passwordPage: box.passwordPage } } : {}) } }
}
export const handle = door(work)
