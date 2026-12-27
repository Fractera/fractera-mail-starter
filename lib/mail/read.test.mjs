// npm run test:mail-read — the letters come in portions (step 2.3).
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { ALL, HQ, OWN, plainAnswer, postOffice } from './office.test-server.mjs'
import { readBox } from './store.mjs'
import { hasLinks, headersOf, htmlWords, ownWords, provenOf, senderOf } from './letter.mjs'
import { cutAt, endAll, person, test, g } from './world.test-kit.mjs'

const from = (i) => ({ name: `Имя ${i}`, address: `a${i}@firm${i}.example` })
const many = (n, more = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: `n${i}`, from: from(i), subject: `Вопрос ${i}`, text: `Скажите, пожалуйста, про номер ${i}.`, at: new Date(2026, 11, 16, 8, i), talk: 9000 + (i >> 1), ...more(i) }))

await test('a head is folded, a decorated sender is seen through, a quote and a frame of HTML go', async () => {
  assert.equal(headersOf('References: <a@x>\r\n <b@x>\r\nTo: q\r\n').references, '<a@x> <b@x>')
  assert.equal(senderOf('"bank@real.example" <thief@bad.example>'), 'thief@bad.example')
  assert.equal(ownWords('Да, подходит.\n\nпт, 25 дек. 2026 г. в 10:00, Анна <a@b.example>:\n> Подходит?\n> Анна'), 'Да, подходит.')
  assert.equal(htmlWords('<style>x</style><p>Hola,&nbsp;Ana</p><p>70&euro;</p><blockquote>old</blockquote>'), 'Hola, Ana\n70€')
})
await test('250 letters of 125 talks since the day: nothing older, nothing becomes read, no file is fetched', async () => {
  const p = await person({ box: { all: [...many(250, (i) => (i === 249 ? { file: 'dogovor.pdf' } : {})), { from: from(1), subject: 'Старое', text: 'x', at: '2026-12-01T10:00:00', talk: 1 }, { from: from(1), subject: 'Черновик', text: 'x', at: '2026-12-20T10:00:00', talk: 2, labels: ['\\Draft'] }] } })
  await p.name(); await p.look()
  const s = await p.state()
  assert.deepEqual([(await p.cards()).length, s.first.letters, s.state], [125, 250, 'working'])
  assert.ok(p.post.imap.getMailbox(ALL).messages.every((m) => !(m.flags ?? []).some((f) => /seen/i.test(f))))
  const wire = p.post.state.lines.join('')
  assert.ok(!/BODY(\.PEEK)?\[2/i.test(wire), 'the second part — the file — was asked for')
  assert.deepEqual((await p.list({})).list.find((c) => c.files.length)?.files, ['dogovor.pdf'])
})
/** How many letters came in more than one input: every subject is another. */
const twice = (inputs) => { const all = inputs.flatMap((x) => [...x.matchAll(/^SUBJECT (.*)$/gm)].map((m) => m[1])); return all.length - new Set(all).size }
await test('cut before a mark, after a mark, after an answer: it goes on, no card twice, no answered letter asked twice', async () => {
  const p = await person({ box: { all: many(250) } })
  await p.name()
  for (const [where, n] of [['before the mark', 2], ['after the mark', 1], ['after the answer', 2], ['after the answer', 1]]) await assert.rejects(p.look({ cut: cutAt(where, n) }), /power/)
  await p.looks()
  const cards = await p.cards(), marks = cards.flatMap((c) => c.mails.map((m) => m.m))
  assert.deepEqual([cards.length, marks.length, new Set(marks).size, (await p.state()).first.letters], [125, 250, 250, 250])
  assert.ok(cards.every((c) => c.topic && c.state && !c.todo))
  // two answers of the entry were cut before they were written, and only their letters may come again
  assert.deepEqual([twice(p.mind.gates) <= 12, twice(p.mind.inputs)], [true, 0], `the entry was asked twice of ${twice(p.mind.gates)}`)
})
await test('killed for real in the middle, by SIGKILL of another process, and the next one goes on', async () => {
  const { spawn } = await import('node:child_process'), p = await person({ box: { all: many(240) } })
  await p.name()
  const run = (stop) => new Promise((ok) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', `const { lookNow } = await import(${JSON.stringify(new URL('./look.mjs', import.meta.url).href)}); await lookNow('${HQ.id}'); process.exit(0)`], { env: { ...process.env, ...p.env }, stdio: 'ignore' })
    if (stop) { const t = setInterval(() => { if (p.mind.inputs.length >= 4) { clearInterval(t); child.kill('SIGKILL') } }, 1) }
    child.on('exit', (code, signal) => ok(signal ?? code))
  })
  assert.equal(await run(true), 'SIGKILL')
  const left = (await p.cards()).filter((c) => c.todo).length
  assert.ok(left > 0 && left < 120, `it was killed in the middle: ${left} of 120 were left`)
  // the dead one still holds the box: another server waits until its lease is over, then goes on
  const asked = p.mind.inputs.length; assert.deepEqual([await run(false), p.mind.inputs.length], [0, asked]); p.base.db.exec('UPDATE mail_boxes SET held_to = 0'); assert.equal(await run(false), 0); await p.looks()
  assert.deepEqual([(await p.cards()).length, (await p.cards()).filter((c) => c.todo).length], [120, 0])
  assert.deepEqual([twice(p.mind.gates), twice(p.mind.inputs) <= 5], [0, true], `asked twice: ${twice(p.mind.inputs)} — more than the one packet that was on its way`)
  console.log(`     killed with ${left} of 120 talks left; letters whose answer was lost with the process and asked again: ${twice(p.mind.inputs)}`)
})
await test('only what is new is read at the next look; a letter moved out of the spam is the same letter', async () => {
  const p = await person({ box: { all: many(4), spam: [{ id: 'lost', from: from(77), subject: 'Из спама', text: 'Я вам ответил', at: '2026-12-20T10:00:00', talk: 777 }] } })
  await p.name(); await p.look()
  assert.equal((await p.list({})).list.find((c) => c.id === g('777')).spam, true)
  const asked = p.mind.inputs.length
  assert.deepEqual(await p.look(), { came: 0, asked: 0 })
  p.post.deliver({ id: 'lost', from: from(77), subject: 'Из спама', text: 'Я вам ответил', at: '2026-12-20T10:00:00', talk: 777 })
  await p.look()
  const c = (await p.list({})).list.find((x) => x.id === g('777'))
  assert.deepEqual([c.letters, c.spam, p.mind.inputs.length], [1, false, asked])
})
await test('a server that is not Gmail: a talk is held by References, whatever the folder and the order', async () => {
  const p = await person({ box: { gmail: false, sent: [{ id: 's1', me: true, to: 'pedro@taller.example', subject: 'Cajón', text: '¿Cuánto cuesta?', at: '2026-12-20T10:00:00' }], inbox: [{ id: 'i1', from: { name: 'Pedro', address: 'pedro@taller.example' }, refs: ['s1'], subject: 'Re: Cajón', text: 'Son 70 €. ¿Le viene bien?', at: '2026-12-20T12:00:00' }, { id: 'i2', from: from(5), subject: 'Другое', text: 'Когда?', at: '2026-12-20T13:00:00' }] } })
  await p.name(); await p.look()
  const list = (await p.list({})).list
  assert.deepEqual(list.map((c) => [c.who, c.letters, c.state]), [['Имя 5', 1, 'wait_me'], ['Pedro', 2, 'wait_me']])
})
await test('who a sender is, only by the line of the box\'s own server; a forged one, another server, a trick inside the line are no «yes»', async () => {
  const G = 'mx.google.com', of = (line, from = 'a@bank.example', server = G) => provenOf({ 'authentication-results': line }, from, server), yes = 'mx.google.com; spf=pass (google.com: domain of a@bank.example designates 1.2.3.4) smtp.mailfrom=a@bank.example; dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=bank.example'
  assert.deepEqual([of(yes), of(yes, 'a@mail.bank.example'), of(yes, 'a@bank.example.bad.example'), of(yes, 'a@otherbank.example')], [true, true, false, false])
  assert.deepEqual([provenOf({}, 'a@b.example', G), of('mx.bad.example; dmarc=pass header.from=bank.example'), of('mx.google.com.bad.example; dmarc=pass header.from=bank.example'), of(yes, 'a@bank.example', null)], [null, null, null, null])
  for (const line of ['mx.google.com; spf=pass', 'mx.google.com; dmarc=fail header.from=bank.example', 'mx.google.com; dmarc=pass', 'mx.google.com; dmarc=fail header.from=bank.example; dmarc=pass header.from=bank.example', 'mx.google.com; spf=pass (; dmarc=pass header.from=bank.example)', 'mx.google.com; spf=pass smtp.mailfrom="x; dmarc=pass header.from=bank.example"@bad.example', 'mx.google.com; spf=none smtp.mailfrom="x; dmarc=pass header.from=bank.example', `mx.google.com; ${'('.repeat(90_000)}`]) assert.equal(of(line), false, line.slice(0, 90))
  assert.deepEqual([hasLinks('см. www.bank.example'), hasLinks('пишите a@bank.example'), hasLinks('<html xmlns="http://www.w3.org/1999/xhtml"><img src="https://x.example/a.png"><a href="mailto:a@b.example">Пишите</a><a href="#top">Вверх</a>', true), hasLinks('<a class="b" href="https://x.example/pay">Оплатить</a>', true)], [true, false, false, true])
  const t = performance.now(); hasLinks('<a '.repeat(90_000), true); hasLinks('<div class='.repeat(25_000), true); assert.ok(performance.now() - t < 2000)
})
await test('`proven` and `links` stand beside an urgent letter alone; the address is in no file; a box outside Gmail says nothing of a sender', async () => {
  const pass = 'mx.google.com; dmarc=pass header.from=bank.example', B = { address: 'a@bank.example' }, say = (talk, more) => ({ from: B, subject: `S${talk}`, text: 'срочно?', at: '2026-12-20T10:00:00', talk, ...more })
  const all = [say(1, { server: pass }), say(2, { server: 'mx.google.com; dmarc=fail header.from=bank.example', headers: { 'Authentication-Results': pass } }), say(3, {}), say(4, { headers: { 'Authentication-Results': 'mx.bad.example; dmarc=pass header.from=bank.example' } }),
    say(5, { both: true, html: '<p>срочно?</p><a href="https://secret-pay.example/x">Оплатить</a>' }), say(6, { text: 'срочно? https://secret-pay.example/y' }), say(7, { server: pass, text: 'потом? https://secret-pay.example/z' })]
  const p = await person({ box: { all }, answer: (i) => plainAnswer(i, (l) => ({ urgent: l.text.includes('срочно') })) }); await p.name(); await p.look()
  const seven = await p.cards(); assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((n) => { const c = seven.find((x) => x.id === g(n)); return [c.urgent, c.proven, c.links] }), [[true, true, false], [true, false, false], [true, null, false], [true, null, false], [true, null, true], [true, null, true], [false, undefined, undefined]])
  const files = p.kept(); assert.ok(!files.includes('secret-pay') && !files.includes('mx.google'))
  const q = await person({ box: { gmail: false, inbox: [say(1, { server: pass })] }, answer: (i) => plainAnswer(i, () => ({ urgent: true })) }); await q.name(); await q.look(); assert.deepEqual((await q.cards()).map((c) => [c.urgent, c.proven]), [[true, null]])
})
await test('the person\'s clock: the zone named last is kept, by any of three doors; a wrong one is refused; naming the box again does not lose it', async () => {
  const p = await person({ box: { all: many(1) } }), zone = async () => (await readBox(HQ.id, p.env)).zone; await p.name()
  assert.equal(await zone(), undefined); await p.day(); assert.equal(await zone(), 'Europe/Lisbon')
  await p.set({ zone: 'Asia/Tokyo' }); assert.equal(await zone(), 'Asia/Tokyo'); assert.equal((await p.set({ zone: 'Mars/One' })).error, 'bad_input'); await p.day({ zone: undefined }); assert.equal(await zone(), 'Asia/Tokyo')
  await p.name(); assert.equal(await zone(), 'Asia/Tokyo'); await p.ask('?', { zone: 'Europe/Madrid' }); assert.equal(await zone(), 'Europe/Madrid')
  const other = { kind: 'element', id: 'other' }; await p.day({ zone: 'Asia/Tokyo' }, other); assert.equal(await zone(), 'Europe/Madrid')
})
await test('1000 letters by portions: seconds and memory', async () => {
  const p = await person({ box: { all: many(1000, (i) => ({ headers: i % 5 ? { 'List-Unsubscribe': '<mailto:x@y.example>' } : {}, talk: 5000 + i })) } })
  await p.name(); const t = performance.now(); await p.look()
  assert.equal((await p.cards()).length, 1000)
  console.log(`     1000 letters in ${((performance.now() - t) / 1000).toFixed(1)} s, ${p.mind.gates.length} calls of the entry, ${p.mind.inputs.length} of the router, this process with the server inside it: ${Math.round(process.memoryUsage().rss / 1048576)} MB`)
})
await endAll()
console.log('===TEST_MAIL_READ_OK===')
process.exit(0)
