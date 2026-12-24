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
// A caller sees its own jobs alone: the folder is its name, taken from the key of the door, never from the request.
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** @typedef {{ state: string, tool: string, key: string, input: any, at: number, updated: number, ready: number | null, kept: any, result: any, why: string | null, owner: number | null, starts: number, answers?: boolean, items?: any[], until?: number | null, lang?: string }} Job */
/** @typedef {{ input: any, answers: boolean, caller: string, key: string, kept: any, signal: AbortSignal, keep: (kept: any) => void, ready: (unixSeconds: number) => void, give: (item: any) => boolean, lang: string, jobs: any }} Ctx */
/** @typedef {{ seats?: number, check?: (input: any) => string | null, run: (ctx: Ctx) => Promise<any>, look?: (caller: string, jobs: any) => object | null }} Tool — `seats`: how many at once (1); `check`: why this input cannot be taken, in words;
 *  `look`: the caller asks how its job is — the moment to look outside for what came (it answers at once and works on by itself: there is no timer); what it returns stands in the view */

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
    const file = fileOf(caller, job.key), next = `${file}.${process.pid}.tmp`
    writeFileSync(next, JSON.stringify({ ...job, updated: now() }))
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
  const view = (job) => ({ ok: true, key: job.key, state: job.state, ...(job.ready ? { ready: job.ready } : {}), ...(job.state === 'done' ? { result: job.result } : {}), ...(job.items?.length ? { items: job.items } : {}), ...(job.why ? { why: job.why } : {}) })

  async function carry(caller, job) {
    const tool = tools[job.tool], stop = new AbortController(), me = id(caller, job.key)
    live.set(me, stop)
    // a stop may be said to another process of this element: the file is what both of them see
    const beat = setInterval(() => { if (!change(caller, job.key, {})) stop.abort(new Error('the caller stopped it')) }, BEAT)
    beat.unref?.()
    let end
    try {
      const result = await tool.run({ input: job.input, answers: job.answers === true, caller, key: job.key, kept: job.kept, signal: stop.signal, keep: (kept) => { if (!change(caller, job.key, { kept })) throw new Error('the caller stopped it') }, ready: (at) => { change(caller, job.key, { ready: Math.floor(at) }) }, give: (item) => api.give(caller, job.key, item), lang: job.lang ?? 'en', jobs: api })
      end = Number.isFinite(result?.wait) && result.wait > now() ? { state: 'waiting', until: Math.floor(result.wait) } : { state: 'done', result: result ?? null }
    } catch (e) { end = { state: 'failed', why: String(e?.message ?? e).slice(0, 300) } }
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
      if (job.state === 'waiting') { if ((job.until ?? 0) <= now()) { change(caller, job.key, { state: 'done', result: null }); call(caller, job.key).catch(() => {}) } continue }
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
  const api = {
    pump,
    /** This caller's jobs of one instrument, whatever became of them. @param {string} caller @param {string} tool */
    of: (caller, tool) => (CALLER.test(caller) ? names(join(dir, caller)) : []).filter((f) => f.endsWith('.json')).map((f) => read(caller, f.slice(0, -5))).filter((j) => j?.tool === tool),
    names: () => Object.keys(tools),
    /** @param {string} caller @param {any} body → { status, body } */
    submit(caller, body) {
      const { tool, key, input, answers, lang } = body && typeof body === 'object' ? body : {}
      if (!CALLER.test(caller)) return no(403, 'forbidden', 'the caller has no name of this node')
      if (typeof key !== 'string' || !KEY.test(key)) return no(422, 'bad_key', 'key: 1–80 latin letters, digits, dashes — the same one for the same job')
      const had = read(caller, key)
      if (had) { pump(); return { status: 200, body: view(read(caller, key) ?? had) } }
      if (typeof tool !== 'string' || !Object.hasOwn(tools, tool)) return no(422, 'no_tool', `this element gives: ${Object.keys(tools).join(', ') || 'no instrument'}`)
      if (!input || typeof input !== 'object' || Array.isArray(input) || JSON.stringify(input).length > INPUT_MAX) return no(422, 'bad_input', `input: an object of at most ${INPUT_MAX} characters`)
      const wrong = tools[tool].check?.(input) ?? null
      if (wrong) return no(422, 'bad_input', wrong)
      for (const { caller: c, job } of all()) if (ENDED.has(job.state) && now() - job.updated > KEEP) rmSync(fileOf(c, job.key), { force: true })
      write(caller, { state: 'queued', tool, key, input, ...(answers === true ? { answers: true } : {}), ...(/^[a-z]{2}$/.test(String(lang ?? '')) ? { lang } : {}), at: now(), updated: now(), ready: null, kept: null, result: null, why: null, owner: null, starts: 0 })
      pump()
      return { status: 200, body: view(/** @type {Job} */ (read(caller, key))) }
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
      const seen = ['waiting', 'done'].includes(job.state) ? tools[job.tool]?.look?.(caller, api) ?? null : null
      return { status: 200, body: { ...view(read(caller, key) ?? job), ...seen } }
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
  return api
}
