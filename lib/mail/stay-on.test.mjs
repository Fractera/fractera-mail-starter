// npm run test:mail-stay-on — a box that is on keeps the element awake over an update (step 12): `stay-on.json` of the data folder, by every way a box is connected, turned off and taken away.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tick } from './clock.mjs'
import { boxOf } from './names.mjs'
import { HQ, OWN } from './office.test-server.mjs'
import { red, SPOILED } from './spoil.test-kit.mjs'
import { STAY_ON } from './stay-on.mjs'
import { dropBox, nameBox, patch, setHold } from './store.mjs'
import { endAll, person, test } from './world.test-kit.mjs'

const warn = console.warn; console.warn = () => {}
const start = async () => { const p = await person(); p.file = join(p.dir, STAY_ON); p.stays = () => existsSync(p.file); p.start = () => tick({ env: p.env, tell: p.tell, hand: p.hand }); return p }

await test('no box — no file; connected — a file with a few words, none of the box in them; turned off — gone; on again — back', async () => {
  const p = await start(); await p.start(); assert.equal(p.stays(), false, 'nobody has a box')
  await p.name(); assert.ok(p.stays(), 'a connected box'); const text = readFileSync(p.file, 'utf8'); assert.ok(JSON.parse(text).why.length > 5); assert.ok(!text.includes(OWN) && !text.includes(HQ.id))
  await p.set({ on: false }); assert.equal(p.stays(), false, 'off by its person'); p.vault('abcd efgh ijkl mnop'); await p.set({ on: true }); assert.ok(p.stays(), 'on again')
})
await test('two callers: the file stands while one of them has a box that is on, and goes with the last box taken away', async () => {
  const p = await start(); await p.name(); await nameBox('second', { address: 'b@c.example', on: true, lang: 'en' }, p.env)
  await p.set({ on: false }); assert.ok(p.stays(), 'the other one is on'); await dropBox({ caller: 'second', box: boxOf('second', 'b@c.example') }, p.env); assert.equal(p.stays(), false, 'the last box that was on is gone')
})
await test('the start of the process puts it right both ways, and a box on hold counts', async () => {
  const p = await start(); await p.name(); await setHold({ caller: HQ.id, box: boxOf(HQ.id, OWN) }, true, p.env)
  rmSync(p.file); await p.start(); assert.ok(p.stays(), 'the start of the process'); await p.base.db.prepare("UPDATE mail_boxes SET account = json_set(account, '$.on', json('false'))").run(); await p.start(); assert.equal(p.stays(), false)
})
await test('a silent base changes nothing: a file stays, none is made, and no work is broken by it', async () => {
  const p = await start(); await p.name(); p.base.state.silent = true; await p.start().catch(() => {}); assert.ok(p.stays()); rmSync(p.file); await p.start().catch(() => {}); assert.equal(p.stays(), false)
  p.base.heal(); await patch(HQ.id, 'box', { on: true }, p.env); assert.ok(p.stays())
})
if (!SPOILED) await test('negative: a store that tells nobody, a clock that does not look at the start — red', async () => {
  red(import.meta.url, 'no box', ['/lib/mail/store.mjs', "if (name === 'box' && 'on' in part) await keepAwake(env)", ''], /off by its person/)
  red(import.meta.url, 'the start of the process', ['/lib/mail/clock.mjs', 'await keepAwake(env)', ''], /the start of the process/)
})
console.warn = warn
await endAll()
console.log('===TEST_MAIL_STAY_ON_OK===')
process.exit(0)
