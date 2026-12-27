// npm run test:mail-whole — the whole of part 1 on 200 made-up letters in three languages (step 2.7), the look in a process of its own, so that its memory is its own. The stand-in of the core's door
// knows the right answers: this proves the way of a letter, not the wit of a model (that is the core's bench, 2.1).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ALL, HQ, lettersOf } from './office.test-server.mjs'
import { endAll, person, test, g } from './world.test-kit.mjs'

const letters = JSON.parse(readFileSync(join(import.meta.dirname, 'pack', 'mail-sort.cases.json'), 'utf8')).letters.filter((l) => !l.control), bySubject = new Map(letters.map((l) => [l.subject, l]))
const at = (i) => new Date(2026, 11, 16 + Math.floor(i / 25), 8, i % 60)
const base = [...letters, ...letters].map((l, i) => ({ id: `w${i}`, from: l.from, subject: l.subject, text: l.text, headers: l.headers, at: at(i), talk: 1000 + i, want: l.want }))
const asks = base.filter((l, i) => i >= 80 && l.want.state.includes('wait_me')).slice(0, 20), replied = new Set(asks.map((l) => l.talk))
const mine = asks.map((l, i) => ({ me: true, to: l.from.address, refs: [l.id], subject: `Re: ${l.subject}`, text: 'Да, хорошо.', at: at(190 + i), talk: l.talk }))
const ads = Array.from({ length: 20 }, (_, i) => ({ from: { address: `news${i}@shop.example` }, headers: { 'List-Unsubscribe': '<mailto:x@y.example>' }, subject: `Новинки ${i}`, text: 'Смотрите наш каталог', at: at(i), talk: 3000 + i, want: { topic: ['mailings'], state: ['noise'] } }))
const all = [...base, ...mine, ...ads]
const answer = (input) => ({ letters: lettersOf(input).map((l) => { const c = bySubject.get(l.subject) ?? bySubject.get(l.subject.replace(/^Re: /, '')); return { n: l.n, topic: c.want.topic[0], state: c.want.state[0], request: c.want.request, line: 'Суть письма', proof: l.text.split(/\s+/).slice(0, 3).join(' '), sure: true } }) })

const look = (env) => new Promise((ok) => {
  let out = ''
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    const mb = () => Math.round(process.memoryUsage().rss / 1048576), url = ${JSON.stringify(import.meta.url)}
    const { tick } = await import(new URL('./clock.mjs', url).href)
    const asleep = mb(); let peak = asleep; const t = setInterval(() => { peak = Math.max(peak, mb()) }, 5), s = performance.now()
    await tick(); const seconds = (performance.now() - s) / 1000; clearInterval(t); peak = Math.max(peak, mb())
    console.log(JSON.stringify({ asleep, peak, seconds })); process.exit(0)`], { env: { ...process.env, ...env } })
  child.stdout.on('data', (d) => { out += d }); child.stderr.on('data', (d) => process.stderr.write(d)); child.on('close', () => ok(JSON.parse(out)))
})

await test('200 letters in three languages: every correspondence has a topic and a state, the wanted ones; the labels come and go', async () => {
  assert.equal(all.length, 200)
  const p = await person({ box: { all, labels: ['Дом'] }, answer }), before = p.post.picture()
  await p.name(); const m = await look(p.env), left = await p.owed(), looks = await p.looks(), cards = await p.cards()
  assert.ok(left > 0 && left <= 200 - 60, `the first look has a ceiling: ${left} are left`)
  assert.deepEqual([cards.length, cards.filter((c) => c.topic && c.state && !c.todo).length, (await p.state()).first.letters, (await p.state()).state], [180, 180, 200, 'working'])
  for (const l of [...base, ...ads]) { const c = cards.find((x) => x.id === g(l.talk)); assert.ok(l.want.topic.includes(c.topic), `${l.subject}: ${c.topic}`); assert.ok(replied.has(l.talk) ? c.state === 'wait_them' : l.want.state.includes(c.state), `${l.subject}: ${c.state}`) }
  const f = (await p.state()).first; assert.equal(f.mailings + f.notices + f.important + f.rest, 200)
  assert.ok(base.filter((l) => l.want.urgent).every((l) => !['know', 'noise'].includes(cards.find((c) => c.id === g(l.talk)).state)))
  assert.ok(p.post.imap.getMailbox(ALL).messages.every((x) => x['X-GM-LABELS'].length >= 3))
  await p.set({ gmailLabels: false }); await p.look(); assert.equal(p.post.picture(), before)
  const asked = p.mind.inputs.length, again = await look(p.env); assert.equal(p.mind.inputs.length, asked)
  console.log(`     the first look ${m.seconds.toFixed(1)} s, ${left} letters left to ${looks} more; ${p.mind.gates.length} calls of the entry, ${asked} of the router; the mail alone in a process: asleep ${m.asleep} MB, at work ${m.peak} MB, rows: ${JSON.stringify(f)}; a second waking, not yet its time: ${again.peak} MB`)
})
await endAll()
console.log('===TEST_MAIL_WHOLE_OK===')
process.exit(0)
