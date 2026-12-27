// A JOB OF AN INSTRUMENT (core step 1011-4; Roma, the owner of Fractera, 2026-12-24, Telegram 4151, 4177): an element's engine asks this element to do something that takes seconds or a
// night — a letter, a walk through sites — and lives on; it asks how the job is, and may be told «look now». One contract for every instrument of a node:
//   POST /api/jobs { tool, key, input } → { ok, key, state, ready? }     GET /api/jobs/<key> → the same with `result` or `why`     DELETE /api/jobs/<key> → it is stopped
// States: queued · running · waiting · done · failed · cancelled.
// Core step 1011-5: AN INSTRUMENT THAT WAITS FOR ANSWERS — a mailbox. `input` comes with `answers: true` beside it; the worker sends and returns `{ wait: <unix seconds> }`: the job is `waiting` and
// holds NO seat. Whatever comes for it is put in by `give(caller, key, item)` — at once told to the caller by the same «look now» — and stands in the view as `items`:
//   { id, from, to, name?, text, at, spam? } — `id` the letter's own (the same one twice is one), `to` — the address of ours that it answers. A `done` job takes items too: people answer late.
// 🔒 THE KEY IS THE CALLER'S AND IT IS THE JOB: the same key asked twice is one job, whatever happened between — the caller repeats a request it did not hear the answer to, and nothing goes out twice.
// 🔒 A STOP IN THE MIDDLE is ordinary: a job is a file, written whole; one that ran when the power went off is begun again with what it had kept (`ctx.kept`). So a worker writes down BEFORE an act
// outside that it is about to do it (`ctx.keep({ sending: id })`, which throws when the job was stopped meanwhile), and, begun again, first asks the outside world whether it was done.
// 🔒 THE SAME KEY WITH ANOTHER INPUT is refused (409 `other_letter`), and nothing is begun: the hash of the input stands in the job. What a tool names in `erase` (the words of a letter) lies in the file only
// while the job may still need it after a stop; when the job is over these fields go, the hash stays.
// Step 999-10.6: A LETTER TO SEVERAL. A job that waits may say what it has done by now: `run` returns `{ wait, result }`, and an error it throws may carry a `result` too. What a job knows only when it is asked — was the box read, has an
// answer come — the tool tells by `see(job)`, its fields stand in the view; the doors ask by `see`, not by `look`. The words of `erase` go as soon as the job waits: it sends no more.
// A caller sees its own jobs alone: the folder is its name, taken from the key of the door, never from the request.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** @typedef {{ state: string, tool: string, key: string, input: any, at: number, updated: number, ready: number | null, kept: any, result: any, why: string | null, owner: number | null, starts: number, answers?: boolean, items?: any[], until?: number | null, lang?: string, hash?: string, erase?: string[], needs?: string | null }} Job */
/** @typedef {{ input: any, answers: boolean, lang?: string, caller: string, key: string, kept: any, signal: AbortSignal, keep: (kept: any) => void, ready: (unixSeconds: number) => void }} Ctx */
/** @typedef {string | { status?: number, error: string, reason: string } | null} Refusal */
/**
 * @typedef {{ seats?: number, wait?: number, begun?: boolean, erase?: string[], see?: (job: Job & { caller: string }) => Promise<Record<string, any> | { refused: Refusal } | null>, check?: (input: any, caller: string, lang?: string) => Refusal, allow?: (input: any, caller: string, lang?: string) => Promise<Refusal>, run: (ctx: Ctx) => Promise<any> }} Tool
 *   `seats`: how many at once (1); `wait`: how many milliseconds the door waits for the end (0); `erase`: fields of the input that go when the job is over; `check`: why this input cannot be taken, in words or with
 *   a name of its own; `allow`: the same when the outside world must be asked (`take` alone calls it). An error that `run` throws may carry `needs`: what is missing («box»), and a `result`;
 *   `begun`: the door waits no longer than until the job has kept something, so its answer holds only an end that comes at once; `see`: what the view says beside its own fields, or why it cannot be told now
 */

const KEY = /^[A-Za-z0-9-]{1,80}$/
const CALLER = /^[a-z0-9][a-z0-9-]{0,39}$/
const ENDED = new Set(['done', 'failed', 'cancelled'])
const ITEMS = 50
const BEAT = 30_000
/** A job whose process gave no sign so long is nobody's. */
const DEAD = 120
/** A job that brings the process down is not begun for ever. */
const STARTS = 5
const KEEP = 90 * 86_400
export const INPUT_MAX = 64_000
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v)
/** One input, whatever the order of its fields. */
export const hashOf = (tool, input) => createHash('sha256').update(JSON.stringify([tool, sorted(input)])).digest('hex')

/**
 * @param {{ dir: string, tools: Record<string, Tool>, call?: (caller: string, key: string) => Promise<unknown>, now?: () => number, log?: (line: string) => void }} o
 *   dir — where the jobs live (SERVICE_DATA_DIR/jobs); call — tells the caller «look now», its loss changes nothing
 */
export function createJobs({ dir, tools, call = async () => {}, now = () => Math.floor(Date.now() / 1000), log = console.log }) {
  /** What runs in this very process. @type {Map<string, AbortController>} */
  const live = new Map()
  const fileOf = (caller, key) => join(dir, caller, `${key}.json`)
  const read = (caller, key) => { try { return /** @type {Job} */ (JSON.parse(readFileSync(fileOf(caller, key), 'utf8'))) } catch { return null } }
  const write = (caller, job) => {
    mkdirSync(join(dir, caller), { recursive: true })
    const file = fileOf(caller, job.key), next = `${file}.${process.pid}.tmp`, over = (ENDED.has(job.state) || job.state === 'waiting') && job.erase?.length
    writeFileSync(next, JSON.stringify({ ...job, ...(over ? { input: Object.fromEntries(Object.entries(job.input ?? {}).filter(([k]) => !job.erase?.includes(k))) } : {}), updated: now() }))
    renameSync(next, file)
  }
  /** Changed only while it has not ended: a stop said meanwhile stands. */
  const change = (caller, key, patch) => { const job = read(caller, key); if (!job || ENDED.has(job.state)) return null; write(caller, { ...job, ...patch }); return { ...job, ...patch } }
  const names = (d) => { try { return readdirSync(d) } catch { return [] } }
  const all = () => names(dir).filter((c) => CALLER.test(c)).flatMap((caller) => names(join(dir, caller)).filter((f) => f.endsWith('.json')).flatMap((f) => { const job = read(caller, f.slice(0, -5)); return job ? [{ caller, job }] : [] }))
  const id = (caller, key) => `${caller} ${key}`
  const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e?.code === 'EPERM' } }
  /** Somebody carries it: this process, or another one that is there and gives signs (two servers of a deploy live side by side for a while). */
  const carried = (caller, job) => live.has(id(caller, job.key)) || (job.owner !== null && job.owner !== process.pid && alive(job.owner) && now() - job.updated < DEAD)
  const view = (job) => ({ ok: true, key: job.key, state: job.state, ...(job.ready ? { ready: job.ready } : {}), ...(job.state === 'done' || (job.result ?? null) !== null ? { result: job.result } : {}), ...(job.items?.length ? { items: job.items } : {}), ...(job.why ? { why: job.why } : {}), ...(job.needs ? { needs: job.needs } : {}) })

  async function carry(caller, job) {
    const tool = tools[job.tool], stop = new AbortController(), me = id(caller, job.key)
    live.set(me, stop)
    // a stop may be said to another process of this element: the file is what both of them see
    const beat = setInterval(() => { if (!change(caller, job.key, {})) stop.abort(new Error('the caller stopped it')) }, BEAT)
    beat.unref?.()
    let end
    try {
      const result = await tool.run({ input: job.input, answers: job.answers === true, lang: job.lang, caller, key: job.key, kept: job.kept, signal: stop.signal, keep: (kept) => { if (!change(caller, job.key, { kept })) throw new Error('the caller stopped it') }, ready: (at) => { change(caller, job.key, { ready: Math.floor(at) }) } })
      end = Number.isFinite(result?.wait) && result.wait > now() ? { state: 'waiting', until: Math.floor(result.wait), result: result.result ?? null } : { state: 'done', result: result ?? null }
    } catch (e) { end = { state: 'failed', why: String(e?.message ?? e).slice(0, 300), ...(e?.needs ? { needs: String(e.needs) } : {}), ...(e?.result ? { result: e.result } : {}) } }
    clearInterval(beat)
    live.delete(me)
    if (change(caller, job.key, { ...end, owner: null })) {
      log(`[jobs] ${caller}: ${job.tool} ${job.key} → ${end.state}`)
      call(caller, job.key).catch((e) => log(`[jobs] ${caller} did not hear that ${job.key} ended: ${String(e?.message ?? e).slice(0, 120)}`))
    }
    pump()
  }

  /** Whatever waits and has a seat begins; whatever a stop left is begun again. → how many began */
  function pump() {
    const list = all().filter(({ job }) => !ENDED.has(job.state)).sort((a, b) => a.job.at - b.job.at || (a.job.key < b.job.key ? -1 : 1)), taken = new Map()
    for (const { caller, job } of list) if (job.state === 'running' && carried(caller, job)) taken.set(job.tool, (taken.get(job.tool) ?? 0) + 1)
    let began = 0
    for (const { caller, job } of list) {
      if (job.state === 'waiting') { if ((job.until ?? 0) <= now()) { change(caller, job.key, { state: 'done' }); call(caller, job.key).catch(() => {}) } continue }
      if (carried(caller, job)) continue
      if (!tools[job.tool] || job.starts >= STARTS) { change(caller, job.key, { state: 'failed', owner: null, why: tools[job.tool] ? `it was begun ${STARTS} times and never came to an end` : `this element does not give «${job.tool}» any more` }); continue }
      if ((taken.get(job.tool) ?? 0) >= (tools[job.tool].seats ?? 1)) continue
      taken.set(job.tool, (taken.get(job.tool) ?? 0) + 1)
      const next = change(caller, job.key, { state: 'running', owner: process.pid, starts: job.starts + 1 })
      if (next) { began += 1; void carry(caller, next) }
    }
    return began
  }

  const no = (status, error, reason) => ({ status, body: { ok: false, error, reason } })
  const refused = (r) => (r ? (typeof r === 'string' ? no(422, 'bad_input', r) : no(r.status ?? 422, r.error, r.reason)) : null)
  /** A job of this key that is there already: the same input — that very job, another one — refused. */
  const known = (caller, { key, tool, input }) => {
    const had = read(caller, key)
    if (!had) return null
    if ((had.hash ?? hashOf(had.tool, had.input)) !== hashOf(tool, input)) return no(409, 'other_letter', 'this key already belongs to a job with another input: nothing was begun')
    pump()
    return { status: 200, body: view(read(caller, key) ?? had) }
  }
  /** Why this cannot be a job at all, before anything is asked of anybody. */
  const wrongIn = (caller, { tool, key, input, lang }) => {
    if (!CALLER.test(caller)) return no(403, 'forbidden', 'the caller has no name of this node')
    if (typeof key !== 'string' || !KEY.test(key)) return no(422, 'bad_key', 'key: 1–80 latin letters, digits, dashes — the same one for the same job')
    const had = known(caller, { key, tool, input })
    if (had) return had
    if (typeof tool !== 'string' || !Object.hasOwn(tools, tool)) return no(422, 'no_tool', `this element gives: ${Object.keys(tools).join(', ') || 'no instrument'}`)
    if (!input || typeof input !== 'object' || Array.isArray(input) || JSON.stringify(input).length > INPUT_MAX) return no(422, 'bad_input', `input: an object of at most ${INPUT_MAX} characters`)
    return refused(tools[tool].check?.(input, caller, lang))
  }
  const bodyOf = (body) => { const b = body && typeof body === 'object' ? body : {}; return { ...b, lang: typeof b.lang === 'string' && /^[a-z]{2}$/.test(b.lang) ? b.lang : undefined } }
  return {
    pump,
    names: () => Object.keys(tools),
    /** @param {string} caller @param {any} body → { status, body } */
    submit(caller, body) {
      const said = bodyOf(body), wrong = wrongIn(caller, said)
      if (wrong) return wrong
      const { tool, key, input, answers, lang } = said, { erase } = tools[tool]
      for (const { caller: c, job } of all()) if (ENDED.has(job.state) && now() - job.updated > KEEP) rmSync(fileOf(c, job.key), { force: true })
      write(caller, { state: 'queued', tool, key, input, ...(answers === true ? { answers: true } : {}), ...(lang ? { lang } : {}), hash: hashOf(tool, input), ...(erase?.length ? { erase } : {}), at: now(), updated: now(), ready: null, kept: null, result: null, why: null, owner: null, starts: 0 })
      pump()
      return { status: 200, body: view(/** @type {Job} */ (read(caller, key))) }
    },
    /**
     * What the door does: the outside world is asked when the tool wants it, the job is begun, and its end is waited for as long as the tool says. A caller that went away meanwhile changes nothing.
     * @param {string} caller @param {any} body
     */
    async take(caller, body) {
      const said = bodyOf(body), wrong = wrongIn(caller, said)
      if (wrong && wrong.status !== 200) return wrong
      const tool = tools[said.tool]
      if (!wrong) { const r = refused(await tool.allow?.(said.input, caller, said.lang)); if (r) return r }
      const first = this.submit(caller, body), end = Date.now() + (tool?.wait ?? 0)
      if (first.status !== 200) return first
      let job = read(caller, said.key)
      while (job && ['queued', 'running'].includes(job.state) && Date.now() < end && !(tool?.begun && job.kept)) { await new Promise((ok) => setTimeout(ok, 50)); job = read(caller, said.key) }
      return job ? this.see(caller, said.key, { status: 200, body: view(job) }) : first
    },
    /** What the doors answer: the view, and beside it what the tool knows only now. @param {string} caller @param {string} key @param {{ status: number, body: any }} [first] the answer of `look` or `stop` */
    async see(caller, key, first = this.look(caller, key)) {
      const job = first.status === 200 ? read(caller, key) : null, more = job && await tools[job.tool]?.see?.({ ...job, caller })
      if (!job || !more) return first
      return 'refused' in more ? refused(more.refused) ?? first : { status: 200, body: { ...view(job), ...more } }
    },
    /** Something came for a job that is there and was not stopped: a letter in answer. → is it new @param {string} caller @param {string} key @param {{ id: string, [k: string]: any }} item */
    give(caller, key, item) {
      const job = CALLER.test(caller) && KEY.test(key) ? read(caller, key) : null
      if (!job || !item?.id || ['failed', 'cancelled'].includes(job.state) || (job.items ?? []).some((x) => x.id === item.id) || (job.items ?? []).length >= ITEMS) return false
      write(caller, { ...job, items: [...(job.items ?? []), item] })
      call(caller, key).catch((e) => log(`[jobs] ${caller} did not hear of an answer to ${key}: ${String(e?.message ?? e).slice(0, 120)}`))
      return true
    },
    /** @param {string} caller @param {string} key */
    look(caller, key) {
      const job = CALLER.test(caller) && KEY.test(key) ? read(caller, key) : null
      if (!job) return no(404, 'no_job', 'no such job of yours')
      if (!ENDED.has(job.state) && !carried(caller, job)) pump()
      return { status: 200, body: view(read(caller, key) ?? job) }
    },
    /** @param {string} caller @param {string} key */
    stop(caller, key) {
      const job = CALLER.test(caller) && KEY.test(key) ? read(caller, key) : null
      if (!job) return no(404, 'no_job', 'no such job of yours')
      change(caller, key, { state: 'cancelled', owner: null })
      live.get(id(caller, key))?.abort(new Error('the caller stopped it'))
      return { status: 200, body: view(read(caller, key) ?? job) }
    },
  }
}
