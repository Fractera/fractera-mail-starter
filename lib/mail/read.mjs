// THE LETTERS COME IN PORTIONS (step 2.3): everything since the caller's day, a hundred at a time, a mark after each — a stop in the middle goes on from the mark. 🔒 The folder is opened read-only, so
// no letter becomes «read». Only heads here, without the subject; the words of a letter are fetched later, for the open senders alone, and no attached file ever.
import { closedBy, closedList, withoutClosed } from './closed.mjs'
import { hasLinks, headersOf, htmlWords } from './letter.mjs'
import { locked } from './lock.mjs'
import { marks, readBox } from './store.mjs'
import { headOf, HEADERS, putPortion } from './threads.mjs'

export const PORTION = 100
const TEXT = 16_384
/** An HTML letter begins with its styles, tens of kilobytes of them before the first word: with 16 KB such a letter had no text at all (step 3.2). */
const HTML = 262_144
/** The first moment of the caller's day on this computer's clock. */
export const dayStart = (since) => { const [y, m, d] = since.split('-').map(Number); return new Date(y, m - 1, d) }

/**
 * @param {{ whole?: boolean, still?: () => Promise<void>, progress?: (p: { total: number, done: number }) => Promise<void>, cut?: (where: string) => void }} [o] `whole` — the first pass: how many letters there are and how many were read is counted from the
 * folder itself, so a stop does not spoil the count; `still` — this server still holds the box; `cut` — the tests stop the power there. → how many letters came
 */
export async function readNew(caller, client, folders, { env, whole = false, still = async () => {}, progress = async () => {}, cut = () => {} } = {}) {
  const box = await readBox(caller, env), of = { caller, box: box.id }, from = dayStart(box.since), work = [], read = await marks(of, env)
  let came = 0, total = 0, done = 0
  for (const f of folders) {
    const lock = await client.getMailboxLock(f.path, { readOnly: true })
    try {
      const v = String(client.mailbox.uidValidity), mark = read.find((m) => m.folder === f.path && m.v === v), last = mark?.last ?? 0
      // the server's day may begin at another hour than ours: a day more is asked, the clock of each letter decides
      const all = client.mailbox.exists ? ((await client.search({ since: new Date(from.getTime() - 86_400_000), uid: `${whole ? 1 : last + 1}:*` }, { uid: true })) || []).sort((a, b) => a - b) : [], uids = all.filter((u) => u > last)
      total += all.length; done += all.length - uids.length
      // the server gave the folder other numbers: all of it is counted anew
      work.push({ f, v, uids, shut: mark?.shut ?? {} })
    } finally { lock.release() }
  }
  await progress({ total, done })
  for (const w of work) for (let i = 0; i < w.uids.length; i += PORTION) {
    if (!(await readBox(caller, env))?.on) return came
    await still()
    const { f, v, uids } = w, lock = await client.getMailboxLock(f.path, { readOnly: true })
    try {
      const part = uids.slice(i, i + PORTION), msgs = await client.fetchAll(part.join(','), { uid: true, flags: true, internalDate: true, size: true, ...(box.google ? { labels: true, threadId: true } : {}), headers: HEADERS }, { uid: true })
      const heads = msgs.map((m) => headOf(m, f, box)).filter((h) => h.mail.at * 1000 >= from.getTime())
      cut('before the mark')
      w.shut = await putPortion(caller, box, { folder: f.path, v, last: part.at(-1), was: w.shut }, heads, await closedList(caller, env), env)
      came += heads.length; done += part.length
      await progress({ total, done })
      cut('after the mark')
    } finally { lock.release() }
  }
  return came
}

/**
 * 🔒 Before a letter is opened for a person: heads alone, and whoever is closed NOW stays behind, before the subject. @param {number[]} uids
 * @returns {Promise<{ heads: ReturnType<typeof headOf>[], shut: number }>}
 */
export async function openHeads(client, path, uids, closed, box) {
  if (!uids.length) return { heads: [], shut: 0 }
  const lock = await client.getMailboxLock(path, { readOnly: true })
  try {
    const all = (await client.fetchAll(uids.join(','), { uid: true, flags: true, internalDate: true, size: true, ...(box.google ? { labels: true, threadId: true } : {}), headers: HEADERS }, { uid: true })).map((m) => headOf(m, { path }, box)).filter((h) => !h.draft)
    const heads = all.filter((h) => !closedBy(closed, { addresses: [h.from, ...(h.mail.me ? h.to : [])].filter(Boolean), folders: h.folders }))
    return { heads, shut: all.length - heads.length }
  } finally { lock.release() }
}

/** Which of these letters, all of one folder, have a key or a code in them: what the base knows, and the words of those nobody judged yet are read and judged now. The folder must not be held by whoever asks. @returns {Promise<Set<number>>} their uids */
export async function secretsIn(client, path, mails, closed) {
  const { known, ask } = await closed.access(mails), out = new Set(mails.filter((x) => known.has(x.n)).map((x) => x.u))
  if (ask.length) for (const [u, l] of await wordsOfMails(client, path, ask, closed)) if (l.access) out.add(u)
  return out
}
/** Who wrote these marks and under what subject, for whoever is open now; what a subject carries of a closed sender goes. → by uid; one that is not there is closed or gone. @returns {Promise<Map<number, { who: string, address: string, subject: string }>>} */
export async function facesOf(client, path, mails, closed, box) {
  const { heads } = await openHeads(client, path, mails.map((x) => x.u), closed, box), out = new Map()
  if (!heads.length) return out
  const secret = await secretsIn(client, path, heads.map((h) => h.mail), closed), lock = await client.getMailboxLock(path, { readOnly: true })
  try { for (const m of await client.fetchAll(heads.map((h) => h.mail.u).join(','), { uid: true, envelope: true }, { uid: true })) { const from = m.envelope?.from?.[0], address = String(from?.address ?? '').toLowerCase(), l = locked({ from: { name: from?.name, address }, subject: withoutClosed(closed, { subject: m.envelope?.subject ?? '', text: '' }).subject }, { shut: secret.has(m.uid) }); out.set(m.uid, { who: l.from.name || address, address, subject: l.subject }) } } finally { lock.release() }
  return out
}
/** The subjects alone. */
export const subjectsOf = async (...a) => new Map([...await facesOf(...a)].map(([u, x]) => [u, x.subject]))

/** The part of a letter that holds its words, the names of what is attached, and beside each name (`parts`) its type and its size as a file: base64 is a third longer. */
function partsOf(node, out = { plain: null, html: null, files: [], parts: [] }) {
  const name = node?.dispositionParameters?.filename ?? node?.parameters?.name
  if (node?.childNodes?.length) for (const c of node.childNodes) partsOf(c, out)
  else if (node?.disposition === 'attachment' || (name && !/^text\/(plain|html)$/.test(node?.type ?? ''))) { if (name) { out.files.push(String(name).slice(0, 120)); out.parts.push({ type: String(node.type ?? ''), size: Number.isFinite(node.size) ? Math.round(/base64/i.test(node.encoding ?? '') ? node.size * 57 / 78 : node.size) : null }) } } else if (node?.type === 'text/plain') out.plain ??= node.part ?? '1'
  else if (node?.type === 'text/html') out.html ??= node.part ?? '1'
  return out
}
const drain = async (stream) => { const parts = []; for await (const c of stream) parts.push(c); return Buffer.concat(parts).toString('utf8') }

/**
 * The letters of these marks, all of one folder: who, the subject, the sender's own words, names of files. What they carry of a closed sender is cut here, so nothing after this place ever sees it.
 * 🔒 Every one of them leaves this place LOCKED (lock.mjs), the person's own too: a secret in it is `[hidden]`; one that is itself a key, a login or a code comes with `access` and no text, no subject, no names of files. The base knows some of these already, and their words are not asked for. `short` — the part was longer than what was read; `links` — a web address stands in it; `more` — an HTML part that was not read. @param {{ u: number, n: string, me?: true }[]} mails @returns {Promise<Map<number, { from: { name: string | null, address: string }, subject: string, text: string | null, access?: true, headers: Record<string, string>, files: string[], links: boolean, more?: string }>>}
 */
export async function wordsOfMails(client, path, mails, closed, { bytes = TEXT } = {}) {
  const out = new Map(), { known } = await closed.access(mails), secret = new Set(mails.filter((x) => known.has(x.n)).map((x) => x.u)), lock = await client.getMailboxLock(path, { readOnly: true })
  try {
    for (const m of await client.fetchAll(mails.map((x) => x.u).join(','), { uid: true, envelope: true, bodyStructure: true, headers: HEADERS }, { uid: true })) {
      const p = partsOf(m.bodyStructure), part = p.plain ?? p.html, from = m.envelope?.from?.[0], to = m.envelope?.to?.[0]
      const face = { from: { name: from?.name || null, address: String(from?.address ?? '').toLowerCase() }, ...(to?.address ? { to: { name: to.name || null, address: to.address.toLowerCase() } } : {}), headers: headersOf(m.headers) }
      if (secret.has(m.uid)) { out.set(m.uid, locked({ ...face, links: false }, { shut: true })); continue }
      const most = p.plain ? bytes : HTML
      let raw = part ? await drain((await client.download(String(m.uid), part, { uid: true, maxBytes: most })).content) : ''
      const short = Buffer.byteLength(raw) >= most - 4
      const links = hasLinks(raw, !p.plain), more = p.plain && p.html && !links ? { more: p.html } : {}
      if (!p.plain && p.html) raw = htmlWords(raw)
      const words = withoutClosed(closed, { subject: m.envelope?.subject ?? '', text: raw })
      out.set(m.uid, locked({ ...face, files: p.files, parts: p.parts, links, ...more, ...(short ? { short } : {}), ...words }))
    }
  } finally { lock.release() }
  return out
}

/** The other part of an urgent letter (step 4.2): a button in the HTML part may hold an address that the plain words do not have. Only yes or no comes back. */
export async function linksOf(client, path, uid, part) {
  const lock = await client.getMailboxLock(path, { readOnly: true })
  try { return hasLinks(await drain((await client.download(String(uid), part, { uid: true, maxBytes: HTML })).content), true) } finally { lock.release() }
}
