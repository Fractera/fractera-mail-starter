// Samples of a job of an instrument (core step 1011-4; npm run test:jobs): one key — one job; a process killed in the middle and what it kept; seats; a stop; a caller sees its own alone.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { createJobs, INPUT_MAX } from './jobs.mjs'
import { TOOLS } from './tools.mjs'

const dirs = [], quiet = () => {}, dirOf = () => { const d = mkdtempSync(join(tmpdir(), 'jobs-test-')); dirs.push(d); return d }
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }) })
const until = async (what) => { for (let i = 0; i < 400; i++) { if (what()) return; await new Promise((r) => setTimeout(r, 10)) } throw new Error('it never came') }

test('one key is one job: asked three times it goes out once; the caller is called once, with the key alone', async () => {
  let sent = 0
  const calls = [], j = createJobs({ dir: dirOf(), log: quiet, call: async (...a) => { calls.push(a) }, tools: { mail: { run: async ({ input }) => { sent += 1; return { text: `ok ${input.to}` } } } } }), body = { tool: 'mail', key: 'k9-1', input: { to: 'a@b.es' } }
  assert.equal(j.submit('hq', body).body.ok, true)
  j.submit('hq', body)
  await until(() => j.look('hq', 'k9-1').body.state === 'done')
  assert.deepEqual([j.submit('hq', body).body, sent, calls], [{ ok: true, key: 'k9-1', state: 'done', result: { text: 'ok a@b.es' } }, 1, [['hq', 'k9-1']]])
  assert.deepEqual([j.look('other', 'k9-1').status, j.stop('other', 'k9-1').status, j.look('hq', '../k9-1').status], [404, 404, 404], 'another caller has no such job')
})

test('what cannot be taken is said in words; a worker that fell — failed with its reason; a call nobody heard changes nothing', async () => {
  const j = createJobs({ dir: dirOf(), log: quiet, call: async () => { throw new Error('nobody is there') }, tools: { mail: { check: (i) => (i.to ? null : 'nobody to write to'), run: async () => { throw new Error('the box refused') } } } })
  const say = (body, who = 'hq') => { const r = j.submit(who, body); return [r.status, r.body.error] }
  assert.deepEqual([say(null), say({ key: 'a', tool: 'browser', input: {} }), say({ key: 'a', tool: 'mail', input: {} }), say({ key: '../a', tool: 'mail', input: {} }), say({ key: 'a', tool: 'mail', input: [] }), say({ key: 'a', tool: 'mail', input: { to: 'x'.repeat(INPUT_MAX) } }), say({ key: 'a', tool: 'mail', input: { to: 'x' } }, '')],
    [[422, 'bad_key'], [422, 'no_tool'], [422, 'bad_input'], [422, 'bad_key'], [422, 'bad_input'], [422, 'bad_input'], [403, 'forbidden']])
  j.submit('hq', { key: 'a', tool: 'mail', input: { to: 'x' } })
  await until(() => j.look('hq', 'a').body.state === 'failed')
  assert.equal(j.look('hq', 'a').body.why, 'the box refused')
})

test('one seat: the second waits; a stop frees it, and a stopped worker can keep nothing more', async () => {
  const order = [], go = {}, j = createJobs({ dir: dirOf(), log: quiet, tools: { browser: { run: ({ key, signal, keep }) => new Promise((ok, no) => { order.push(key); go[key] = ok; signal.addEventListener('abort', () => { try { keep({ x: 1 }); order.push('kept') } catch { /* it is stopped */ } no(signal.reason) }) }) } } })
  for (const key of ['a', 'b', 'c']) j.submit('hq', { tool: 'browser', key, input: {} })
  assert.deepEqual([order, j.look('hq', 'b').body.state], [['a'], 'queued'])
  assert.equal(j.stop('hq', 'a').body.state, 'cancelled')
  await until(() => order.length === 2)
  j.stop('hq', 'c'); go.b({ text: 'x' })
  await until(() => j.look('hq', 'b').body.state === 'done')
  assert.deepEqual([order, j.look('hq', 'a').body.state, j.look('hq', 'c').body.state], [['a', 'b'], 'cancelled', 'cancelled'])
})

test('a letter that waits for answers holds no seat; an answer is put in once and told at once, a late one too; the days are over — done; a stopped one takes nothing', async () => {
  let t = 1000
  const calls = [], seen = [], j = createJobs({ dir: dirOf(), log: quiet, now: () => t, call: async (_c, k) => { calls.push(k) }, tools: { mail: { seats: 1, run: async ({ answers }) => { seen.push(answers); return answers ? { wait: t + 500 } : { text: 'sent' } } } } })
  for (const key of ['a', 'b', 'c']) j.submit('hq', { tool: 'mail', key, input: { to: 'x' }, answers: key !== 'c' })
  await until(() => j.look('hq', 'c').body.state === 'done')
  assert.deepEqual([seen, j.look('hq', 'a').body.state, j.look('hq', 'b').body.state], [[true, true, false], 'waiting', 'waiting'], 'one seat, and three went through')
  calls.length = 0
  const item = { id: '<1@x>', from: 'p@m.es', to: 'x', text: '60 €', at: 1200 }
  assert.deepEqual([j.give('hq', 'a', item), j.give('hq', 'a', item), j.give('other', 'a', item), j.give('hq', 'a', { text: 'no id' })], [true, false, false, false])
  assert.deepEqual([j.look('hq', 'a').body, calls], [{ ok: true, key: 'a', state: 'waiting', items: [item] }, ['a']])
  t = 1600; j.pump()
  assert.deepEqual([j.look('hq', 'a').body.state, j.look('hq', 'a').body.items.length, j.give('hq', 'a', { ...item, id: '<2@x>' }), j.look('hq', 'a').body.items.length], ['done', 1, true, 2])
  j.submit('hq', { tool: 'mail', key: 'd', input: { to: 'x' }, answers: true })
  await until(() => j.look('hq', 'd').body.state === 'waiting')
  j.stop('hq', 'd')
  assert.equal(j.give('hq', 'd', item), false)
})

/** A process of its own that carries the job and is killed in it. */
const carrier = (dir, out) => {
  const file = join(dir, 'carrier.mjs')
  writeFileSync(file, `import { appendFileSync, readFileSync } from 'node:fs'
import { createJobs } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, 'jobs.mjs')).href)}
const sent = (id) => { try { return readFileSync(${JSON.stringify(out)}, 'utf8').includes(id) } catch { return false } }
const j = createJobs({ dir: ${JSON.stringify(join(dir, 'jobs'))}, log: () => {}, tools: { mail: { run: async ({ kept, keep, key }) => {
  if (!kept) keep({ sending: key })
  if (process.env.FORGETS || !sent(key)) appendFileSync(${JSON.stringify(out)}, key + '\\n')
  if (!process.env.SECOND) await new Promise((r) => setTimeout(r, 60_000))
  return { text: kept ? 'after a stop' : 'at once' } } } } })
if (!process.env.SECOND) j.submit('hq', { tool: 'mail', key: 'night', input: {} }); else j.pump()
setInterval(() => { if (j.look('hq', 'night').body.state === 'done') process.exit(0) }, 20)
`)
  return (env) => spawn(process.execPath, [file], { env: { ...process.env, ...env }, stdio: 'inherit' })
}
for (const [title, env, want] of [['killed after the letter went out: begun again, it asks first — one letter', {}, 1], ['negative: a worker that does not ask — two letters', { FORGETS: '1' }, 2]]) {
  test(title, async () => {
    const dir = dirOf(), out = join(dir, 'sent.txt'), start = carrier(dir, out), first = start(env), lines = () => { try { return readFileSync(out, 'utf8').trim().split('\n').length } catch { return 0 } }
    await until(() => lines() === 1)
    // while the first is alive nobody else takes its job
    const j = createJobs({ dir: join(dir, 'jobs'), log: quiet, tools: { mail: { run: async () => { appendFileSync(out, 'stolen\n') } } } })
    assert.deepEqual([j.pump(), j.look('hq', 'night').body.state], [0, 'running'])
    first.kill('SIGKILL')
    await new Promise((r) => first.once('exit', r))
    await new Promise((r) => start({ ...env, SECOND: '1' }).once('exit', r))
    assert.deepEqual([j.look('hq', 'night').body.result, lines()], [{ text: 'after a stop' }, want])
  })
}

test('a job that brings the process down each time ends in words', () => {
  const dir = dirOf(), hang = { mail: { run: () => new Promise(() => {}) } }
  createJobs({ dir, log: quiet, tools: hang }).submit('hq', { tool: 'mail', key: 'x', input: {} })
  const file = join(dir, 'hq', 'x.json'), job = JSON.parse(readFileSync(file, 'utf8'))
  writeFileSync(file, JSON.stringify({ ...job, owner: 999_999_999, starts: 5 }))
  const j = createJobs({ dir, log: quiet, tools: hang })
  assert.match(j.look('hq', 'x').body.why, /never came to an end/)
})

test('the same key with another input — 409, and nothing is begun; the order of the fields is no difference; the first job stands', async () => {
  let ran = 0
  const j = createJobs({ dir: dirOf(), log: quiet, tools: { mail: { run: async () => { ran += 1; return {} } } } }), body = { tool: 'mail', key: 'k', input: { to: 'x', text: 'a' } }
  j.submit('hq', body); await until(() => j.look('hq', 'k').body.state === 'done')
  const other = j.submit('hq', { ...body, input: { to: 'x', text: 'b' } }); assert.deepEqual([other.status, other.body.error], [409, 'other_letter'])
  assert.equal((await j.take('hq', { ...body, input: { to: 'x', text: 'b' } })).status, 409)
  assert.deepEqual([j.submit('hq', { ...body, input: { text: 'a', to: 'x' } }).body.state, ran, j.look('hq', 'k').body.state], ['done', 1, 'done'])
  assert.equal(j.submit('other', { ...body, input: { to: 'x', text: 'b' } }).status, 200, 'the key of another caller is another job')
})

test('the words of a letter lie in the file only until the end, however it ends; their hash still knows them', async () => {
  const dir = dirOf(), erase = ['subject', 'text'], go = {}, tools = { mail: { seats: 9, erase, run: ({ key, input }) => new Promise((ok, no) => { go[key] = { ok, no, input } }) } }, j = createJobs({ dir, log: quiet, tools })
  const file = (key) => readFileSync(join(dir, 'hq', `${key}.json`), 'utf8'), body = (key) => ({ tool: 'mail', key, input: { to: 'x', subject: 'SECRET', text: 'SECRET words' } })
  for (const key of ['a', 'b', 'c', 'd']) { j.submit('hq', body(key)); assert.ok(file(key).includes('SECRET words'), 'a stop in the middle needs them') }
  go.a.ok({ sentAt: 1 }); go.b.no(new Error('refused')); j.stop('hq', 'c')
  await until(() => ['a', 'b', 'c'].every((k) => ['done', 'failed', 'cancelled'].includes(j.look('hq', k).body.state)))
  for (const key of ['a', 'b', 'c']) { assert.ok(!file(key).includes('SECRET'), key); assert.equal(JSON.parse(file(key)).input.to, 'x'); assert.equal(j.submit('hq', body(key)).status, 200); assert.equal(j.submit('hq', { ...body(key), input: { to: 'x', subject: 'SECRET', text: 'y' } }).status, 409) }
  // begun too many times, and by a server that gives this instrument no more
  writeFileSync(join(dir, 'hq', 'd.json'), JSON.stringify({ ...JSON.parse(file('d')), owner: 999_999_999 })); createJobs({ dir, log: quiet, tools: {} }).pump(); assert.ok(!file('d').includes('SECRET')); assert.equal(JSON.parse(file('d')).state, 'failed')
})

test('the door waits for the end as long as the tool says, and no longer; what is missing and the language go through', async () => {
  const seen = [], tools = { quick: { wait: 3000, run: async ({ lang }) => { seen.push(lang); await new Promise((r) => setTimeout(r, 120)); return { sentAt: 7 } } }, slow: { wait: 200, run: () => new Promise(() => {}) }, none: { run: async () => { throw Object.assign(new Error('no password'), { needs: 'box' }) } } }
  const j = createJobs({ dir: dirOf(), log: quiet, tools }), ask = (tool, more = {}) => j.take('hq', { tool, key: tool, input: { a: 1 }, ...more })
  assert.deepEqual([(await ask('quick', { lang: 'ru' })).body, seen], [{ ok: true, key: 'quick', state: 'done', result: { sentAt: 7 } }, ['ru']])
  const t = Date.now(); assert.equal((await ask('slow', { lang: '../x' })).body.state, 'running'); assert.ok(Date.now() - t >= 190 && Date.now() - t < 1500)
  assert.equal((await ask('none')).body.state, 'running', 'a tool that says nothing is not waited for'); await until(() => j.look('hq', 'none').body.state === 'failed'); assert.deepEqual([j.look('hq', 'none').body.needs, j.look('hq', 'none').body.why], ['box', 'no password'])
})

test('a refusal with a name of its own, by the caller, before the job and before the outside world is asked twice', async () => {
  let asked = 0, ran = 0
  const tools = { mail: { wait: 1000, check: (i, who, lang) => (who === 'hq' ? null : { status: 404, error: 'no_box', reason: `${who} ${lang}` }), allow: async (i) => { asked += 1; return i.to === 'x' ? null : { error: 'not_in_thread', reason: 'not there' } }, run: async () => { ran += 1; return {} } } }, dir = dirOf(), j = createJobs({ dir, log: quiet, tools })
  const say = async (who, key, to) => { const r = await j.take(who, { tool: 'mail', key, input: { to }, lang: 'ru' }); return [r.status, r.body.error ?? r.body.state] }
  assert.deepEqual([await say('other', 'k', 'x'), await say('hq', 'k', 'y'), asked, ran], [[404, 'no_box'], [422, 'not_in_thread'], 1, 0]); assert.equal(j.look('hq', 'k').status, 404, 'no job was made')
  assert.deepEqual([await say('hq', 'k', 'x'), await say('hq', 'k', 'x'), asked, ran], [[200, 'done'], [200, 'done'], 2, 1])
  const twice = await Promise.all([say('hq', 'm', 'x'), say('hq', 'm', 'x')]); assert.deepEqual([twice, ran], [[[200, 'done'], [200, 'done']], 2])
})

test('the instruments and the passport say the same words', () => {
  const provides = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'OWN-SERVICE-PROPS', 'OWN-SERVICE-PROPS.json'), 'utf8')).provides ?? []
  for (const name of Object.keys(TOOLS)) assert.ok(provides.includes(name), `the instrument «${name}» is not in the passport's «provides»: nobody of the node will find it`)
})

test('a job that waits says what it has done by now, holds no words any more, and at the end of the wait its result stands; a failed one may carry a result too', async () => {
  let at = 1000
  const dir = dirOf(), j = createJobs({ dir, log: quiet, now: () => at, tools: { mail: { erase: ['text'], run: async ({ input }) => { if (input.bad) throw Object.assign(new Error('nobody took it'), { result: { failed: ['x'] } }); return { wait: 2000, result: { sent: ['a'] } } } } } })
  j.submit('hq', { tool: 'mail', key: 'a', answers: true, input: { text: 'SECRET' } }); j.submit('hq', { tool: 'mail', key: 'b', input: { bad: true } })
  await until(() => j.look('hq', 'a').body.state === 'waiting' && j.look('hq', 'b').body.state === 'failed')
  assert.deepEqual([j.look('hq', 'a').body, j.look('hq', 'b').body], [{ ok: true, key: 'a', state: 'waiting', result: { sent: ['a'] } }, { ok: true, key: 'b', state: 'failed', result: { failed: ['x'] }, why: 'nobody took it' }])
  assert.ok(!readFileSync(join(dir, 'hq', 'a.json'), 'utf8').includes('SECRET')); assert.equal(j.submit('hq', { tool: 'mail', key: 'a', answers: true, input: { text: 'SECRET' } }).body.state, 'waiting'); assert.equal(j.submit('hq', { tool: 'mail', key: 'a', input: { text: 'other' } }).status, 409)
  at = 2001; j.pump(); assert.deepEqual(j.look('hq', 'a').body, { ok: true, key: 'a', state: 'done', result: { sent: ['a'] } })
})

test('the doors ask the tool what it knows only now; it cannot say — a refusal, and the job is as it was; the first answer comes as soon as the work has begun', async () => {
  let ok = null, know = { looked: 5 }
  const j = createJobs({ dir: dirOf(), log: quiet, tools: { mail: { seats: 2, wait: 5000, begun: true, see: async (job) => (job.state === 'running' ? null : { ...know, whose: job.caller }), run: async ({ input, keep }) => { if (input.none) throw Object.assign(new Error('no box'), { needs: 'box' }); keep({ to: 1 }); await new Promise((r) => { ok = r }); return { wait: 9e9 } } }, plain: { wait: 500, run: async () => 7 } } }), t0 = Date.now()
  assert.deepEqual((await j.take('hq', { tool: 'mail', key: 'a', input: {} })).body, { ok: true, key: 'a', state: 'running' }); assert.ok(Date.now() - t0 < 2000)
  assert.deepEqual((await j.take('hq', { tool: 'mail', key: 'n', input: { none: true } })).body, { ok: true, key: 'n', state: 'failed', why: 'no box', needs: 'box', looked: 5, whose: 'hq' })
  ok(); await until(() => j.look('hq', 'a').body.state === 'waiting'); assert.deepEqual((await j.see('hq', 'a')).body, { ok: true, key: 'a', state: 'waiting', looked: 5, whose: 'hq' })
  know = { refused: { status: 503, error: 'store_silent', reason: 'later' } }; const no = await j.see('hq', 'a'); assert.deepEqual([no.status, no.body.error, j.look('hq', 'a').body.state], [503, 'store_silent', 'waiting'])
  know = { looked: 6 }; assert.deepEqual((await j.see('hq', 'a', j.stop('hq', 'a'))).body, { ok: true, key: 'a', state: 'cancelled', looked: 6, whose: 'hq' }); assert.equal((await j.see('hq', 'zz')).status, 404)
  assert.deepEqual((await j.take('hq', { tool: 'plain', key: 'p', input: {} })).body, { ok: true, key: 'p', state: 'done', result: 7 })
})
