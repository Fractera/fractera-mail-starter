// npm run test:mail-contract — the clock and the contract (step 2.6).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONTRACT } from '../../app/api/contract/contract.mjs'
import { handle as lookDoor } from '../../app/api/mail-look/mail-look.mjs'
import { createJobs } from '../jobs/jobs.mjs'
import { toolsOf } from '../jobs/tools.mjs'
import { tick } from './clock.mjs'
import example from './examples.json' with { type: 'json' }
import { changeGroups } from './groups.mjs'
import { boxOf } from './names.mjs'
import { HQ, OWN, plainAnswer } from './office.test-server.mjs'
import { patch } from './store.mjs'
import { now } from './store.mjs'
import { endAll, person, same, test, g } from './world.test-kit.mjs'

const A = { name: 'Colegio Sur', address: 'secretaria@colegiosur.example' }, box = { all: [{ from: A, subject: 'Reunión', text: '¿Vendrá?', at: '2026-12-20T10:00:00', talk: 1, file: 'programa.pdf' }] }
const door = (path, method) => CONTRACT.doors.find((d) => d.door === path && d.method === method)

await test('the examples have the shape of what the doors really answer', async () => {
  const p = await person({ box })
  same(await p.state(), door('/api/mailbox', 'GET').answers.none)
  same(await p.name({ name: 'Анна' }), door('/api/mailbox', 'POST').answer); await p.look()
  same(await p.state(), door('/api/mailbox', 'GET').answer)
  same(await p.shut({ value: '@banco.example', name: 'Мой банк' }), door('/api/mail-closed', 'POST').answer)
  same(await p.topics({ name: 'Теннис' }, 'POST'), door('/api/mail-topics', 'GET').answer)
  same(await p.list(), door('/api/mail-threads', 'GET').answer)
  same(await p.fix({ id: g('1'), topic: 'home', state: 'act', remember: 'sender' }), door('/api/mail-threads', 'POST').answer)
  const moment = Math.floor(Date.now() / 1000); p.post.deliver({ me: true, to: A.address, subject: 'Re', text: 'Sí', at: new Date(), talk: 1 }); p.post.deliver({ from: { address: 'b@x.example' }, subject: 'x', text: 'know', at: new Date(), talk: 2 }); p.post.deliver({ from: A, subject: 'y', text: '¿?', at: new Date(), talk: 3, file: 'a.pdf' })
  p.answer = (input) => plainAnswer(input, (l) => (l.text === 'know' ? { state: 'know' } : {})); await p.look(); p.now = moment
  same(await p.day(), door('/api/mail-day', 'GET').answer, ['.waiting[].files', '.done[].files', '.rest[].files', '.waiting[].record.files[]', '.done[].record.files[]', '.rest[].record.files[]'])
  const one = door('/api/mail-letter', 'GET'); same((await p.open(1)).body, one.answer, ['.letters[].files', '.card.record.files[]', '.record.files[]']); same((await p.letter(await p.last(1))).body, one.answers.one, ['.letters[].files', '.record.files[]']); same(one.answers.access, one.answers.one, ['.record.files[]'])
  same((await p.find({ addresses: [A.address] })).body, door('/api/mail-find', 'POST').answer)
  p.think = () => ({ do: 'tell', letters: [1], answer: 'x', find: '', words: '' }); same((await p.ask('?')).body, door('/api/mail-ask', 'POST').answer, ['.letters[].record.files[]'])
  p.think = () => ({ do: 'reply', letters: [1], answer: '', find: '', words: 'x' }); same((await p.ask('x')).body, door('/api/mail-ask', 'POST').answers.order, ['.letters[].record.files[]'])
  p.think = () => ({ do: 'quiet', letters: [1], answer: '', find: '', words: '' }); same((await p.ask('x')).body, door('/api/mail-ask', 'POST').answers.did, ['.letters[].record.files[]'])
  p.write = () => ({ language: 'es', text: 'Sí', meaning: 'Да', day: '', lines: [], ask: '' }); same((await p.draft(1, 'да')).body, door('/api/mail-draft', 'POST').answer, ['.draft.lines', '.card.files', '.card.record.files[]', '.draft.to'])
  p.write = () => ({ ask: 'Что ответить?' }); same((await p.draft(1, 'да')).body, door('/api/mail-draft', 'POST').answers.ask, ['.card.files', '.card.record.files[]'])
  same((await lookDoor({}, HQ, { env: p.env, look: () => {} })).body, door('/api/mail-look', 'POST').answer)
  same(await p.set({ on: false }), door('/api/mail-settings', 'POST').answers.off)
  same(await p.state(), door('/api/mailbox', 'GET').answers.off)
  same(await p.set({ on: true }), door('/api/mailbox', 'POST').refusals.at(-1).body)
})
await test('the base is silent — every door says `store_silent`; the box is on hold — `hold` where the contract says so and nowhere else; word for word', async () => {
  const p = await person({ box: { smtp: true, all: box.all }, hold: true }), error = (d, e) => d.refusals.find((r) => r.body.error === e), given = (d) => JSON.parse(JSON.stringify({ lang: 'ru', ...(d.body ?? d.query) }).replaceAll('k7m2qa', boxOf(HQ.id, OWN)))
  await p.name(); const mail = CONTRACT.doors.filter((d) => d.door !== '/api/jobs'), ask = async (d) => { const m = await import(`../..${`/app${d.door}`}/${d.door.split('/').at(-1)}.mjs`), o = { method: d.method, env: p.env, look: () => {}, home: p.home }; return d.door === '/api/mailbox' && d.method === 'GET' ? m.state(HQ, 'ru', o) : m.handle(given(d), HQ, o) }
  const held = []; for (const d of mail) if (`${d.method} ${d.door}` !== 'POST /api/mailbox') { const r = await ask(d); assert.equal(r.body.error === 'hold', Boolean(error(d, 'hold')), `${d.method} ${d.door}: ${r.body.error}`); if (error(d, 'hold')) { held.push(d.door); assert.deepEqual(r, error(d, 'hold')) } }
  assert.deepEqual(held, ['/api/mail-letter', '/api/mail-ask', '/api/mail-draft', '/api/mail-rules'])
  p.base.state.silent = true; for (const d of mail) assert.deepEqual(await ask(d), error(d, 'store_silent'), `${d.method} ${d.door}`)
  const jobs = createJobs({ dir: join(p.dir, 'jobs'), log: () => {}, tools: toolsOf(p.env) }), doors = CONTRACT.doors.filter((d) => d.door === '/api/jobs'); assert.deepEqual(doors.map((d) => d.body.tool).sort(), jobs.names().sort())
  for (const d of doors) for (let i = 0; ; i++) { const r = await jobs.take(HQ.id, given(d)); if (r.body.state && i < 200) { await new Promise((ok) => setTimeout(ok, 10)); continue } assert.deepEqual(r, error(d, d.body.tool === 'mail' ? 'no_tool' : 'store_silent')); break }
})
await test('the tool `mail`: the contract has the shape of `examples.json`, the answers and the input', () => {
  const d = CONTRACT.doors.find((x) => x.body?.tool === 'mail'), of = (name) => example.examples.find((e) => e.name === name), first = structuredClone(of('a letter to three masters begins').body); delete first.input.to[0].person
  same(d.body, first); same(d.answer, of('a letter to three masters begins').answer); same(d.answers.waiting, of('one went, one may have gone, one did not').answer, ['.trouble']); same(d.answers.none, of('not one of them took it').answer); assert.deepEqual(d.answers.box, of('no box, or a box on hold').answer)
})
await test('the rules and the groups: the same, each kind of a rule and of a row by itself; the refusals word for word', async () => {
  const p = await person({ box, rule: () => ({ name: 'Школа', letters: 'От школы', text: 'Письма школы', label: 'Школа', color: 'orange', people: true, fits: [1], unclear: '' }) }), of = (path, method) => door(path, method), said = of('/api/mail-rules', 'POST'), group = of('/api/mail-group', 'GET'); await p.name(); await p.look()
  const { body: made } = await p.rules({ text: 'письма школы' }); same(made, said.answer); const { body: kept } = await p.rules({ keep: made.draft.id }); same(kept, said.answers.kept); same((await p.rules({ id: 'asked', chat: false })).body, said.answers.switch)
  p.rule = () => ({ unclear: 'Какие?' }); same((await p.rules({ text: 'x' })).body, said.answers.question)
  const now_ = new Date(Date.now() + 2000); p.post.deliver({ from: A, subject: 'z', text: '¿?', at: now_, talk: 1, file: 'a.pdf' }); p.post.deliver({ from: { name: 'Zara', address: 'news@zara.example' }, subject: 'Rebajas', text: 'hasta 2027-01-06', at: now_, talk: 9, headers: { 'List-Unsubscribe': 'x' } }); await p.look()
  const { list } = (await p.rules('GET')).body, shown = of('/api/mail-rules', 'GET').answer.list; assert.deepEqual(list.map((r) => r.id), shown.map((r) => r.id)); list.forEach((r, i) => same(r, shown[i]))
  same((await p.group('r1')).body, group.answer); const ads = await p.ads(); same(ads, group.answers.offers, ['.list[].until']); assert.equal(ads.list.length, 1); same((await p.seen('r1')).body, of('/api/mail-group', 'POST').answer); same((await p.asked({ key: 'k', host: 'example.com' })).body, of('/api/mail-asked', 'POST').answer)
  const body = (d, error) => d.refusals.find((r) => r.body.error === error), drop = of('/api/mail-rules', 'DELETE'); assert.deepEqual(await p.rules({ id: 'asked' }, 'DELETE'), body(drop, 'fixed')); assert.deepEqual((await p.rules({ id: 'r1' }, 'DELETE')).body, drop.answer)
  await changeGroups(HQ.id, (g) => { g.own = Array.from({ length: 20 }, (_, i) => ({ id: `r${i + 2}`, label: { name: 'x', color: 'red' } })) }, p.env); assert.deepEqual(await p.rules({ text: 'x' }), body(said, 'rules_full'))
})
await test('the trial: every state and every press has the shape of `examples.json`, and its refusals are the door\'s own, word for word', async () => {
  const get = door('/api/mail-group', 'GET'), post = door('/api/mail-group', 'POST'), of = (name) => example.examples.find((e) => e.name === name).answer, no = (d, error) => d.refusals.find((r) => r.body.error === error)
  for (const [k, name] of [['waiting', 'the trial is offered'], ['running', 'the trial runs'], ['ready', 'the trial is ready']]) same(get.answers[k], of(name))
  for (const [k, name] of [['begin', 'the trial begins'], ['press', 'a dropped letter was important'], ['end', 'the trial ends']]) same(post.answers[k], of(name))
  const p = await person(); await p.name(); assert.deepEqual([await p.trial(), await p.trial({ begin: true }), await p.trial({ end: true })], [no(get, 'no_trial'), no(post, 'no_hold'), no(post, 'not_ready')])
  const h = await person({ hold: true }); await h.name(); await h.set({ on: false }); assert.deepEqual(await h.trial({ begin: true }), no(post, 'off')); h.vault(null); await h.set({ on: true }); assert.deepEqual([(await h.trial({ begin: true })).status, (await h.trial()).body.state], [412, 'waiting'])
})
/** The doors of the mail that stand in the folders and not in the contract, and those of the contract that DOORS.md does not name. */
export function forgotten(contract) {
  const root = join(import.meta.dirname, '..', '..'), text = readFileSync(join(root, 'lib', 'mail', 'DOORS.md'), 'utf8'), heads = text.split('\n').filter((l) => l.startsWith('### ')).join('\n'), named = new Set(contract.doors.map((d) => `${d.method} ${d.door}`))
  const live = readdirSync(join(root, 'app', 'api')).filter((n) => n.startsWith('mail')).flatMap((n) => [...readFileSync(join(root, 'app', 'api', n, 'route.ts'), 'utf8').matchAll(/export (?:async function|const) (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => `${m[1]} /api/${n}`))
  return { live: live.length, gone: [...live.filter((d) => !named.has(d)), ...contract.doors.filter((d) => !new RegExp(`${d.door}(?![a-z-])`).test(heads)).map((d) => d.door)] }
}
await test('every door of the mail stands in the contract and in DOORS.md; one left out is noticed', () => {
  const { live, gone } = forgotten(CONTRACT); assert.deepEqual(gone, []); assert.ok(live >= 19, `doors read: ${live}`)
  assert.deepEqual(forgotten({ ...CONTRACT, doors: CONTRACT.doors.filter((d) => d.door !== '/api/mail-asked') }).gone, ['POST /api/mail-asked']); assert.deepEqual(forgotten({ ...CONTRACT, doors: [...CONTRACT.doors, { door: '/api/mail', method: 'GET' }] }).gone, ['/api/mail'])
})
/** Every field of the tables of DOORS.md, by the door it stands under. */
export function missing(contract) {
  const text = readFileSync(join(import.meta.dirname, 'DOORS.md'), 'utf8'), part = text, names = new Set()
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { names.add(k); walk(x) } }
  let fields = 0; const gone = []
  for (const s of part.split('\n### ').slice(1)) {
    const paths = [...new Set(s.split('\n')[0].match(/\/api\/[a-z-]+/g) ?? [])]
    names.clear(); walk(paths.length ? [...contract.doors, ...contract.words].filter((d) => paths.includes(d.door)) : contract.doors); if (paths.includes('/api/contract')) walk({ doors: contract.doors, words: contract.words })
    for (const line of s.split('\n').filter((l) => l.startsWith('| ') && l.includes('`'))) for (const [, code] of line.split('|')[1].matchAll(/`([^`]+)`/g)) for (const n of code.replace(/\[\]|\?|:.*$/g, '').split('.').filter(Boolean)) { fields++; if (!names.has(n)) gone.push(`${s.split('\n')[0].slice(0, 40)}: ${n}`) }
  }
  return { fields, gone }
}
await test('every field of DOORS.md stands in the contract, and one that is taken out is noticed', async () => {
  const { fields, gone } = missing(CONTRACT); assert.deepEqual(gone, []); assert.ok(fields > 210, `fields read: ${fields}`)
  const spoiled = structuredClone(CONTRACT); for (const d of spoiled.doors) if (d.door === '/api/mail-topics') for (const t of d.answer.topics) delete t.line
  assert.deepEqual(missing(spoiled).gone.length, 1)
  for (const [path, spoil] of [['/api/mail-day', (d) => { delete d.answer.sorting }], ['/api/mail-letter', (d) => { for (const x of [d.answer, ...Object.values(d.answers)]) for (const l of x.letters) delete l.cut }], ['/api/mail-find', (d) => { delete d.answer.meaning }], ['/api/mail-draft', (d) => { delete d.answer.draft.meaning }], ['/api/jobs', (d) => { for (const a of [d.answer, ...Object.values(d.answers)]) if (a.result) delete a.result.sentAt }], ['/api/mail-ask', (d) => { delete d.answer.source; for (const a of Object.values(d.answers)) delete a.source }]]) { const s = structuredClone(CONTRACT); spoil(s.doors.find((d) => d.door === path)); assert.equal(missing(s).gone.length, 1, path) }
  for (const [path, spoil] of [['/api/mail-rules', (d) => { delete d.answers?.question.unclear }], ['/api/mail-asked', (d) => { delete d.body.matter }], ['/api/mail-group', (d) => { if (d.answers?.offers) delete d.answers.offers.reading }]]) { const s = structuredClone(CONTRACT); s.doors.filter((d) => d.door === path).forEach(spoil); assert.equal(missing(s).gone.length, 1, path) }
  const mute = structuredClone(CONTRACT); delete mute.words.find((w) => w.kind === 'group').bodies.read.readAt; assert.equal(missing(mute).gone.length, 1)
  const dry = JSON.parse(JSON.stringify(CONTRACT), (k, v) => (['record', 'counted'].includes(k) ? undefined : v)); for (const w of dry.words) { delete w.body.waitingAll; for (const c of [w.body.letters].flat().filter((x) => x?.id)) { delete c.proven; delete c.doneAt } } assert.deepEqual([...new Set(missing(dry).gone.map((x) => x.split(' ').at(-1)))].filter((x) => !['record', 'counted', 'rest'].includes(x)).sort(), ['doneAt', 'proven', 'waitingAll'])
  console.log(`     fields of the tables found in the contract: ${fields}`)
})
await test('the clock: two looks ten minutes apart, none between them; no box, or one that is off — not one connection', async () => {
  const p = await person({ box }), deps = { env: p.env }
  assert.deepEqual(await tick(deps), []); assert.equal(p.post.state.opened ?? 0, 0)
  await p.name(); const start = p.post.state.opened
  assert.deepEqual(await tick(deps), [HQ.id]); assert.equal(p.post.state.opened, start + 1)
  for (let i = 0; i < 9; i++) assert.deepEqual(await tick(deps), [])
  await patch(HQ.id, 'state', { looked: now() - 590, tried: now() - 590 }, p.env); assert.deepEqual(await tick(deps), [])
  await patch(HQ.id, 'state', { looked: now() - 600, tried: now() - 600 }, p.env); assert.deepEqual(await tick(deps), [HQ.id]); assert.equal(p.post.state.opened, start + 2)
  await p.set({ on: false }); await patch(HQ.id, 'state', { looked: 1, tried: 1 }, p.env); assert.deepEqual(await tick(deps), []); assert.equal(p.post.state.opened, start + 2)
})
await test('a silent server is tried again in five minutes; a look that is under way is not begun twice', async () => {
  const p = await person({ box }), deps = { env: p.env }; await p.name()
  await patch(HQ.id, 'state', { looked: now(), tried: now(), trouble: { code: 'server_silent', at: now(), retryAt: now() + 300 } }, p.env); assert.deepEqual(await tick(deps), []); assert.equal((await p.state()).next, (await p.state()).reasons[0].retryAt)
  await patch(HQ.id, 'state', { trouble: { code: 'server_silent', at: now() - 300, retryAt: now() } }, p.env); assert.deepEqual(await tick(deps), [HQ.id]); assert.deepEqual((await p.state()).reasons, [])
  const [a, b] = [p.look(), p.look()]; assert.equal(a, b); await a
})
await endAll()
console.log('===TEST_MAIL_CONTRACT_OK===')
process.exit(0)
