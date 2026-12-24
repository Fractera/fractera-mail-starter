// THE LETTERS GO OUT (core step 1011-7): one to each correspondent, and the job waits for their answers. 🔒 Never twice: before a letter goes, its Message-ID is written down as «sending»; begun
// again after a stop, the job looks for that very letter in the box's Sent. It is there — it went. It is not — a box that keeps what went out by itself says «it did not», any other cannot know,
// and then the person is told: a second letter to a master is worse than a question to him.
import { join } from 'node:path'
import { callerDir, foldersOf, openImap, readJson, smtpOf, withBox, writeJson } from './box.mjs'
import { letterRaw, messageIdOf, tagOf } from './letter.mjs'
import { think } from './think.mjs'
import { wordsOf } from './words.mjs'

/** An answer is waited for as long as the engine looks: three days and two weeks after them. */
export const WAIT = 17 * 86_400
const AGAIN = [5_000, 60_000, 300_000]
const ADDRESS = /^[^\s@"'<>(),;:]{1,64}@[^\s@"'<>(),;:]{1,190}\.[^\s@"'<>(),;:.]{2,63}$/
const text = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n

/** Why this letter cannot be taken, or null. Pure. */
export function wrongLetter(input) {
  const to = input?.to
  if (!Array.isArray(to) || !to.length || to.length > 20 || to.some((t) => !ADDRESS.test(String(t?.address ?? '')))) return 'to: 1–20 correspondents { address }, each a mail address'
  if (!text(input.subject, 200) || /[\r\n]/.test(input.subject)) return 'subject: one line of at most 200 characters'
  return text(input.text, 20_000) ? null : 'text: 1–20000 characters'
}
const said = (words) => Object.assign(new Error(words), { words: true })
const pause = (ms, signal) => new Promise((done, stop) => { const t = setTimeout(done, ms); signal?.addEventListener('abort', () => { clearTimeout(t); stop(signal.reason) }, { once: true }) })
/** The server said «no» for good; a «later» (4xx) or a line that broke is asked again. */
const forGood = (e) => Number(e?.responseCode) >= 500
/**
 * Is it PROVEN that nothing went out: the server answered with its own «no», or no line to it was ever opened. 🔒 The library's word `CONN` proves nothing: it stands on a refused connection and on a line
 * that broke after the last word of the letter alike (nodemailer 11.1.0, measured 2026-12-24) — a letter went three times by it. Whatever is not on this list may have gone.
 */
export const nothingWent = (e) => Boolean(e?.responseCode) || ['connect', 'getaddrinfo'].includes(e?.syscall) || /^(?:connect|getaddrinfo) E[A-Z_]+/.test(String(e?.message ?? '')) || e?.code === 'EDNS'

async function inSent(box, password, id) {
  const client = await openImap(box, password)
  try {
    const { sent } = await foldersOf(client)
    if (!sent) return false
    const lock = await client.getMailboxLock(sent)
    try { return Boolean((await client.search({ header: { 'message-id': id } }, { uid: true }))?.length) } finally { lock.release() }
  } finally { client.close() }
}
async function keepInSent(box, password, raw, id) {
  const client = await openImap(box, password)
  try {
    const { sent } = await foldersOf(client)
    if (sent) await client.append(sent, raw, ['\\Seen'])
  } finally { client.close() }
}

/**
 * The worker of the instrument `mail`. `cut` — the tests stop the power there.
 * @param {import('../jobs/jobs.mjs').Ctx & { lang?: string, give?: (item: any) => boolean }} ctx
 */
export async function send(ctx, { env = process.env, talk = async () => [], judge = think, now = () => Math.floor(Date.now() / 1000), again = AGAIN, cut = async () => {} } = {}) {
  const { input, caller, key, lang } = ctx, w = wordsOf(lang), dir = callerDir(caller, env)
  let kept = ctx.kept ?? { letters: {} }
  const keep = (next) => { kept = { ...kept, ...next }; ctx.keep(kept) }
  if (!kept.read) {
    // the law is weighed once, before the first letter; a silent core stops nothing: the person has read this very text
    const law = await judge('mail-out', `Subject: ${input.subject}\n<letter>\n${input.text}\n</letter>`, { env })
    if (law?.sells === true) throw said(w.sells(String(law.why ?? '').slice(0, 160)))
    keep({ read: true })
  }
  const letter = (address, more) => keep({ letters: { ...kept.letters, [address]: { ...kept.letters[address], ...more } } })
  /** One letter to its end → 'sent' | 'lost' | 'unsure'. The line may break at any word. */
  const out = async ({ box, password, smtp, address, raw, id, mark }) => {
    for (let i = 0; ; i++) {
      const more = i < again.length
      try { await smtp.verify() } catch (e) { if (forGood(e) || !more) throw e; await pause(again[i], ctx.signal); continue }
      mark('sending')
      await cut('before', address)
      try { await smtp.sendMail({ envelope: { from: box.address, to: [address] }, raw }) } catch (e) {
        if (nothingWent(e)) {
          mark('new')
          if (!forGood(e) && more) { await pause(again[i], ctx.signal); continue }
          mark('lost', String(e.response ?? e.message).replace(/\s+/g, ' ').slice(0, 120))
          return 'lost'
        }
        if (!box.keepsSent) { mark('unsure'); return 'unsure' }
        await pause(again[0], ctx.signal)
        if (!(await inSent(box, password, id))) { mark(more ? 'new' : 'unsure'); if (more) continue; return 'unsure' }
      }
      await cut('after', address)
      if (!box.keepsSent) await keepInSent(box, password, raw, id).catch(() => {}) // it went out; a copy that is missing breaks nothing
      mark('sent')
      return 'sent'
    }
  }
  const r = await withBox(caller, lang, async (box, password) => {
    const lost = {}, unsure = [], smtp = smtpOf(box, password)
    try {
      for (const address of new Set(input.to.map((t) => t.address.toLowerCase()))) {
        const id = messageIdOf(box.secret, key, address, box.address), tag = tagOf(box.secret, address)
        let had = kept.letters[address]
        if (had?.state === 'sending') {
          let there = await inSent(box, password, had.id)
          for (let i = 0; !there && box.keepsSent && i < 2; i++) { await pause(again[0], ctx.signal); there = await inSent(box, password, had.id) }
          if (there) letter(address, { state: 'sent' })
          else if (box.keepsSent) letter(address, { state: 'new' })
          else letter(address, { state: 'unsure' })
          had = kept.letters[address]
        }
        if (had && had.state !== 'new') { if (had.state === 'unsure') unsure.push(address); if (had.state === 'lost') lost[address] = had.why; continue }
        const day = new Date(now() * 1000).toDateString(), count = readJson(join(dir, 'day.json')), today = count?.day === day ? count.n : 0
        if (today >= box.perDay) throw said(w.cap(today))
        const at = now(), ms = Date.now(), raw = await letterRaw({ box, to: address, subject: input.subject, text: input.text, id, tag, at, thread: await talk(caller, address, key) })
        const end = await out({ box, password, smtp, address, raw, id, mark: (state, why) => letter(address, { id, tag, at, ms, state, ...(why ? { why } : {}) }) })
        if (end === 'sent') writeJson(dir, 'day.json', { day, n: today + 1 })
        if (end === 'lost') lost[address] = kept.letters[address].why
        if (end === 'unsure') unsure.push(address)
      }
      return { lost, unsure, sent: Object.values(kept.letters).filter((x) => x.state === 'sent').length }
    } finally { smtp.close() }
  }, { env })
  if (r.error) {
    const open = Object.entries(kept.letters).filter(([, l]) => l.state === 'unsure').map(([a]) => a)
    throw said(open.length ? w.unsure(open.join(', ')) : r.why)
  }
  const gone = Object.keys(r.lost)
  if (!r.sent) throw said(r.unsure.length ? w.unsure(r.unsure.join(', ')) : w.nobody(gone.map((a) => `${a} — ${r.lost[a]}`).join('; ')))
  // some went, some did not: the engine hears of each by its own line
  for (const a of gone) ctx.give?.({ id: `lost-${key}-${tagOf(key, a)}`, from: null, to: a, text: w.bounced(a), at: now() })
  for (const a of r.unsure) ctx.give?.({ id: `unsure-${key}-${tagOf(key, a)}`, from: null, to: a, text: w.unsure(a), at: now() })
  return ctx.answers ? { wait: now() + WAIT } : { sent: r.sent }
}
