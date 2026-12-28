// THE BASE OF THE TESTS (step 10.1): the door `/db/migrate` of the node's data layer on this machine, over a base in memory. It answers as the real one was seen to answer (26 December 2026): one statement a call, plain `?`
// alone, rows of a SELECT only, `changes` of everything else, an error of SQL — 500 with its name. `state.silent` — nobody answers; `state.cut` — the power goes off at the n-th statement from now: `before` it is done or
// `after`, and until `heal()` every other call is refused too, for the whole machine is dark. `said` — every statement with what it carried. Beside it the store of vectors, as it was seen to answer (27 December 2026): `vectors` — what it
// holds, `near(query, text)` — how near two texts are (by the words they share), `state.mute` — it alone is silent.
import Database from 'better-sqlite3'
import { createServer } from 'node:http'
import { storeHeaders } from '../fractera/store-key.mjs'
import { TABLES } from './schema.mjs'

export const KEY = 'mail.test'
export async function baseOffice() {
  const db = new Database(':memory:'), said = [], state = { silent: false, dark: false, cut: null, mute: false }, vectors = new Map()
  const stems = (s) => [...new Set((s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((x) => x.length > 2).map((x) => x.slice(0, 5)))]
  const self = { near: (query, text) => { const q = stems(query), t = stems(text); return q.length ? q.filter((x) => t.includes(x)).length / q.length : 0 } }
  const vector = (path, method, text) => {
    if (state.mute) return null
    if (method === 'DELETE') { const had = vectors.delete(decodeURIComponent(path.split('/')[2])); return { status: had ? 200 : 404, body: had ? { ok: true, deleted: 1 } : { ok: false, error: 'Not found' } } }
    const { id, collection, query, k = 5, text: words, refId = null } = JSON.parse(text)
    if (path === '/vectors/search') return { status: 200, body: { ok: true, results: [...vectors].filter(([, v]) => v.collection === collection).map(([x, v]) => ({ id: x, ...v, score: self.near(query, v.text) })).sort((a, b) => b.score - a.score).slice(0, k) } }
    if (!words) return { status: 400, body: { error: 'text is required' } }
    vectors.set(id, { collection, text: words, refId }); return { status: 200, body: { ok: true, id } }
  }
  /** One call: what the door answers, or null — nobody answers. */
  const take = (path, key, text, method = 'POST') => {
    if (state.silent || state.dark) return null
    if (path.startsWith('/vectors') && key === KEY) return vector(path, method, text)
    if (path !== '/db/migrate' || key !== KEY) return { status: 401, body: { error: 'Unauthorized' } }
    const { sql, params = [] } = JSON.parse(text), now = state.cut && --state.cut.n < 0
    if (now && state.cut.when === 'before') { state.dark = true; return null }
    said.push({ sql, params })
    try {
      const s = db.prepare(sql), read = /^\s*select\b/i.test(sql), body = read ? { ok: true, rows: s.all(...params) } : { ok: true, changes: s.run(...params).changes }
      if (now) { state.dark = true; return null }
      return { status: 200, body }
    } catch (e) { return { status: 500, body: { error: `${e.name}: ${e.message}` } } }
  }
  const server = createServer((req, res) => {
    let text = ''
    req.on('data', (c) => { text += c }).on('end', () => { const r = take(req.url, req.headers['x-element-key'], text, req.method); if (r) res.writeHead(r.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(r.body)); else res.destroy() })
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  return Object.assign(self, {
    db, said, state, vectors,
    /** The same call without a line of the network: a test of a thousand looks has no time for it. */
    direct: async (path, { headers, body, method }) => { await new Promise(setImmediate); const r = take(path, headers['X-Element-Key'], body, method); if (!r) throw new TypeError('fetch failed'); return new Response(JSON.stringify(r.body), { status: r.status }) },
    env: { REMOTE_DATA_URL: `http://127.0.0.1:${server.address().port}`, ELEMENT_KEY: KEY },
    /** @param {number} n statements that still pass @param {'before' | 'after'} when */
    cutAfter: (n, when = 'before') => { state.cut = { n, when } },
    heal: () => { state.cut = null; state.dark = false; state.silent = false; state.mute = false },
    /** Every row of every table of the mail, in one order: two pictures are equal, or something was lost or doubled. */
    picture: () => Object.fromEntries([['vectors', [...vectors].map((x) => JSON.stringify(x)).sort()], ...db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'mail~_%' ESCAPE '~' ORDER BY name").all().map(({ name }) => [name, db.prepare(`SELECT * FROM ${name}`).all().map((r) => JSON.stringify(r)).sort()])]),
    // store.mjs remembers by the address that the tables are made: the next empty base may get this very port
    close: () => new Promise((ok) => { globalThis.__mailBase?.delete(self.env.REMOTE_DATA_URL); server.closeAllConnections(); server.close(() => { db.close(); ok() }) }),
  })
}

const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e?.code === 'EPERM' } }
/**
 * The REAL door of this element's base behind a stand-in that gives every table another name: `<prefix><pid>_letters`. 🔒 The prefix begins with `bench_`, or nothing starts: no statement of a test can name a table of the living mail.
 * What a dead run has left is dropped at the start. @param {{ prefix: string, from: Record<string, string | undefined> }} o `from` — the values of `.env.local`, never put into `process.env`
 */
export async function realBase({ prefix, from }) {
  if (!/^bench_(?:[a-z]+_)?$/.test(prefix)) throw new Error(`the tables of a bench begin with «bench_», not with «${prefix}»: nothing was started`)
  const url = String(from.REMOTE_DATA_URL ?? '').trim().replace(/\/+$/, ''), headers = { 'Content-Type': 'application/json', ...storeHeaders(from) }, mine = `${prefix}${process.pid}_`, going = new Set()
  if (!url) throw new Error('no address of the base (REMOTE_DATA_URL)')
  const ask = (sql, params = []) => fetch(`${url}/db/migrate`, { method: 'POST', headers, body: JSON.stringify({ sql, params }), signal: AbortSignal.timeout(15_000) })
  const own = new RegExp(`^bench_(?:[a-z]+_)?(\\d+)_(?:${TABLES.map((t) => t.replace('mail_', '')).join('|')})$`)
  /** The tables of runs, by whose they are. */
  const found = async (whose) => { const r = await ask("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'bench~_%' ESCAPE '~'"); if (!r.ok) throw new Error(`the base answered HTTP ${r.status}`); return (await r.json()).rows.map((x) => x.name).filter((n) => own.test(n) && whose(Number(own.exec(n)[1]), n)) }
  /** The vectors of a run bear its name too: known by the letters of its tables, and forgotten before those go. */
  const forget = async (ids) => { for (const id of ids) await fetch(`${url}/vectors/${encodeURIComponent(id)}`, { method: 'DELETE', headers, signal: AbortSignal.timeout(15_000) }) }
  const drop = async (list) => {
    for (const t of list) {
      const run = /^(.*_)(letters|gone)$/.exec(t), r = run && await ask(run[2] === 'gone' ? `SELECT letter AS name FROM ${t}` : `SELECT box || '-' || letter AS name FROM ${t} WHERE vector_at IS NOT NULL`)
      if (r?.ok) await forget((await r.json()).rows.map((x) => `${run[1]}mail-${x.name}`))
    }
    for (const t of list) { const r = await ask(`DROP TABLE IF EXISTS ${t}`); if (!r.ok) throw new Error(`the base answered HTTP ${r.status}`) }
    return list.length
  }
  const swept = await drop(await found((pid) => pid === process.pid || !alive(pid)))
  let shut = false
  const pass = async (text, res) => {
    try { const { sql, params } = JSON.parse(text), r = await ask(sql.replace(/\bmail_/g, mine), params); res.writeHead(r.status, { 'Content-Type': 'application/json' }).end(await r.text()) } catch { res.destroy() }
  }
  const vectors = { silent: false }
  /** The real store of vectors: every name of this run begins with its own prefix, there and back. */
  const meaning = async (req, text, res) => {
    try {
      if (vectors.silent) return void res.destroy()
      const id = /^\/vectors\/(mail-.+)$/.exec(req.url)?.[1], b = text ? JSON.parse(text) : null, own = (v) => (v ? `${mine}${v}` : undefined)
      const r = await fetch(`${url}${id ? `/vectors/${encodeURIComponent(own(decodeURIComponent(id)))}` : req.url}`, { method: req.method, headers, ...(b ? { body: JSON.stringify({ ...b, id: own(b.id), collection: own(b.collection) }) } : {}), signal: AbortSignal.timeout(15_000) })
      res.writeHead(r.status, { 'Content-Type': 'application/json' }).end(await r.text())
    } catch { res.destroy() }
  }
  const server = createServer((req, res) => { let text = ''; req.on('data', (c) => { text += c }).on('end', () => { if (shut || req.headers['x-element-key'] !== KEY) return void res.destroy(); const one = (req.url.startsWith('/vectors') ? meaning(req, text, res) : pass(text, res)).finally(() => going.delete(one)); going.add(one) }) })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  return {
    real: true, swept, tables: mine, vectors, env: { REMOTE_DATA_URL: `http://127.0.0.1:${server.address().port}`, ELEMENT_KEY: KEY },
    /** No statement comes any more, those on their way end, and only then the tables go. → how many are left */
    close: async () => { shut = true; await Promise.allSettled([...going]); server.closeAllConnections(); server.close(); const own = (_, n) => n.startsWith(mine); await drop(await found(own)); return (await found(own)).length },
  }
}
