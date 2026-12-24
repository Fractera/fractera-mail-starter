// ONE LOOK AT THE BOX (core step 1011-7; Roma, 2026-12-24, Telegram 4167: «почта должна проверять письма прежде всего с целью ответа»). Everything new in every folder that may hold an answer, the
// spam first of all — a site's form lands there. It has no timer: the engine that waits asks how its letter is every ten minutes, and that question is the look; nobody waits — nobody looks.
// 🔒 A letter is read as words alone: no link of it is opened, no file is fetched. 🔒 What is given to a job: an answer proven by code, a notice that a letter did not arrive, and — said to be a
// stranger's, `to` empty — a letter that may be an answer. Nothing else of the box leaves it or is written down.
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { simpleParser } from 'mailparser'
import { callerDir, foldersOf, openImap, readJson, withBox, writeJson } from './box.mjs'
import { think } from './think.mjs'
import { ownWords, whose } from './whose.mjs'
import { wordsOf } from './words.mjs'

const EVERY = 9 * 60
const LETTER = 512 * 1024
const HEADERS = ['references', 'in-reply-to', 'delivered-to', 'x-original-to', 'auto-submitted', 'x-autoreply', 'x-autorespond', 'precedence', 'list-id', 'list-unsubscribe', 'authentication-results', 'x-failed-recipients', 'content-type']
const TRIES = 5
const IDS = /<[^<>\s]+>/g

/** The headers of a letter, unfolded; of a repeated one the topmost — it is our own server's. Pure. */
export function headersOf(buffer) {
  const out = new Map()
  for (const line of String(buffer ?? '').replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const m = /^([A-Za-z0-9-]+):\s*(.*)$/.exec(line), k = m?.[1].toLowerCase()
    if (k) out.set(k, ['delivered-to', 'x-original-to'].includes(k) && out.has(k) ? `${out.get(k)}, ${m[2]}` : out.get(k) ?? m[2])
  }
  return out
}
const addresses = (v) => String(v ?? '').match(/[^\s<>,;"]+@[^\s<>,;"]+/g) ?? []
/** What code needs to know of a letter. @returns {import('./whose.mjs').Came} */
export function cameOf(msg, spam) {
  const e = msg.envelope ?? {}, headers = headersOf(msg.headers), list = (a) => (a ?? []).map((x) => x.address).filter(Boolean), from = e.from?.[0] ?? null
  const at = Math.floor(new Date(msg.internalDate ?? e.date ?? Date.now()).getTime() / 1000), refs = [...(`${headers.get('references') ?? ''} ${headers.get('in-reply-to') ?? ''} ${e.inReplyTo ?? ''}`.match(IDS) ?? [])]
  return { id: e.messageId || `<none-${createHash('sha256').update(`${from?.address} ${e.date} ${e.subject}`).digest('hex').slice(0, 24)}>`, from: from?.address?.toLowerCase() ?? null, name: from?.name || null, to: [...list(e.to), ...list(e.cc), ...addresses(headers.get('delivered-to')), ...addresses(headers.get('x-original-to'))], refs, at, spam, headers, type: String(headers.get('content-type') ?? '').toLowerCase() }
}
/** The words of a letter, and the names of what is attached. */
async function read(client, uid, lang) {
  const msg = await client.fetchOne(String(uid), { source: { start: 0, maxLength: LETTER } }, { uid: true })
  if (!msg) return null
  const mail = await simpleParser(msg.source, { skipImageLinks: true, skipTextToHtml: true }), files = (mail.attachments ?? []).map((a) => a.filename).filter(Boolean)
  return { raw: msg.source.toString('latin1'), text: [ownWords(mail.text ?? ''), files.length ? wordsOf(lang).attached(files.join(', ').slice(0, 300)) : ''].filter(Boolean).join('\n\n').slice(0, 7900) }
}

const busy = new Map()
/**
 * Looks at the caller's box, one look at a time. `jobs` — the keeper of the jobs: whose letters went out, and to whom an answer is given.
 * @returns {Promise<{ found: number, error?: string }>}
 */
export function lookNow(caller, jobs, deps = {}) {
  if (!busy.has(caller)) busy.set(caller, look(caller, jobs, deps).catch((e) => ({ found: 0, error: String(e?.message ?? e).slice(0, 200) })).finally(() => busy.delete(caller)))
  return busy.get(caller)
}

async function look(caller, jobs, { env = process.env, judge = think, now = () => Math.floor(Date.now() / 1000) }) {
  const mine = jobs.of(caller, 'mail').filter((j) => ['waiting', 'done', 'running'].includes(j.state)), lang = mine.at(-1)?.lang ?? 'en'
  const sent = mine.flatMap((j) => Object.entries(j.kept?.letters ?? {}).filter(([, l]) => l.state === 'sent').map(([address, l]) => ({ key: j.key, address, id: l.id, tag: l.tag, at: l.at, ms: l.ms, subject: j.input.subject })))
  if (!sent.length) return { found: 0 }
  const dir = callerDir(caller, env), had = readJson(join(dir, 'look.json')) ?? {}, marks = { ...had.folders }, first = Math.min(...sent.map((s) => s.at))
  let found = 0
  const r = await withBox(caller, lang, async (box, password) => {
    const client = await openImap(box, password)
    try {
      const { look: folders } = await foldersOf(client), doubts = []
      for (const f of folders) {
        const lock = await client.getMailboxLock(f.path).catch(() => null)
        if (!lock) continue
        try {
          const v = String(client.mailbox.uidValidity), next = client.mailbox.uidNext, mark = marks[f.path]?.v === v ? marks[f.path] : null
          if (mark && mark.next >= next && !mark.again?.length) continue
          const range = mark ? [...(mark.again ?? []).map((x) => x.uid), ...(mark.next < next ? [`${mark.next}:*`] : [])].join(',') : ((await client.search({ since: new Date((first - 86_400) * 1000) }, { uid: true })) || []).join(',')
          const again = [], out = [], letters = range ? (await client.fetchAll(range, { uid: true, envelope: true, internalDate: true, headers: HEADERS }, { uid: true })).filter((m) => !mark || m.uid >= mark.next || mark.again?.some((x) => x.uid === m.uid)) : []
          for (const m of letters) {
            const c = cameOf(m, f.spam)
            let w = whose(c, sent, box), body = null
            if (w.sort === 'none' && /report|mailer-daemon|postmaster/i.test(`${c.type} ${c.from}`)) { // a notice names our letter inside itself
              body = await read(client, m.uid, lang)
              const s = sent.find((x) => body?.raw.includes(x.id))
              if (s) w = { sort: 'notice', by: 'reply', sent: s }
            }
            if (w.sort === 'none' || w.sort === 'robot') continue
            body ??= await read(client, m.uid, lang)
            if (!body) continue
            if (w.sort === 'notice') {
              if (/^action:\s*(delayed|relayed|delivered|expanded)/im.test(body.raw)) continue
              if (jobs.give(caller, w.sent.key, { id: c.id, from: null, to: w.sent.address, text: wordsOf(lang).bounced(w.sent.address), at: c.at })) found++
            } else if (w.sort === 'answer') {
              if (jobs.give(caller, w.sent.key, { id: c.id, from: c.from, to: w.sent.address, ...(c.name ? { name: c.name } : {}), text: body.text || '—', at: c.at, ...(f.spam ? { spam: true } : {}) })) found++
              if (f.spam) out.push(m.uid)
            } else doubts.push({ c, m, f, body, again, tries: mark?.again?.find((x) => x.uid === m.uid)?.tries ?? 0 })
          }
          // a proven answer leaves the spam, so that the next one of the same person is not lost
          if (out.length && box.moves) await client.messageMove(out.join(','), 'INBOX', { uid: true }).catch(() => {})
          marks[f.path] = { v, next, again }
        } finally { lock.release() }
      }
      return { doubts }
    } finally { client.close() }
  }, { env })
  if (r.error) { writeJson(dir, 'look.json', { ...had, tried: now(), error: r.error, why: r.why }); return { found, error: r.error } }
  for (const { c, m, body, again, tries } of r.doubts) {
    const asked = [...new Map(sent.map((s) => [s.address, s])).values()].slice(-30)
    const d = await judge('mail-in', `We wrote to:\n${asked.map((s, i) => `${i + 1}. ${s.address} — «${s.subject}»`).join('\n')}\n\nA letter came. From: ${c.name ?? ''} ${c.from ?? ''}\n<letter>\n${body.text.slice(0, 1500)}\n</letter>`, { env })
    if (!d) { if (tries + 1 < TRIES) again.push({ uid: m.uid, tries: tries + 1 }); continue }
    const s = d.may === true && Number.isInteger(d.which) ? asked[d.which - 1] : null
    if (s && jobs.give(caller, s.key, { id: c.id, from: c.from, to: null, ...(c.name ? { name: c.name } : {}), text: body.text || '—', at: c.at, ...(c.spam ? { spam: true } : {}) })) found++
  }
  writeJson(dir, 'look.json', { at: now(), folders: marks })
  return { found }
}

/** The caller asks how its letter is: what the last look was, and a new one begins by itself when it is time. */
export function lookSoon(caller, jobs, { env = process.env, now = () => Math.floor(Date.now() / 1000), ...deps } = {}) {
  const had = readJson(join(callerDir(caller, env), 'look.json'))
  if (now() - Math.max(had?.at ?? 0, had?.tried ?? 0) >= EVERY) void lookNow(caller, jobs, { env, now, ...deps })
  return had?.at ? { looked: had.at, ...(had.error ? { trouble: had.why } : {}) } : had?.why ? { trouble: had.why } : null
}

/** The letters of the talk with this correspondent so far, the last one heard at the end: a new letter answers it. */
export function talkWith(caller, address, key, jobs) {
  const all = jobs.of(caller, 'mail').filter((j) => j.key !== key).flatMap((j) => {
    const l = j.kept?.letters?.[address]
    return [...(l?.state === 'sent' ? [{ id: l.id, at: l.at }] : []), ...(j.items ?? []).filter((x) => x.to === address && x.from && /^<[^<>\s]+>$/.test(x.id)).map((x) => ({ id: x.id, at: x.at }))]
  })
  return all.sort((a, b) => a.at - b.at).map((x) => x.id)
}
