// npm run test:mailbox — the box, its password and its switches (step 2.2) against a real IMAP server of this machine. A made-up address, nothing leaves the computer.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { baseOffice } from '../../../lib/mail/base.test-server.mjs'
import { homeOf } from '../../../lib/mail/hosts.mjs'
import { lookNow } from '../../../lib/mail/look.mjs'
import { HQ, OWN, PASSWORD, postOffice, world } from '../../../lib/mail/office.test-server.mjs'
import { handle as settings } from '../mail-settings/mail-settings.mjs'
import { handle, state } from './mailbox.mjs'

let n = 0
const said = [], log = console.warn
console.warn = (...a) => said.push(a.join(' '))
const test = async (name, run) => { await run(); console.log(`ok   ${++n} ${name}`) }
const post = await postOffice({ all: [{ from: { address: 'a@b.example' }, subject: 'Hello', text: 'Hi' }] })
const google = (account = 'personal', port = post.port) => async () => ({ imap: { host: '127.0.0.1', port, secure: false }, provider: 'Gmail', google: true, account, passwordPage: 'https://myaccount.google.com/apppasswords' })
const ASK = { address: OWN, since: '2026-12-15', lang: 'ru', consent: true }, look = () => {}
const worlds = [], make = async (o) => { const base = await baseOffice(), w = { ...world({ ...o, base }), base }; worlds.push(w); return w }
const keep = (b) => { said.push(JSON.stringify(b)); return b }
const name = async (w, input = ASK, home = google()) => { const r = await handle(input, HQ, { env: w.env, home, look }); keep(r.body); return r }
const get = async (w, lang = 'ru') => keep((await state(HQ, lang, { env: w.env })).body)
const codes = (b) => b.reasons.map((r) => r.code)

await test('the box signs in, and the state has every field of the screens 7-10', async () => {
  const w = await make(), r = await name(w)
  assert.equal(r.status, 200)
  assert.deepEqual([r.body.check.signedIn, r.body.password, r.body.state, r.body.box.account], [true, true, 'first_pass', 'personal'])
  assert.deepEqual(r.body.key, { name: 'MAIL_PASSWORD', gives: 'mailbox' })
  assert.deepEqual(r.body.settings, { on: true, gmailLabels: true, urgentNow: true, digest: { on: true, at: '08:00' }, spamOut: false, notYet: ['spamOut'] })
})
await test('no consent, a wrong day, a wrong address: nothing is kept', async () => {
  const w = await make()
  for (const [input, error] of [[{ ...ASK, consent: undefined }, 'no_consent'], [{ ...ASK, consent: 'true' }, 'no_consent'], [{ ...ASK, since: '2026-02-31' }, 'bad_input'], [{ ...ASK, address: 'anna' }, 'bad_input'], [{ ...ASK, imap: { host: '10.0.0.1', port: 993 } }, 'bad_input'], [{ ...ASK, imap: { host: 'nas.local', port: 993 } }, 'bad_input']]) assert.equal((await name(w, input)).body.error, error)
  assert.equal((await get(w)).state, 'none')
})
await test('a body that brings a password is refused, whatever it is called and wherever it lies', async () => {
  const w = await make({ password: null })
  for (const extra of [{ password: PASSWORD }, { imap: { host: 'imap.gmail.com', port: 993, pass: PASSWORD } }, { appPassword: PASSWORD }]) { const r = await name(w, { ...ASK, ...extra }); assert.deepEqual([r.status, r.body.error], [422, 'password_not_here']) }
  assert.equal((await get(w)).password, false)
})
await test('no password yet: 412 with the key for the core\'s window, and the box waits', async () => {
  const w = await make({ password: null }), r = await name(w)
  assert.deepEqual([r.status, r.body.error, r.body.key.gives, (await get(w)).state], [412, 'no_password', 'mailbox', 'no_password'])
  w.vault(PASSWORD)
  assert.equal((await name(w)).body.check.signedIn, true)
})
const reasons = {}
await test('a wrong password, a revoked one, a work account and a silent server: four different words', async () => {
  const wrong = await make({ password: 'my-usual-password' })
  await name(wrong); reasons.password_wrong = (await get(wrong))
  const work = await make({ password: 'my-usual-password' })
  await name(work, ASK, google('organisation')); reasons.no_app_passwords = (await get(work))
  const revoked = await make()
  await name(revoked); post.change('another'); const r = await lookNow(HQ.id, { env: revoked.env }); post.change(PASSWORD.replace(/ /g, ''))
  assert.equal(r.trouble, 'password_revoked'); reasons.password_revoked = (await get(revoked))
  const silent = await make()
  await name(silent, ASK, google('personal', 1)); reasons.server_silent = (await get(silent))
  for (const [code, b] of Object.entries(reasons)) { assert.deepEqual([codes(b), b.state], [[code], 'trouble']); assert.equal(b.reasons[0].sure, code !== 'no_app_passwords') }
  assert.equal(new Set(Object.values(reasons).map((b) => b.reasons[0].title)).size, 4)
  assert.ok(reasons.server_silent.reasons[0].retryAt - reasons.server_silent.reasons[0].at === 300)
  assert.match(reasons.no_app_passwords.reasons[0].title, /^Похоже/)
})
await test('a refused password is not tried again until the vault changes', async () => {
  const w = await make({ password: 'my-usual-password' })
  await name(w); const before = post.state.opened
  await lookNow(HQ.id, { env: w.env }); assert.equal(post.state.opened, before)
  w.vault(PASSWORD); const f = join(w.dir, 'callers', HQ.id, 'secrets.env'), later = statSync(f).mtimeMs / 1000 + 5; utimesSync(f, later, later)
  assert.deepEqual(codes((await get(w))), [])
  await lookNow(HQ.id, { env: w.env }); assert.equal(post.state.opened, before + 1)
})
await test('turned off: the vault has no such line, its neighbour is intact, the next look says «off by you»; turned on asks for the window', async () => {
  const w = await make(); await name(w)
  const r = await settings({ on: false }, HQ, { env: w.env, look }), vault = readFileSync(join(w.dir, 'callers', HQ.id, 'secrets.env'), 'utf8'), before = post.state.opened
  assert.equal(r.body.off.passwordErased, true); assert.match(r.body.off.note, /В Google пароль приложения остаётся/)
  assert.equal(vault, 'OTHER_KEY=stays\n')
  assert.deepEqual(await lookNow(HQ.id, { env: w.env }), { came: 0, asked: 0, off: true }); assert.equal(post.state.opened, before)
  const b = (await get(w)); assert.deepEqual([b.state, codes(b), b.password], ['off', ['off_by_you'], false])
  assert.deepEqual([(await settings({ on: true }, HQ, { env: w.env, look })).body.error, (await get(w)).state], ['no_password', 'no_password'])
})
await test('the switches of later parts are kept and named as not working yet; a wrong one is refused', async () => {
  const w = await make(); await name(w)
  const r = await settings({ digest: { on: true, at: '07:30' }, spamOut: true }, HQ, { env: w.env, look })
  assert.deepEqual([r.body.settings.digest.at, r.body.settings.spamOut, r.body.settings.notYet.length], ['07:30', true, 1])
  for (const bad of [{ on: 'no' }, { digest: { on: true, at: '25:00' } }, {}]) assert.equal((await settings(bad, HQ, { env: w.env, look })).status, 422)
})
await test('another caller sees nothing of this box', async () => {
  const w = await make(); await name(w)
  assert.deepEqual([(await state({ kind: 'element', id: 'other' }, 'ru', { env: w.env })).body.state, (await settings({ on: false }, { kind: 'element', id: 'other' }, { env: w.env, look })).status], ['none', 404])
  assert.equal((await get(w)).password, true)
})
await test('where an address lives: Gmail, a work domain behind Google, one that says it itself, nobody', async () => {
  const dns = (mx, srv = []) => ({ mx: async () => mx.map((exchange) => ({ exchange, priority: 1 })), srv: async () => srv })
  assert.equal((await homeOf('a@gmail.com')).account, 'personal')
  const work = await homeOf('a@firm.example', dns(['aspmx.l.google.com'])); assert.deepEqual([work.google, work.account], [true, 'organisation'])
  assert.equal((await homeOf('a@own.example', dns([], [{ name: 'imap.own.example', port: 993, priority: 1, weight: 1 }]))).imap.host, 'imap.own.example')
  assert.equal(await homeOf('a@none.example', dns([])), null)
})
await test('no password in any answer, any log line or any file but the vault', async () => {
  const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]))
  const all = [...said, ...worlds.flatMap((w) => files(w.dir).filter((f) => !f.endsWith('secrets.env')).map((f) => readFileSync(f, 'utf8')))].join('\n')
  for (const p of [PASSWORD, PASSWORD.replace(/ /g, ''), 'my-usual-password']) assert.ok(!all.includes(p))
  const kept = worlds.map((w) => JSON.stringify(w.base.picture())).join('\n'); assert.ok(kept.includes(OWN)); for (const p of [PASSWORD, PASSWORD.replace(/ /g, ''), 'my-usual-password']) assert.ok(!kept.includes(p))
})
console.warn = log
await post.close()
for (const w of worlds) rmSync(w.dir, { recursive: true, force: true })
console.log('===TEST_MAILBOX_OK===')
process.exit(0)
