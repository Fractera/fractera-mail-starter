// WHAT IS KEPT OF A CALLER'S MAIL (steps 2.3, 10.1, 10.3; the agreed page «Что она помнит»): eleven tables of this element's own base (schema.mjs), and this file alone reads and writes them. 🔒 A caller is its key, never the
// request. The words of a letter are not here: a row holds who, the gist, a day, a sum and labels while its mailbox is connected; of a mailing its sender, subject, second and one line, 30 days, at most 1000 (`offers.mjs`); the
// rule «offers» deleted — only the count, as of a closed letter.
import { storeHeaders } from '../fractera/store-key.mjs'
import { dropMoved, oldBoxes } from './move.mjs'
import { boxOf, hash } from './names.mjs'
import { SCHEMA } from './schema.mjs'
import { stayOn } from './stay-on.mjs'
import { numbersOfTrial } from './trial-list.mjs'

export const now = () => Math.floor(Date.now() / 1000)

// ── THE BASE (step 10.1) ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// The door of the node's data layer takes ONE statement a call and has no transaction. So 🔒 nobody reads a row, changes it and writes it back: a writer is one statement that names its own columns, and a door and a look
// never lose each other's word. Many rows go in one statement, as JSON. The order of the statements is the order of safety: letters first, the mark of the folder after them — a stop between two of them repeats, and a repeat changes nothing.

/** The base did not answer, or has no key for us: nothing was said about the statement. `code` — for the doors. */
export class StoreSilent extends Error { constructor(why) { super(`the base of the node is silent: ${why}`); this.code = 'store_silent' } }
const MANY = 500, SLOW = 15_000
export const JOB_DAYS = 90 * 86_400
const made = (globalThis.__mailBase ??= new Map())
const homeOfBase = (env = process.env) => String(env.REMOTE_DATA_URL ?? '').trim().replace(/\/+$/, '')

/** @returns {Promise<{ rows: any[], changes: number }>} 🔒 What a statement carried stands in no error: only its first words and what the base said of it. */
async function send(sql, params, env = process.env) {
  const url = homeOfBase(env), headers = storeHeaders(env)
  if (!url || !Object.keys(headers).length) throw new StoreSilent('no address or key of it here')
  let r, b
  try {
    r = await fetch(`${url}/db/migrate`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ sql, params }), signal: AbortSignal.timeout(SLOW) })
    b = await r.json()
  } catch (e) { throw new StoreSilent(String(e?.cause?.code ?? e?.name)) }
  if (r.ok) return { rows: b.rows ?? [], changes: b.changes ?? 0 }
  const why = String(b?.error ?? '').slice(0, 160)
  // a busy base and a refused key say nothing of the statement; an error of SQL is a defect of ours and must be seen
  if (!/^(?:SqliteError|RangeError|TypeError)/.test(why) || /SQLITE_BUSY|database is locked/i.test(why)) throw new StoreSilent(`HTTP ${r.status}`)
  throw new Error(`the base refused «${sql.slice(0, 60)}»: ${why}`)
}
/** A box that lay in a file (move.mjs) becomes its row, on hold: its letters wait for the trial. A caller that has a box in the base already keeps it: the base is newer than the file. The file is renamed only when the row is seen. */
async function bring({ caller, address, account, at, moved }, env) {
  await send('INSERT INTO mail_boxes (caller, box, address, account, at, hold) SELECT ?, ?, ?, ?, ?, 1 WHERE NOT EXISTS (SELECT 1 FROM mail_boxes WHERE caller = ?)', [caller, boxOf(caller, address), address, JSON.stringify(account), at, caller], env)
  if ((await send('SELECT 1 AS yes FROM mail_boxes WHERE caller = ? LIMIT 1', [caller], env)).rows.length) moved()
}
/** The tables are made once in the life of a server, and the old boxes come into them before anything is asked; a base that was silent is asked again. */
const ready = (env = process.env) => {
  const at = homeOfBase(env)
  if (!made.has(at)) made.set(at, (async () => { for (const s of SCHEMA) await send(s, [], env); for (const b of oldBoxes(env)) await bring(b, env) })().catch((e) => { made.delete(at); throw e }))
  return made.get(at)
}
const run = async (sql, params, env) => { await ready(env); return send(sql, params, env) }

/** Columns that hold JSON: a list is never empty of itself, an object may be absent. */
const LISTS = new Set(['sent_to', 'files', 'numbers', 'said']), OBJECTS = new Set(['offer', 'answers', 'guess', 'fixed', 'rules', 'refs', 'marks', 'word', 'account', 'look', 'labels', 'offers', 'shut', 'body', 'trouble', 'counts'])
const FLAGS = new Set(['mine', 'spam', 're', 'proven', 'links', 'request', 'urgent', 'steps', 'sure', 'live', 'hold', 'answered', 'picked', 'wrong'])
const NAME = /^[a-z_]{1,20}$/
const named = (cols) => { for (const c of cols) if (!NAME.test(c)) throw new Error('no such column'); return cols }
/** A column out of a row of the JSON list `v`. A JSON `null` is no value. */
const out = (c) => (LISTS.has(c) ? `coalesce(nullif(v.value->'${c}', 'null'), '[]')` : OBJECTS.has(c) ? `nullif(v.value->'${c}', 'null')` : `v.value->>'${c}'`)
/** A row as the code reads it. */
const rowOf = (r) => Object.fromEntries(Object.entries(r).map(([k, x]) => [k, x === null ? null : LISTS.has(k) || OBJECTS.has(k) ? JSON.parse(x) : FLAGS.has(k) ? x === 1 : x]))
const inParts = async (rows, one) => { let n = 0; for (let i = 0; i < rows.length; i += MANY) n += (await one(JSON.stringify(rows.slice(i, i + MANY)))).changes; return n }

/** @typedef {{ caller: string, box: string }} Of whose, and which mailbox */
const HEAD = ['letter', 'thread', 'mid', 'folder', 'uid', 'head', 'mine', 'spam', 're', 'at', 'got_at', 'address', 'sent_to', 'proven', 'job', 'answers']
/** The letters of a portion. One that stands already only moves: its record, its marks and its debts stay. One that its person put from the mail into the spam is thrown out (`left_at`), one they took back is not. @param {Of} of @returns {Promise<number>} */
export const putHeads = (of, rows, env = process.env) => inParts(rows, (json) => run(`INSERT INTO mail_letters (caller, box, ${HEAD.join(', ')}) SELECT ?, ?, ${HEAD.map(out).join(', ')} FROM json_each(?) AS v WHERE true
  ON CONFLICT (caller, box, letter) DO UPDATE SET folder = excluded.folder, uid = excluded.uid, spam = excluded.spam, mine = max(mine, excluded.mine),
  left_at = CASE WHEN excluded.spam = 0 THEN NULL WHEN spam = 0 THEN ? ELSE left_at END`, [of.caller, of.box, json, now()], env))
/** Writes these columns of these letters and no other. `owed` — only where that debt still stands: a second answer changes nothing; `there` — only where this column still holds something: what was taken away meanwhile does not come back. @param {Of} of @param {string[]} cols @param {any[]} rows each with its `letter` */
export const setLetters = (of, cols, rows, { owed, there } = {}, env = process.env) => inParts(rows, (json) => run(`UPDATE mail_letters SET ${named(cols).map((c) => `${c} = ${out(c)}`).join(', ')} FROM json_each(?) AS v
  WHERE caller = ? AND box = ? AND letter = v.value->>'letter'${owed ? ` AND ${named([owed])[0]} IS NULL` : ''}${there ? ` AND ${named([there])[0]} IS NOT NULL` : ''}`, [json, of.caller, of.box], env))
/** The rules of a talk are put and taken one by one, `{ add, drop }`: a door that keeps a rule and a look that sorts never lose each other's. */
const MERGED = `(SELECT json_group_array(x.value) FROM (SELECT value FROM json_each(coalesce(mail_talks.rules, '[]')) WHERE value NOT IN (SELECT value FROM json_each(v.value->'rules'->'drop'))
  UNION ALL SELECT value FROM json_each(v.value->'rules'->'add') WHERE value NOT IN (SELECT value FROM json_each(coalesce(mail_talks.rules, '[]')))) AS x)`
/** The same for talks. @param {Of} of @param {string[]} cols @param {any[]} rows each with its `thread` */
export const setTalks = (of, cols, rows, env = process.env) => inParts(rows, (json) => run(`UPDATE mail_talks SET ${named(cols).map((c) => `${c} = ${c === 'rules' ? MERGED : out(c)}`).join(', ')} FROM json_each(?) AS v
  WHERE caller = ? AND box = ? AND thread = v.value->>'thread'`, [json, of.caller, of.box], env))
/** The talks of a portion, after its letters: a new one has no order yet, one that stands gets its hour. @param {Of} of */
export const putTalks = (of, rows, env = process.env) => inParts(rows, (json) => run(`INSERT INTO mail_talks (caller, box, thread, last, at, refs, touched) SELECT ?, ?, v.value->>'thread', '', v.value->>'at', ${out('refs')}, v.value->>'touched' FROM json_each(?) AS v WHERE true
  ON CONFLICT (caller, box, thread) DO UPDATE SET at = max(at, excluded.at), refs = excluded.refs, touched = excluded.touched`, [of.caller, of.box, json], env))
/** What a card is made of, in the order it came: talks, letters, replies that went out by us. @param {Of} of @param {string[]} [threads] these alone */
export async function cardRows(of, threads, env = process.env) {
  const some = threads ? ' AND thread IN (SELECT value FROM json_each(?))' : '', params = [of.caller, of.box, ...(threads ? [JSON.stringify(threads)] : [])], all = async (sql) => (await run(sql, params, env)).rows.map(rowOf)
  const [talks, mails, sent] = await Promise.all([all(`SELECT * FROM mail_talks WHERE caller = ? AND box = ?${some} ORDER BY rowid`),
    all(`SELECT letter, thread, folder, uid, mid, at, mine, spam, head, re, label, got_at, seen_at, said, sorted_at, state, gist, term, amount, files, kind, proven, links FROM mail_letters WHERE caller = ? AND box = ?${some} ORDER BY rowid`),
    all(`SELECT thread, mid, at FROM mail_jobs WHERE caller = ? AND box = ? AND state = 'sent' AND thread IS NOT NULL${some} ORDER BY at, rowid`)])
  return { talks, mails, sent }
}
/** The talks that hold one of these letters or name it. @param {Of} of @returns {Promise<string[]>} */
export const talksWith = async (of, mids, env = process.env) => { const list = JSON.stringify(mids), me = [of.caller, of.box, list]; return (await run(`SELECT thread FROM mail_letters WHERE caller = ? AND box = ? AND mid IN (SELECT value FROM json_each(?))
  UNION SELECT thread FROM mail_talks WHERE caller = ? AND box = ? AND EXISTS (SELECT 1 FROM json_each(refs) AS r WHERE r.value IN (SELECT value FROM json_each(?)))`, [...me, ...me], env)).rows.map((r) => r.thread) }
/** Every letter in one row alone, by its talk: who waits, else what the lock closed by its last letter, else a mailing, else the rest. @param {Of} of @returns {Promise<Record<string, number>>} */
export const rowsByKind = async (of, env = process.env) => Object.fromEntries((await run(`SELECT CASE WHEN t.state IN ('wait_me', 'act') THEN 'important' WHEN l.kind = 'access' THEN 'access' WHEN t.topic = 'mailings' THEN 'mailings' ELSE 'rest' END AS row, sum(l.many) AS n
  FROM (SELECT thread, kind, row_number() OVER (PARTITION BY thread ORDER BY head = 'auto', at DESC, uid DESC) AS place, count(*) OVER (PARTITION BY thread) AS many FROM mail_letters WHERE caller = ? AND box = ?) AS l
  LEFT JOIN mail_talks AS t ON t.caller = ? AND t.box = ? AND t.thread = l.thread WHERE l.place = 1 GROUP BY 1`, [of.caller, of.box, of.caller, of.box], env)).rows.map((r) => [r.row, r.n]))
/** Letters of theirs that still wait: nobody sorted them yet, or their talk waits for the person. @param {Of} of */
export const waitingRows = async (of, env = process.env) => (await run(`SELECT letter, thread, folder, uid, at FROM mail_letters AS l WHERE caller = ? AND box = ? AND mine = 0 AND left_at IS NULL
  AND (sorted_at IS NULL OR EXISTS (SELECT 1 FROM mail_talks AS t WHERE t.caller = l.caller AND t.box = l.box AND t.thread = l.thread AND t.state IN ('wait_me', 'act')))`, [of.caller, of.box], env)).rows
/** Every letter of the talks in which one was thrown out. @param {Of} of */
export const leftTalks = async (of, env = process.env) => (await run('SELECT * FROM mail_letters WHERE caller = ? AND box = ? AND thread IN (SELECT thread FROM mail_letters WHERE caller = ? AND box = ? AND left_at IS NOT NULL) ORDER BY at, uid', [of.caller, of.box, of.caller, of.box], env)).rows.map(rowOf)
/** Letters go whole; their talks after them, and a talk that a stop left without letters goes too. @param {Of} of */
export const dropLetters = async (of, letters, env = process.env) => { await oweGone(of, letters, env); return run('DELETE FROM mail_letters WHERE caller = ? AND box = ? AND letter IN (SELECT value FROM json_each(?))', [of.caller, of.box, JSON.stringify(letters)], env) }
/** Their vectors are to be forgotten: written down before the rows go. `letters` — null: all of the box. @param {Of} of */
const oweGone = (of, letters, env) => run(`INSERT INTO mail_gone (letter, at) SELECT box || '-' || letter, ? FROM mail_letters WHERE caller = ? AND box = ? AND vector_at IS NOT NULL${letters ? ' AND letter IN (SELECT value FROM json_each(?))' : ''} ON CONFLICT (letter) DO NOTHING`, [now(), of.caller, of.box, ...(letters ? [JSON.stringify(letters)] : [])], env)
export const goneVectors = async (most, env = process.env) => (await run('SELECT letter FROM mail_gone ORDER BY at, letter LIMIT ?', [most], env)).rows.map((r) => r.letter)
export const dropGone = (names, env = process.env) => run('DELETE FROM mail_gone WHERE letter IN (SELECT value FROM json_each(?))', [JSON.stringify(names)], env)
/** The living letters that have a record and no vector, the newest first. @param {Of} of */
export const vectorsOwed = async (of, most, env = process.env) => (await run("SELECT * FROM mail_letters WHERE caller = ? AND box = ? AND sorted_at IS NOT NULL AND kind = 'letter' AND spam = 0 AND coalesce(vector_at, 0) = 0 ORDER BY at DESC, uid DESC LIMIT ?", [of.caller, of.box, most], env)).rows.map(rowOf)
export const dropEmptyTalks = (of, env = process.env) => run('DELETE FROM mail_talks WHERE caller = ? AND box = ? AND NOT EXISTS (SELECT 1 FROM mail_letters AS l WHERE l.caller = mail_talks.caller AND l.box = mail_talks.box AND l.thread = mail_talks.thread)', [of.caller, of.box], env)
/** A mailing nobody needs names nobody. @param {Of} of @param {string[]} letters */
export const eraseSenders = (of, letters, env = process.env) => run("UPDATE mail_letters SET address = NULL, who = NULL, sent_to = '[]' WHERE caller = ? AND box = ? AND mine = 0 AND letter IN (SELECT value FROM json_each(?))", [of.caller, of.box, JSON.stringify(letters)], env)
/** One letter that went out by us; told twice it is one. */
export const putJob = (of, { job, address, name = null, mid, state, at, thread = null, gist = null, language = null, why = null, ended_at = null }, env = process.env) => run(`INSERT INTO mail_jobs (caller, box, job, address, name, mid, state, at, thread, gist, language, why, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (caller, job, address) DO UPDATE SET name = coalesce(excluded.name, name), mid = excluded.mid, state = CASE WHEN letter IS NULL THEN excluded.state ELSE 'sent' END, at = excluded.at, thread = coalesce(excluded.thread, thread), gist = coalesce(excluded.gist, gist), language = coalesce(excluded.language, language), why = excluded.why, ended_at = coalesce(ended_at, excluded.ended_at)`, [of.caller, of.box, job, address, name, mid, state, at, thread, gist, language, why, ended_at], env)
/** 🔒 The letter itself lies in the box: it went, whatever was known of it before, and its number is written down. @param {Of} of */
export const seeJobs = (of, env = process.env) => { const it = (c) => `(SELECT l.${c} FROM mail_letters AS l WHERE l.caller = mail_jobs.caller AND l.box = mail_jobs.box AND l.mid = mail_jobs.mid AND l.mine = 1 LIMIT 1)`; return run(`UPDATE mail_jobs SET state = 'sent', why = NULL, letter = ${it('letter')}, thread = ${it('thread')} WHERE caller = ? AND box = ? AND letter IS NULL AND ${it('letter')} IS NOT NULL`, [of.caller, of.box], env) }
/** One job: a row for each address that was tried, and how many answers to it nobody was told of yet. */
export const jobRows = async (caller, job, env = process.env) => (await run('SELECT box, address, state, at, letter, thread, why, ended_at FROM mail_jobs WHERE caller = ? AND job = ? ORDER BY rowid', [caller, job], env)).rows
export const countAnswers = async (caller, job, env = process.env) => (await run("SELECT count(*) AS n FROM mail_letters WHERE caller = ? AND told_at IS NULL AND answers->>'job' = ?", [caller, job], env)).rows[0].n
/** What a job names is known for 90 days after its end; a job nobody asked about any more ends with its wait. */
export const endJob = (caller, job, env = process.env) => run('UPDATE mail_jobs SET ended_at = ? WHERE caller = ? AND job = ? AND ended_at IS NULL', [now(), caller, job], env)
export const dropJobs = (of, env = process.env) => run('DELETE FROM mail_jobs WHERE caller = ? AND box = ? AND coalesce(ended_at, at + ?) <= ?', [of.caller, of.box, JOB_DAYS, now() - JOB_DAYS], env)
/** What the caller said of the letters of its jobs, for those that have no record yet: no model reads them. @param {Of} of @returns {Promise<Map<string, { gist: string, language: string | null, address: string, name: string | null }>>} by the number of the letter */
export const jobGists = async (of, env = process.env) => new Map((await run('SELECT l.letter, j.gist, j.language, j.address, j.name FROM mail_letters AS l JOIN mail_jobs AS j ON j.caller = l.caller AND j.box = l.box AND j.mid = l.mid WHERE l.caller = ? AND l.box = ? AND l.sorted_at IS NULL AND l.mine = 1 AND j.gist IS NOT NULL', [of.caller, of.box], env)).rows.map(({ letter, ...r }) => [letter, r]))
/** Which letters of ours these numbers are: the job and to whom it wrote. @param {Of} of @returns {Promise<Map<string, { job: string, address: string }>>} */
export const jobsOf = async (of, mids, env = process.env) => new Map(mids.length ? (await run('SELECT mid, job, address FROM mail_jobs WHERE caller = ? AND box = ? AND mid IN (SELECT value FROM json_each(?))', [of.caller, of.box, JSON.stringify(mids)], env)).rows.map(({ mid, ...r }) => [mid, r]) : [])
/** A letter that a job sent gets the key of it, whichever of the two was written first. @param {Of} of */
export const nameJobs = (of, env = process.env) => run(`UPDATE mail_letters SET job = (SELECT j.job FROM mail_jobs AS j WHERE j.caller = mail_letters.caller AND j.box = mail_letters.box AND j.mid = mail_letters.mid LIMIT 1)
  WHERE caller = ? AND box = ? AND told_at IS NULL AND mine = 1 AND job IS NULL AND EXISTS (SELECT 1 FROM mail_jobs AS j WHERE j.caller = mail_letters.caller AND j.box = mail_letters.box AND j.mid = mail_letters.mid)`, [of.caller, of.box], env)
export const hasJob = async (of, mid, env = process.env) => (await run("SELECT 1 AS yes FROM mail_jobs WHERE caller = ? AND box = ? AND mid = ? AND state = 'sent' LIMIT 1", [of.caller, of.box, mid], env)).rows.length > 0
/** What is kept of the mailings: rows of `offer`, the freshest first. @param {Of} of */
export const offerRows = async (of, env = process.env) => (await run('SELECT letter, thread, mid, at, offer FROM mail_letters WHERE caller = ? AND box = ? AND offer IS NOT NULL ORDER BY at DESC, mid DESC', [of.caller, of.box], env)).rows.map(rowOf)
export const dropOffers = (of, env = process.env) => run('UPDATE mail_letters SET offer = NULL WHERE caller = ? AND box = ? AND offer IS NOT NULL', [of.caller, of.box], env)
/** What the caller took is owed no more, and a guess is kept no longer than until it is told. @param {Of} of @param {string[]} letters */
export const putTold = (of, letters, at = now(), env = process.env) => setLetters(of, ['told_at', 'guess'], letters.map((letter) => ({ letter, told_at: at, guess: null })), { owed: 'told_at' }, env)

/** @param {Of} of @param {{ letters?: string[], thread?: string, mids?: string[], addresses?: string[], from?: number, to?: number, owed?: 'sorted_at' | 'told_at', newest?: boolean, most?: number }} [q] in the order of time */
export async function letters(of, q = {}, env = process.env) {
  const where = ['caller = ?', 'box = ?'], params = [of.caller, of.box], among = (c, list) => { where.push(`${c} IN (SELECT value FROM json_each(?))`); params.push(JSON.stringify(list)) }
  if (q.letters) among('letter', q.letters)
  if (q.mids) among('mid', q.mids)
  if (q.addresses) among('address', q.addresses)
  if (q.thread) { where.push('thread = ?'); params.push(q.thread) }
  if (q.from !== undefined) { where.push('at >= ?'); params.push(q.from) }
  if (q.to !== undefined) { where.push('at < ?'); params.push(q.to) }
  if (q.owed) where.push(`${named([q.owed])[0]} IS NULL`)
  const way = q.newest ? 'DESC' : 'ASC', { rows } = await run(`SELECT * FROM mail_letters WHERE ${where.join(' AND ')} ORDER BY at ${way}, uid ${way}${q.most ? ' LIMIT ?' : ''}`, [...params, ...(q.most ? [q.most] : [])], env)
  return rows.map(rowOf)
}
/** What the letters were called when they were sorted: `access` — a key or a code stands in it. One that is not there was not judged yet, or has no row. @returns {Promise<Map<string, string>>} */
export const kindsOf = async (caller, numbers, env = process.env) => new Map(numbers.length ? (await run("SELECT letter, kind FROM mail_letters WHERE caller = ? AND box IN (SELECT box FROM mail_boxes WHERE caller = ?) AND letter IN (SELECT value FROM json_each(?)) AND kind IS NOT NULL", [caller, caller, JSON.stringify(numbers)], env)).rows.map((r) => [r.letter, r.kind]) : [])
const GIVEN = "NOT (coalesce(kind, '') = 'junk' OR (spam = 1 AND coalesce(kind, '') <> 'access')) AND (mine = 1 OR address IS NOT NULL) AND told_at IS NOT NULL AND left_at IS NULL"
/** Of these numbers those that `lookBack` would give, in the order they were named. @param {Of} of @param {string[]} numbers */
export async function lookAt(of, numbers, until, env = process.env) {
  const rows = new Map((numbers.length ? (await run(`SELECT * FROM mail_letters WHERE caller = ? AND box = ? AND at <= ? AND letter IN (SELECT value FROM json_each(?)) AND ${GIVEN}`, [of.caller, of.box, until, JSON.stringify(numbers)], env)).rows : []).map((r) => [r.letter, rowOf(r)]))
  return numbers.map((n) => rows.get(n)).filter(Boolean)
}
/**
 * Looking back (step 10.7): the latest letters of these talks, or from or to these addresses, up to a moment; in the order of time. The same letters that are told, and no others: 🔒 junk is what `isJunk` of tell.mjs calls so, a letter
 * without a sender is a mailing that names nobody, and one that is still owed to the caller, sorted or not, comes by `here`: given here first, it would go into a history in silence. What is never told (the person's own that `whose` did not name) has `told_at` too, so it stays. `more` — there are older ones. @param {Of} of
 */
export async function lookBack(of, { threads = [], addresses = [], until, most }, env = process.env) {
  const { rows } = await run(`SELECT * FROM mail_letters WHERE caller = ? AND box = ? AND at <= ? AND (thread IN (SELECT value FROM json_each(?)) OR address IN (SELECT value FROM json_each(?)) OR EXISTS (SELECT 1 FROM json_each(sent_to) AS a WHERE a.value IN (SELECT value FROM json_each(?))))
    AND ${GIVEN} ORDER BY at DESC, uid DESC LIMIT ?`,
  [of.caller, of.box, until, JSON.stringify(threads), JSON.stringify(addresses), JSON.stringify(addresses), most + 1], env)
  return { letters: rows.slice(0, most).reverse().map(rowOf), more: rows.length > most }
}
export const countOwed = async (of, debt, env = process.env) => (await run(`SELECT count(*) AS n FROM mail_letters WHERE caller = ? AND box = ? AND ${named([debt])[0]} IS NULL`, [of.caller, of.box], env)).rows[0].n

/** How far the folders are read. @param {Of} of @returns {Promise<{ folder: string, v: string, last: number, shut: any }[]>} */
export const marks = async (of, env = process.env) => (await run('SELECT folder, v, last, shut FROM mail_marks WHERE caller = ? AND box = ?', [of.caller, of.box], env)).rows.map(rowOf)
/** 🔒 After the letters of the portion, never before. It goes forward alone; the server gave the folder other numbers (`v`) — from the start. @param {Of} of */
export const putMark = async (of, { folder, v, last, shut = {} }, env = process.env) => (await run(`INSERT INTO mail_marks (caller, box, folder, v, last, shut) VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT (caller, box, folder) DO UPDATE SET v = excluded.v, last = excluded.last, shut = excluded.shut WHERE excluded.last > last OR excluded.v <> v`, [of.caller, of.box, folder, String(v), last, JSON.stringify(shut)], env)).changes

/** The counts of a folder grow old: the same row, changed only while it is as it was read. @param {Of} of */
export const setShut = (of, folder, was, shut, env = process.env) => run('UPDATE mail_marks SET shut = ? WHERE caller = ? AND box = ? AND folder = ? AND shut = ?', [JSON.stringify(shut), of.caller, of.box, folder, JSON.stringify(was)], env)
/** Everything is read from the start: an earlier day was named. @param {Of} of */
export const dropMarks = (of, env = process.env) => run('DELETE FROM mail_marks WHERE caller = ? AND box = ?', [of.caller, of.box], env)

/** One server looks into a box at a time, the two of a deploy too. The same one may go on; one that died is waited for `secs`. @param {Of} of @returns {Promise<boolean>} */
export const takeBox = async (of, who, secs, env = process.env) => (await run('UPDATE mail_boxes SET held_by = ?, held_to = ? WHERE caller = ? AND box = ? AND (held_by = ? OR held_to < ?)', [who, now() + secs, of.caller, of.box, who, now()], env)).changes === 1
export const freeBox = (of, who, env = process.env) => run('UPDATE mail_boxes SET held_by = NULL, held_to = 0 WHERE caller = ? AND box = ? AND held_by = ?', [of.caller, of.box, who], env)
/** The mailbox as its person named it. A new one is born without a hold (step 9.7), unless the one that stood here is on it: then its trial is still ahead, whatever address the person types. Named again, it keeps the hold it has and how far it was read. @param {Of} of */
export const putBox = (of, { address, account }, env = process.env) => run(`INSERT INTO mail_boxes (caller, box, address, account, at, hold) VALUES (?, ?, ?, ?, ?, (SELECT count(*) > 0 FROM mail_boxes WHERE caller = ? AND hold = 1))
  ON CONFLICT (caller, box) DO UPDATE SET address = excluded.address, account = excluded.account, live = 1, at = excluded.at`, [of.caller, of.box, address, JSON.stringify(account), now(), of.caller], env)
/** 🔒 The end of the trial alone takes a hold off (step 9.7). @param {Of} of */
export const setHold = (of, hold, env = process.env) => run('UPDATE mail_boxes SET hold = ? WHERE caller = ? AND box = ?', [hold ? 1 : 0, of.caller, of.box], env)
/** @param {string} [caller] nobody named — every box of every caller */
export const boxes = async (caller, env = process.env) => (await run(`SELECT * FROM mail_boxes${caller ? ' WHERE caller = ?' : ''} ORDER BY at, rowid`, caller ? [caller] : [], env)).rows.map(rowOf)
/** The box is taken away: every record of it goes; what the person taught has no box and stays. Of its trial the numbers stay. The row of the box is the last, so a stop in the middle begins it again. @param {Of} of */
export async function dropBox(of, env = process.env) { await closeTrial(of, env); await oweGone(of, null, env); for (const t of ['mail_letters', 'mail_talks', 'mail_marks', 'mail_boxes']) await run(`DELETE FROM ${t} WHERE caller = ? AND box = ?`, [of.caller, of.box], env) ; dropMoved(of.caller, env); await keepAwake(env) }

// ── THE BOX OF A CALLER, ITS STATE AND WHAT THE PERSON TAUGHT (step 10.3) ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Only what is named changes, in one statement and never read first: `undefined` takes the name away, `null` is a value. */
const changed = (col, part) => { const all = Object.entries(part), gone = all.filter(([, x]) => x === undefined).map(([k]) => k), set = all.filter(([, x]) => x !== undefined); for (const [k] of all) if (!/^[A-Za-z0-9_]{1,40}$/.test(k)) throw new Error('no such name')
  const base = gone.length ? `json_remove(${col}, ${gone.map((k) => `'$.${k}'`).join(', ')})` : col
  return { sql: set.length ? `json_set(${base}, ${set.map(([k]) => `'$.${k}', json(?)`).join(', ')})` : base, params: set.map(([, x]) => JSON.stringify(x)) } }
/** The mailbox of a caller: the one named last. A stop between two of them leaves the older one behind, and the next look takes it away. */
const LAST = '(SELECT rowid FROM mail_boxes WHERE caller = ? ORDER BY at DESC, rowid DESC LIMIT 1)'
const rowOfBox = async (caller, env) => { const [r] = (await run(`SELECT * FROM mail_boxes WHERE rowid = ${LAST}`, [caller], env)).rows; return r ? rowOf(r) : null }
/** `id` — the short name of the mailbox (names.mjs), `hold` — it is connected, and not one letter of it is fetched yet. */
export const readBox = async (caller, env) => { const r = await rowOfBox(caller, env); return r && { ...r.account, address: r.address, id: r.box, hold: r.hold } }
export const readState = async (caller, env) => (await rowOfBox(caller, env))?.look ?? {}
/** @param {'box' | 'state' | 'offers'} name `box` — what the person named and their switches, `state` — how far the reading is, `offers` — the one phrase of the mailings */
export async function patch(caller, name, part, env) { const col = { box: 'account', state: 'look', offers: 'offers' }[name], c = changed(col === 'offers' ? "coalesce(offers, '{}')" : col, part); await run(`UPDATE mail_boxes SET ${col} = ${c.sql} WHERE rowid = ${LAST}`, [...c.params, caller], env); if (name === 'box' && 'on' in part) await keepAwake(env) }
/** A value that is made once: whoever comes second gets the first one's. */
export async function once(caller, name, value, env) { changed('account', { [name]: value }); await run(`UPDATE mail_boxes SET account = json_insert(account, '$.${name}', json(?)) WHERE rowid = ${LAST}`, [JSON.stringify(value), caller], env); return (await readBox(caller, env))[name] }
/** The labels of ours in the box, and the phrase of the mailings. */
export const readLabels = async (caller, env) => (await rowOfBox(caller, env))?.labels ?? null
export const writeLabels = (caller, labels, env) => run(`UPDATE mail_boxes SET labels = ? WHERE rowid = ${LAST}`, [labels && JSON.stringify(labels), caller], env)
export const readPhrase = async (caller, env) => (await rowOfBox(caller, env))?.offers ?? {}
/** The box as its person named it now; another one that stood there goes with all its rows, what the person taught stays. */
export async function nameBox(caller, { address, ...account }, env) { const box = boxOf(caller, address); await putBox({ caller, box }, { address, account }, env); await dropOtherBoxes(caller, box, env); await keepAwake(env); return { ...account, address, id: box } }
export async function dropOtherBoxes(caller, box, env) { for (const b of await boxes(caller, env)) if (b.box !== box) await dropBox({ caller, box: b.box }, env) }
/** A box that is on, whoever's: the element is not put to sleep (stay-on.mjs). */
export const keepAwake = (env = process.env) => stayOn(async () => (await run("SELECT 1 AS yes FROM mail_boxes WHERE json_extract(account, '$.on') = 1 LIMIT 1", [], env)).rows.length > 0, env)
export const callers = async (env = process.env) => (await run('SELECT DISTINCT caller FROM mail_boxes ORDER BY caller', [], env)).rows.map((r) => r.caller)
/** The clock of the person: the zone their caller named last, beside the settings (step 4.2); none yet — this computer's own. */
export const zoneOf = (box) => box?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
export const keepZone = async (caller, zone, env) => { const box = zone ? await readBox(caller, env) : null; if (box && box.zone !== zone) await patch(caller, 'box', { zone }, env) }

/** What the person taught, a row for each: `sender` — whose letters go where, `topic` — a topic of their own, `ready`, `own`, `draft` — the rules of the mail (groups.mjs). In the order they came. */
export const taught = async (caller, sorts, env = process.env) => (await run('SELECT id, sort, body, until FROM mail_rules WHERE caller = ? AND sort IN (SELECT value FROM json_each(?)) ORDER BY rowid', [caller, JSON.stringify(sorts)], env)).rows.map(rowOf)
export const teach = (caller, { id, sort, body, until = null }, env = process.env) => run('INSERT INTO mail_rules (caller, id, sort, body, at, until) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (caller, id) DO UPDATE SET body = excluded.body, until = excluded.until', [caller, id, sort, JSON.stringify(body), now(), until], env)
/** Only these names of its body. */
export const reteach = (caller, id, part, env = process.env) => { const c = changed('body', part); return run(`UPDATE mail_rules SET body = ${c.sql} WHERE caller = ? AND id = ?`, [...c.params, caller, id], env) }
export const unteach = (caller, ids, env = process.env) => run('DELETE FROM mail_rules WHERE caller = ? AND (id IN (SELECT value FROM json_each(?)) OR until <= ?)', [caller, JSON.stringify(ids), now()], env)
export const senderRules = async (caller, env) => (await taught(caller, ['sender'], env)).map((r) => r.body)
export const putSenderRule = (caller, rule, env) => teach(caller, { id: `s${hash(rule.address)}`, sort: 'sender', body: rule }, env)
export const ownTopics = async (caller, env) => (await taught(caller, ['topic'], env)).map((r) => ({ id: r.id, ...r.body }))

/** Whose letters are not read. */
export const closedRows = async (caller, env = process.env) => (await run('SELECT id, kind, value, name, live, at FROM mail_closed WHERE caller = ? ORDER BY rowid', [caller], env)).rows.map(rowOf).map(({ live, at, ...r }) => ({ ...r, on: live, closedAt: at }))
export const putClosed = (caller, { id, kind, value, name, on, closedAt }, env = process.env) => run('INSERT INTO mail_closed (caller, id, kind, value, name, live, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (caller, id) DO UPDATE SET kind = excluded.kind, value = excluded.value, name = excluded.name, live = excluded.live, at = excluded.at', [caller, id, kind, value, name, on ? 1 : 0, closedAt], env)
export const dropClosed = (caller, id, env = process.env) => run('DELETE FROM mail_closed WHERE caller = ? AND id = ?', [caller, id], env)

/** What the person asked elsewhere, the freshest first. @returns {Promise<any[]>} */
export const askedRows = async (caller, from, env = process.env) => (await run('SELECT key, how, host, name, address, line, at, answered FROM mail_asked WHERE caller = ? AND at > ? ORDER BY at DESC, rowid', [caller, from], env)).rows.map(rowOf).map((r) => Object.fromEntries(Object.entries(r).filter(([k, x]) => x !== null && (k !== 'answered' || x))))
/** One request is told once: the same key again changes nothing; what is older than `from` or beyond `most` goes. @returns {Promise<boolean>} was it new */
export async function putAsked(caller, a, { from, most }, env = process.env) {
  await run('DELETE FROM mail_asked WHERE caller = ? AND at <= ?', [caller, from], env)
  const { changes } = await run('INSERT INTO mail_asked (caller, key, how, host, name, address, line, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (caller, key) DO NOTHING', [caller, a.key, a.how, a.host ?? null, a.name ?? null, a.address ?? null, a.line ?? null, a.at], env)
  if (changes) await run('DELETE FROM mail_asked WHERE caller = ? AND key NOT IN (SELECT key FROM mail_asked WHERE caller = ? ORDER BY at DESC, rowid LIMIT ?)', [caller, caller, most], env)
  return changes === 1
}
export const setAnswered = (caller, keys, env = process.env) => run('UPDATE mail_asked SET answered = 1 WHERE caller = ? AND key IN (SELECT value FROM json_each(?))', [caller, JSON.stringify(keys)], env)

// ── THE TRIAL OF A BOX ON HOLD (steps 9.6, 9.7) ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** @param {Of} of @returns {Promise<{ state: 'running' | 'ready' | 'ended', round: number, picked: boolean, ready_at: number | null, trouble: any, next_at: number | null, counts: any } | null>} */
export const readTrial = async (of, env = process.env) => { const [r] = (await run('SELECT * FROM mail_trials WHERE caller = ? AND box = ?', [of.caller, of.box], env)).rows; return r ? rowOf(r) : null }
/** The person's press, in one statement: one that runs goes on, any other is begun, over the same letters while they stand here. @param {Of} of */
export const beginTrial = (of, env = process.env) => run(`INSERT INTO mail_trials (caller, box, state) VALUES (?, ?, 'running')
  ON CONFLICT (caller, box) DO UPDATE SET state = 'running', round = round + 1, ready_at = NULL, trouble = NULL, next_at = NULL, counts = NULL WHERE state <> 'running'`, [of.caller, of.box], env)
/** Writes these columns of the trial while it runs in this round. @param {Of} of */
export const setTrial = (of, round, part, env = process.env) => run(`UPDATE mail_trials SET ${named(Object.keys(part)).map((c) => `${c} = ?`).join(', ')} WHERE caller = ? AND box = ? AND state = 'running' AND round = ?`, [...Object.values(part).map((v) => (v && typeof v === 'object' ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v)), of.caller, of.box, round], env)
/** What of the trial the list and the numbers are made of. @param {Of} of */
export const trialRows = async (of, env = process.env) => (await run('SELECT * FROM mail_trial WHERE caller = ? AND box = ? ORDER BY at DESC, letter DESC', [of.caller, of.box], env)).rows.map(rowOf)
/** The letters of which something is still to be asked in this round, the newest first, the answered ones after the others. @param {Of} of */
export const trialOwed = async (of, round, most, env = process.env) => (await run('SELECT * FROM mail_trial WHERE caller = ? AND box = ? AND done < ? ORDER BY answered, at DESC, letter DESC LIMIT ?', [of.caller, of.box, round, most], env)).rows.map(rowOf)
const PICKED = ['letter', 'thread', 'folder', 'uid', 'head', 'at', 'answered']
/** The letters that were chosen, only into a box that is still there and on hold; `picked` after them. @param {Of} of */
export async function pickTrial(of, round, rows, env = process.env) {
  await dropTrial(of, null, env)
  await inParts(rows, (json) => run(`INSERT INTO mail_trial (caller, box, ${PICKED.join(', ')}) SELECT ?, ?, ${PICKED.map(out).join(', ')} FROM json_each(?) AS v WHERE EXISTS (SELECT 1 FROM mail_boxes WHERE caller = ? AND box = ? AND hold = 1) ON CONFLICT (caller, box, letter) DO NOTHING`, [of.caller, of.box, json, of.caller, of.box], env))
  await setTrial(of, round, { picked: true }, env)
}
/** What was said of these letters. @param {Of} of @param {string[]} cols @param {any[]} rows each with its `letter` */
export const sayTrial = (of, cols, rows, env = process.env) => inParts(rows, (json) => run(`UPDATE mail_trial SET ${named(cols).map((c) => `${c} = ${out(c)}`).join(', ')} FROM json_each(?) AS v WHERE caller = ? AND box = ? AND letter = v.value->>'letter'`, [json, of.caller, of.box], env))
/** @param {Of} of @param {string[] | null} letters null: all of them */
export const dropTrial = (of, letters, env = process.env) => run(`DELETE FROM mail_trial WHERE caller = ? AND box = ?${letters ? ' AND letter IN (SELECT value FROM json_each(?))' : ''}`, [of.caller, of.box, ...(letters ? [JSON.stringify(letters)] : [])], env)
/** The person's press on a letter of the list, or its taking back. A lost one needs none. @param {Of} of @returns {Promise<boolean>} is there such a letter */
export const pressTrial = async (of, letter, wrong, env = process.env) => (await run(`UPDATE mail_trial SET wrong = ? WHERE caller = ? AND box = ? AND letter = ? AND part IN ('doubtful', 'access', 'junk') AND EXISTS (SELECT 1 FROM mail_trials WHERE caller = ? AND box = ? AND state = 'ready')`, [wrong ? 1 : null, of.caller, of.box, letter, of.caller, of.box], env)).changes === 1
/** The numbers first, then the rows: a stop between them, and it is done again. No rows — the numbers stand as they are. @param {Of} of */
export async function closeTrial(of, env = process.env) { const rows = await trialRows(of, env); if (!rows.length) return; await run('UPDATE mail_trials SET counts = ?, picked = 0 WHERE caller = ? AND box = ?', [JSON.stringify(numbersOfTrial(rows)), of.caller, of.box], env); await dropTrial(of, null, env) }
export const endTrial = (of, env = process.env) => run("UPDATE mail_trials SET state = 'ended', trouble = NULL WHERE caller = ? AND box = ? AND state = 'ready'", [of.caller, of.box], env)
/** Whose trial may go on now. */
export const trialsDue = async (env = process.env) => (await run("SELECT t.caller FROM mail_trials AS t JOIN mail_boxes AS b ON b.caller = t.caller AND b.box = t.box WHERE t.state = 'running' AND b.hold = 1 AND coalesce(t.next_at, 0) <= ?", [now()], env)).rows.map((r) => r.caller)
/** Whose rows have stood here since before this second. @returns {Promise<Of[]>} */
export const trialsOld = async (before, env = process.env) => (await run("SELECT caller, box FROM mail_trials AS t WHERE state = 'ready' AND ready_at <= ? AND EXISTS (SELECT 1 FROM mail_trial AS x WHERE x.caller = t.caller AND x.box = t.box)", [before], env)).rows

const turns = (globalThis.__mailTurns ??= new Map())
/** Read, change, write — one after another in this server, so a door and a look never lose each other's word; two servers of a deploy are kept apart by the columns, for a writer names only what it changed. 🔒 Never one inside another. */
export function inTurn(caller, what, env, run) {
  const key = `${homeOfBase(env)} ${caller} ${what}`, mine = (turns.get(key) ?? Promise.resolve()).then(run), end = mine.catch(() => {}).then(() => { if (turns.get(key) === end) turns.delete(key) })
  turns.set(key, end)
  return mine
}
