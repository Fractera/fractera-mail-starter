// npm run test:mail-store — the base of the mail (step 10.1): every statement of `store.mjs` through a door that answers as the node's own. `--real` sends the same statements through the REAL door of this element's base, every table under
// another name, and takes those tables away: it is run by hand, once after a change of the SQL. All rows are made up.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { baseOffice, KEY, realBase } from './base.test-server.mjs'
import { SCHEMA, TABLES } from './schema.mjs'
import * as store from './store.mjs'
import { boxOf } from './names.mjs'
import { boxes, countOwed, dropBox, freeBox, letters, marks, putBox, putHeads, putMark, putTold, setLetters, StoreSilent, takeBox } from './store.mjs'

/** The real door, every table under another name. */
async function realOffice() { const base = await realBase({ prefix: 'bench_store_', from: parseEnv(readFileSync('.env.local', 'utf8')) }); return { ...base, close: async () => { const left = await base.close(); console.log(`the real door: ${left} of our tables left`); assert.equal(left, 0) } } }
const office = process.argv.includes('--real') ? await realOffice() : await baseOffice(), { env } = office
let n = 0
const test = async (name, run) => { await run(); console.log(`ok   ${++n} ${name}`) }
const A = { caller: 'hq', box: 'k7m2qa' }, B = { caller: 'hq', box: 'p3x9zd' }, C = { caller: 'other', box: 'k7m2qa' }
const head = (i, more = {}) => ({ letter: String(1850001000000000000n + BigInt(i)), thread: '1850001000000000001', mid: `h${i}`, folder: 'All', uid: i, head: 'letter', mine: false, spam: false, re: i > 1, at: 1798189200 + i, got_at: 1798189300, address: `p${i}@x.example`, sent_to: ['a@b.example'], proven: true, job: null, answers: null, ...more })
const look = Array.from({ length: 30 }, (_, i) => head(i + 1))

try {
  await test('a look of thirty letters: a row for each, its number whole, its two debts open', async () => {
    assert.equal(await putHeads(A, look, env), 30)
    const [one, ...rest] = await letters(A, {}, env)
    assert.deepEqual([rest.length, one.letter, one.mine, one.proven, one.re, one.sent_to, one.answers, one.job, one.files, one.sorted_at, one.told_at], [29, '1850001000000000001', false, true, false, ['a@b.example'], null, null, [], null, null])
    assert.deepEqual([await countOwed(A, 'sorted_at', env), await countOwed(A, 'told_at', env)], [30, 30])
  })
  await test('the same look told again changes nothing but the place of a letter: its record, its marks and its debts stay', async () => {
    const [a, b] = look.map((x) => x.letter), rec = { gist: 'Предлагает четверг', about: 'Ремонт', kind: 'letter', topic: 'home', state: 'wait_me', request: true, urgent: false, sum: 180.5, numbers: [{ kind: 'order', value: '7' }], offer: null, sorted_at: 9 }
    assert.equal(await setLetters(A, Object.keys(rec), [{ letter: a, ...rec }, { letter: b, ...rec }], { owed: 'sorted_at' }, env), 2)
    assert.equal(await putTold(A, [a], 11, env), 1)
    const before = await letters(A, {}, env)
    await putHeads(A, look, env); await putHeads(A, look, env)
    assert.deepEqual(await letters(A, {}, env), before)
    await putHeads(A, [head(1, { folder: 'Spam', uid: 77, spam: true, thread: 'x', at: 1 })], env)
    const [one] = await letters(A, { letters: [a] }, env); assert.ok(one.left_at > 0, 'put into the spam by its person: thrown out'); assert.deepEqual(one, { ...before.find((x) => x.letter === a), folder: 'Spam', uid: 77, spam: true, left_at: one.left_at })
    await putHeads(A, [head(1)], env); assert.deepEqual((await letters(A, { letters: [a] }, env))[0], before.find((x) => x.letter === a), 'taken back')
    assert.deepEqual([one.gist, one.request, one.urgent, one.sum, one.numbers, one.offer], ['Предлагает четверг', true, false, 180.5, [{ kind: 'order', value: '7' }], null])
  })
  await test('a debt is paid once: a second record and a second «taken» change nothing, an unknown letter too', async () => {
    const [a, , c] = look.map((x) => x.letter)
    assert.deepEqual([await setLetters(A, ['gist', 'sorted_at'], [{ letter: a, gist: 'other', sorted_at: 12 }], { owed: 'sorted_at' }, env), await putTold(A, [a, c, '404'], 13, env), await putTold(A, [a, c], 14, env)], [0, 1, 0])
    assert.deepEqual((await letters(A, { letters: [a, c] }, env)).map((x) => [x.gist, x.told_at]), [['Предлагает четверг', 11], [null, 13]])
    assert.deepEqual([(await letters(A, { owed: 'told_at', most: 5 }, env)).map((x) => x.uid), await countOwed(A, 'told_at', env)], [[2, 4, 5, 6, 7], 28])
  })
  await test('a letter that a job sent gets its key, one that answers it is known by its number; another box and another caller see neither', async () => {
    const J = { caller: 'jobs', box: 'k7m2qa' }, mids = ['h1', 'h2', 'h404']
    await putHeads(J, [head(1, { mine: true }), head(2)], env); await store.putJob(J, { job: 'act1', address: 'p2@x.example', mid: 'h1', state: 'sent', at: 5 }, env)
    assert.deepEqual([(await store.nameJobs(J, env)).changes, (await store.nameJobs(J, env)).changes, (await letters(J, {}, env)).map((x) => [x.job, x.refused_at])], [1, 0, [['act1', null], [null, null]]])
    assert.deepEqual([[...await store.jobsOf(J, mids, env)], (await store.jobsOf({ ...J, box: 'other1' }, mids, env)).size, (await store.jobsOf(A, mids, env)).size], [[['h1', { job: 'act1', address: 'p2@x.example' }]], 0, 0])
  })
  await test('one number in two boxes and with two callers is three letters; a box taken away takes its own alone', async () => {
    await putHeads(B, [head(1, { address: 'b@x.example' })], env); await putHeads(C, [head(1, { address: 'c@x.example' })], env)
    const one = async (of) => (await letters(of, { letters: [look[0].letter] }, env))[0]?.address
    assert.deepEqual([await one(A), await one(B), await one(C)], ['p1@x.example', 'b@x.example', 'c@x.example'])
    await putMark(B, { folder: 'All', v: '1', last: 1 }, env); await putBox(B, { address: 'b@b.example', account: {} }, env); await dropBox(B, env)
    assert.deepEqual([await one(A), await one(B), await one(C), await marks(B, env), await boxes('hq', env)], ['p1@x.example', undefined, 'c@x.example', [], []])
  })
  await test('letters are asked for by thread, by address, by hour and by the letter they answer', async () => {
    const ids = async (q) => (await letters(A, q, env)).map((x) => x.letter.slice(-2))
    assert.deepEqual([(await ids({ thread: look[0].thread })).length, await ids({ addresses: ['p3@x.example', 'p5@x.example'] }), await ids({ from: 1798189228, to: 1798189230 }), await ids({ mids: ['h9'] }), await ids({ newest: true, most: 2 }), await ids({ letters: [] })], [30, ['03', '05'], ['28', '29'], ['09'], ['30', '29'], []])
  })
  await test('a mark goes forward alone, with the count of the closed letters in its own row; other numbers of the folder begin it anew', async () => {
    const put = (last, shut, v = '1') => putMark(A, { folder: 'All', v, last, shut }, env)
    assert.deepEqual([await put(30, { all: 2 }), await put(30, { all: 4 }), await put(12, { all: 9 }), await put(31, { all: 3 })], [1, 0, 0, 1]); assert.deepEqual(await marks(A, env), [{ folder: 'All', v: '1', last: 31, shut: { all: 3 } }])
    assert.equal(await put(5, {}, '2'), 1); assert.deepEqual(await marks(A, env), [{ folder: 'All', v: '2', last: 5, shut: {} }])
  })
  await test('a box is born without a hold, and named again it keeps the one it has; one server looks at a time, the same one goes on, a freed or a forgotten box is taken', async () => {
    await putBox(A, { address: 'anna@b.example', account: { lang: 'ru' } }, env); await putBox(A, { address: 'anna@b.example', account: { lang: 'en' } }, env)
    const [box] = await boxes('hq', env); assert.deepEqual([box.hold, box.live, box.account, box.look, box.labels], [false, true, { lang: 'en' }, {}, null])
    assert.deepEqual([await takeBox(A, 'one', 60, env), await takeBox(A, 'two', 60, env), await takeBox(A, 'one', 60, env)], [true, false, true])
    await freeBox(A, 'two', env); assert.equal(await takeBox(A, 'two', 60, env), false); await freeBox(A, 'one', env); assert.equal(await takeBox(A, 'two', -5, env), true); assert.equal(await takeBox(A, 'one', 60, env), true)
  })
  await test('what a statement carries cannot become a statement: a quote in a value is a value, a name of a column that is none is refused', async () => {
    const evil = "x'); DROP TABLE mail_letters; --"; await setLetters(A, ['who'], [{ letter: look[3].letter, who: evil }], {}, env); assert.equal((await letters(A, { letters: [look[3].letter] }, env))[0].who, evil)
    await assert.rejects(setLetters(A, ['who = 1, gist'], [{ letter: '1' }], {}, env), /no such column/)
  })
  await test('a talk by its letters: put twice it is one, its rules are put and taken one by one, and a card has its rows in the order they came', async () => {
    const T = { caller: 'hq', box: 't4lk5a' }, one = (i, more) => head(i, { mid: `t${i}`, ...more })
    await putHeads(T, [one(1, { thread: '7', address: 'a@x.example' }), one(2, { thread: '7', mine: true, sent_to: ['a@x.example', 'b@x.example'] }), one(3, { thread: '8', head: 'notice' }), one(4, { thread: '8', head: 'auto' }), one(5, { thread: '9', head: 'mailing' })], env)
    const rows = [{ thread: '7', at: 5, refs: null, touched: 5 }, { thread: '8', at: 6, refs: ['r1', 'r2'], touched: 5 }, { thread: '9', at: 7, refs: null, touched: 5 }]; await store.putTalks(T, rows, env); await store.putTalks(T, rows.map((r) => ({ ...r, at: r.at - 1 })), env)
    const talk = async (k) => (await store.cardRows(T, [k], env)).talks[0], rule = (add, drop = []) => store.setTalks(T, ['rules', 'state'], [{ thread: '7', rules: { add, drop }, state: 'act' }], env)
    assert.deepEqual([(await talk('7')).rules, (await talk('8')).at, (await talk('8')).refs], [null, 6, ['r1', 'r2']]); await rule([]); assert.deepEqual((await talk('7')).rules, []); await rule(['a', 'b']); await rule(['b', 'c'], ['a']); await rule(['c']); assert.deepEqual((await talk('7')).rules, ['b', 'c'])
    await store.setTalks(T, ['topic'], [{ thread: '9', topic: 'mailings' }], env); assert.deepEqual(await store.rowsByKind(T, env), { important: 2, rest: 2, mailings: 1 })
    assert.deepEqual([(await store.talksWith(T, ['t3', 'none'], env)), (await store.talksWith(T, ['r2'], env))], [['8'], ['8']])
    await store.putJob(T, { job: 'm-1', address: 'a@x.example', mid: 'j1', state: 'sent', at: 9, thread: '7' }, env); await store.putJob(T, { job: 'm-1', address: 'a@x.example', mid: 'j1', state: 'sent', at: 9, thread: '7' }, env); const all = await store.cardRows(T, undefined, env); assert.deepEqual([all.talks.length, all.mails.map((x) => x.uid), all.sent, await store.hasJob(T, 'j1', env), await store.hasJob(T, 'j2', env)], [3, [1, 2, 3, 4, 5], [{ thread: '7', mid: 'j1', at: 9 }], true, false])
    const ids = all.mails.map((x) => x.letter); await store.eraseSenders(T, ids.slice(0, 2), env); assert.deepEqual((await letters(T, { thread: '7' }, env)).map((x) => [x.address, x.sent_to.length]), [[null, 0], ['p2@x.example', 2]])
    await setLetters(T, ['offer'], [{ letter: ids[4], offer: { who: 'S' } }], {}, env); await setLetters(T, ['offer'], [{ letter: ids[4], offer: { who: 'T' } }, { letter: ids[0], offer: { who: 'T' } }], { there: 'offer' }, env); assert.deepEqual((await store.offerRows(T, env)).map((x) => [x.letter, x.offer]), [[ids[4], { who: 'T' }]]); await store.dropOffers(T, env); assert.deepEqual(await store.offerRows(T, env), [])
    await store.dropLetters(T, ids.slice(0, 2), env); await store.dropEmptyTalks(T, env); assert.deepEqual((await store.cardRows(T, undefined, env)).talks.map((x) => x.thread), ['8', '9'])
  })
  await test('the box, its state and what the person taught: only the named names change, a value made once stays, another box takes the rows of the first and nothing of what was taught', async () => {
    const who = 'hq001', at = (x) => ({ address: x, lang: 'ru', on: true }), first = await store.nameBox(who, at('one@b.example'), env); assert.equal(first.id, boxOf(who, 'one@b.example'))
    await store.patch(who, 'box', { zone: 'UTC', name: null, settings: { a: { b: 1 } } }, env); await store.patch(who, 'box', { settings: { c: 2 }, zone: undefined }, env); assert.deepEqual(await store.readBox(who, env), { ...first, hold: false, name: null, settings: { c: 2 } })
    assert.deepEqual([await store.once(who, 'secret', 'x', env), await store.once(who, 'secret', 'y', env)], ['x', 'x']); await store.patch(who, 'state', { word: { n: 1 }, looked: 5 }, env); await store.patch(who, 'state', { word: {} }, env); assert.deepEqual(await store.readState(who, env), { word: {}, looked: 5 }); await store.patch(who, 'offers', { again: 5 }, env); assert.deepEqual([await store.readPhrase(who, env), await store.readLabels(who, env)], [{ again: 5 }, null])
    await store.teach(who, { id: 'c1', sort: 'topic', body: { name: 'Теннис' } }, env); await store.teach(who, { id: 'r1', sort: 'own', body: { a: 1, left: ['x'] } }, env); await store.reteach(who, 'r1', { left: undefined, a: 2 }, env); assert.deepEqual([(await store.taught(who, ['own'], env))[0].body, await store.ownTopics(who, env)], [{ a: 2 }, [{ id: 'c1', name: 'Теннис' }]])
    await store.putClosed(who, { id: 'q', kind: 'domain', value: '@x.example', name: 'X', on: true, closedAt: 3 }, env); assert.deepEqual(await store.closedRows(who, env), [{ id: 'q', kind: 'domain', value: '@x.example', name: 'X', on: true, closedAt: 3 }])
    const ask = (key, t) => store.putAsked(who, { key, how: 'form', at: t }, { from: 10, most: 2 }, env); assert.deepEqual([await ask('a', 11), await ask('a', 12), await ask('b', 13), await ask('c', 14), (await store.askedRows(who, 0, env)).map((x) => x.key)], [true, false, true, true, ['c', 'b']]); await store.setAnswered(who, ['c'], env); assert.equal((await store.askedRows(who, 0, env))[0].answered, true)
    await putHeads({ caller: who, box: first.id }, [head(1)], env); await store.putMark({ caller: who, box: first.id }, { folder: 'All', v: '1', last: 1, shut: { a: 1 } }, env); await store.setShut({ caller: who, box: first.id }, 'All', { a: 2 }, {}, env); await store.setShut({ caller: who, box: first.id }, 'All', { a: 1 }, { b: 1 }, env); assert.deepEqual((await marks({ caller: who, box: first.id }, env))[0].shut, { b: 1 })
    const next = await store.nameBox(who, at('two@b.example'), env); assert.deepEqual([(await store.readBox(who, env)).id, (await boxes(who, env)).length, (await letters({ caller: who, box: first.id }, {}, env)).length, (await store.ownTopics(who, env)).length, (await store.callers(env)).includes(who)], [next.id, 1, 0, 1, true])
    await store.unteach(who, ['r1'], env); await store.dropClosed(who, 'q', env); assert.deepEqual([await store.taught(who, ['own'], env), await store.closedRows(who, env)], [[], []]); await assert.rejects(store.patch(who, 'box', { "x') --": 1 }, env), /no such name/)
  })
  await test('an empty base at the address of a closed one gets its tables; negative: with the address remembered it is red (GitHub, 28 December 2026)', async () => {
    const net = globalThis.fetch, at = 'http://one.test'; let now
    globalThis.fetch = (u, o) => (String(u).startsWith(at) ? now.direct(new URL(u).pathname, o) : net(u, o))
    const open = async () => { now = await baseOffice(); now.env.REMOTE_DATA_URL = at; return now.env }
    try {
      assert.equal(await store.readBox('a', await open()), null); await now.close(); assert.equal(await store.readBox('a', await open()), null)
      const remembered = globalThis.__mailBase.get(at); await now.close(); globalThis.__mailBase.set(at, remembered); await assert.rejects(store.readBox('a', await open()), /no such table: mail_boxes/); await now.close()
    } finally { globalThis.fetch = net }
  })
  await test('a box in a file goes through this door once; its hold is taken off for this box alone', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mail-old-')), file = join(dir, 'mail', 'moved', 'box.json'), mine = { ...env, SERVICE_DATA_DIR: dir }, lay = (address) => { mkdirSync(join(dir, 'mail', 'moved'), { recursive: true }); writeFileSync(file, JSON.stringify({ address, imap: { host: 'x' }, since: '2026-12-15', at: 5 })); globalThis.__mailBase.clear() }
    for (const address of ['one@b.example', 'two@b.example']) { lay(address); assert.deepEqual([(await store.readBox('moved', mine)).address, (await boxes('moved', mine)).length, existsSync(file)], ['one@b.example', 1, false]) }
    await store.setHold(A, true, env); assert.equal((await store.readBox('moved', env)).hold, true); await store.setHold({ caller: 'moved', box: boxOf('moved', 'one@b.example') }, false, env); assert.deepEqual([(await store.readBox('moved', env)).hold, (await boxes('hq', env)).find((b) => b.box === A.box).hold], [false, true])
    await dropBox({ caller: 'moved', box: boxOf('moved', 'one@b.example') }, env); rmSync(dir, { recursive: true, force: true })
  })
  await test('two writers of one thing go one after another, a broken one holds nobody', async () => {
    const seen = [], step = (n, ms) => store.inTurn('hq', 'x', env, async () => { seen.push(`${n}+`); await new Promise((ok) => setTimeout(ok, ms)); seen.push(`${n}-`); if (n === 1) throw new Error('broke') }); const [a] = await Promise.allSettled([step(1, 20), step(2, 1), step(3, 0)]); assert.deepEqual([a.status, seen.join(' ')], ['rejected', '1+ 1- 2+ 2- 3+ 3-'])
  })
  if (!office.real) {
    await test('a silent base, a refused key, no key at all: `store_silent`, never an empty list; an error of ours is another thing, and no word of a row stands in it', async () => {
      const silent = (e) => e instanceof StoreSilent && e.code === 'store_silent'
      office.state.silent = true; await assert.rejects(letters(A, {}, env), silent); office.heal(); assert.equal((await letters(A, {}, env)).length, 30)
      await assert.rejects(letters(A, {}, { ...env, ELEMENT_KEY: 'x' }), silent); await assert.rejects(letters(A, {}, {}), silent)
      await assert.rejects(setLetters(A, ['no_such'], [{ letter: '1', no_such: 'SECRET words' }], {}, env), (e) => !silent(e) && /no such column: no_such|no_such/.test(e.message) && !e.message.includes('SECRET'))
    })
    await test('a base silent at the first call is asked for its tables again', async () => {
      const late = await baseOffice(); late.state.silent = true; await assert.rejects(letters(A, {}, late.env), StoreSilent); late.heal(); assert.deepEqual(await letters(A, {}, late.env), []); assert.equal(late.said.filter((x) => x.sql.startsWith('CREATE')).length, SCHEMA.length); await late.close()
    })
    await test('no column could hold the words of a letter', () => { assert.ok(!SCHEMA.some((s) => /\b(?:text|body_text|html|raw|password)\s+(?:TEXT|BLOB)/.test(s))) })
    await test('negative: a key without the box — the letter of one box lies upon the other, and this very check is red', async () => {
      const spoiled = await baseOffice()
      for (const s of SCHEMA) spoiled.db.exec(s.replace('PRIMARY KEY (caller, box, letter)', 'PRIMARY KEY (caller, letter), UNIQUE (caller, box, letter)'))
      await putHeads(A, [head(1)], spoiled.env); await assert.rejects(putHeads(B, [head(1)], spoiled.env), /UNIQUE constraint/); await spoiled.close()
    })
  }
} finally { await office.close() }
console.log('===TEST_MAIL_STORE_OK===')
