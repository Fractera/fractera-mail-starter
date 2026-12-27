// npm run test:mail-move — the box that lay in a file comes into the base once, and a box on hold is connected and not read (step 10.4). Every letter and address is made up.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { handle as lookDoor } from '../../app/api/mail-look/mail-look.mjs'
import { tick } from './clock.mjs'
import example from './examples.json' with { type: 'json' }
import { boxOf } from './names.mjs'
import { HQ, OWN } from './office.test-server.mjs'
import { boxes, dropBox, setHold } from './store.mjs'
import { endAll, person, test } from './world.test-kit.mjs'

const said = [], warn = console.warn
console.warn = (...a) => said.push(a.join(' '))
const OLD = { address: OWN, name: 'Анна', imap: { host: 'imap.gmail.com', port: 993, secure: true }, provider: 'Gmail', google: true, account: 'personal', passwordPage: null, since: '2026-12-15', lang: 'ru', consentAt: 7, on: true, offAt: null, worked: false, settings: { gmailLabels: false }, at: 8, zone: 'Europe/Lisbon' }
const fileOf = (p, who = HQ.id) => join(p.dir, 'mail', who, 'box.json')
const movedOf = (p, who) => `${fileOf(p, who)}.moved`
const lay = (p, box, who = HQ.id) => { mkdirSync(join(p.dir, 'mail', who), { recursive: true }); writeFileSync(fileOf(p, who), typeof box === 'string' ? box : JSON.stringify(box)) }
/** A new server: it remembers nothing of the base. */
const restart = () => globalThis.__mailBase.clear()
const byName = (name) => example.examples.find((x) => x.name === name)

await test('box.json becomes a row, on hold, with all that the person named; the file is renamed and holds the same; a second start changes nothing', async () => {
  const p = await person(); lay(p, OLD)
  const s = await p.state(); assert.deepEqual([s.hold, s.box.id, s.box.address, s.box.name, s.settings.gmailLabels, s.first.since, s.next], [true, boxOf(HQ.id, OWN), OWN, 'Анна', false, '2026-12-15', null])
  const [row] = await boxes(HQ.id, p.env), { address, ...account } = OLD; assert.deepEqual([row.account, row.address, row.at, existsSync(fileOf(p)), JSON.parse(readFileSync(movedOf(p), 'utf8'))], [account, address, 8, false, OLD])
  const before = p.base.picture(); restart(); await p.state(); assert.deepEqual(p.base.picture(), before)
  // the power went off before the file was taken away, and meanwhile the base has a word of its own: the base stands
  await p.set({ digest: { on: false, at: '09:00' } }); const kept = p.base.picture(); lay(p, { ...OLD, address: 'older@gmail.test' }); restart(); await p.state()
  assert.deepEqual([p.base.picture(), existsSync(fileOf(p))], [kept, false])
  // the box is taken away: its address stays in no file
  await dropBox({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, p.env); assert.equal(existsSync(movedOf(p)), false)
})
await test('the power goes off at every statement of the move: the box is in the file or in the base, never nowhere and never twice', async () => {
  for (let n = 0; n < 40; n++) for (const when of ['before', 'after']) {
    const p = await person(); lay(p, OLD); restart(); p.base.cutAfter(n, when); await p.state().catch(() => {})
    const dark = p.base.state.dark; p.base.heal(); restart()
    const s = await p.state(); assert.deepEqual([s.box?.address, (await boxes(undefined, p.env)).length, existsSync(fileOf(p)), existsSync(movedOf(p))], [OWN, 1, false, true], `${n} ${when}`)
    if (!dark) { n = 40; break }
  }
})
await test('a file that cannot be read stays, and the log names no address; two callers are two boxes', async () => {
  const p = await person(); lay(p, '{ "address": "broken@gmail.te'); lay(p, OLD, 'other')
  assert.deepEqual([(await p.state()).state, (await p.state({ kind: 'element', id: 'other' })).box.address], ['none', OWN])
  assert.ok(existsSync(fileOf(p))); assert.match(readFileSync(fileOf(p), 'utf8'), /broken/); assert.ok(said.some((x) => x.includes(HQ.id))); assert.ok(!said.join().includes('broken@'))
})

const box = { all: [{ from: { address: 'pedro@taller.example' }, subject: 'Комод', text: 'Когда заехать?', at: '2026-12-20T09:00:00Z', talk: 1 }] }
const fetched = (p) => p.post.state.lines.join('').split('\r\n').filter((l) => /\b(?:FETCH|SEARCH|SELECT|EXAMINE|STORE|APPEND)\b/i.test(l)).length
await test('on hold the password is tried, and then no letter is fetched: not by a look, not by the clock, not by a door; nothing is thought or said', async () => {
  const p = await person({ box, hold: true }), named = await p.name(), live = byName('the box with its short name').answerHas
  assert.deepEqual([named.check.signedIn, named.hold, named.box.id, named.next], [true, live.hold, boxOf(HQ.id, OWN), null]); assert.deepEqual(Object.keys(live.box).filter((k) => !(k in named.box)), [])
  const opened = p.post.state.opened
  assert.deepEqual([await p.look(), await tick({ env: p.env })], [{ came: 0, asked: 0, hold: true }, []])
  assert.equal((await lookDoor({}, HQ, { env: p.env, look: () => assert.fail('a look began') })).body.began, false)
  const want = byName('the mail is on hold'), doors = { letter: await p.open('1'), ask: await p.ask('Что пишет Педро?'), draft: await p.draft('1', 'Скажи, что в четверг'), rule: await p.rules({ text: 'Письма от Педро в папку «Комод»' }) }
  for (const [k, r] of Object.entries(doors)) { assert.deepEqual([r.status, r.body.ok, r.body.error], [want.status, want.answerHas.ok, want.answerHas.error], k); assert.match(r.body.why, /не читаю/) }
  assert.deepEqual([fetched(p), p.post.state.opened, p.told, p.mind.inputs, p.mind.asks, p.mind.drafts, p.mind.rules], [0, opened, [], [], [], [], []])
  assert.deepEqual([(await p.list()).list, p.base.picture().mail_letters], [[], []])
  // negative: without the pause the same look reads the box
  await p.free(); assert.equal((await p.look()).came, 1); assert.ok(fetched(p) > 0); assert.equal((await p.open('1')).status, 200)
})
await test('the box that came from a file stays on hold when its password is typed, and so does another address typed in its place: no letter is read before a trial has ended; after the end another address is read at once', async () => {
  const other = 'nora.example@gmail.test', p = await person({ box }); lay(p, { ...OLD, ...await p.home() }); p.post.imap.users[other] = { password: p.post.state.password }
  assert.equal((await p.state()).hold, true)
  for (const address of [OWN, other]) { const r = await p.name({ address }); assert.deepEqual([r.check.signedIn, r.box.address, r.hold], [true, address, true], address); assert.deepEqual([await p.look(), p.base.picture().mail_letters], [{ came: 0, asked: 0, hold: true }, []], address) }
  await setHold({ caller: HQ.id, box: boxOf(HQ.id, other) }, false, p.env); assert.equal((await p.name()).hold, false); assert.equal((await p.look()).came, 1)
})
console.warn = warn
await endAll()
console.log('===TEST_MAIL_MOVE_OK===')
process.exit(0)
