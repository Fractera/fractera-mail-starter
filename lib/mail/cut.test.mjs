// npm run test:mail-cut (`-- --every` — by hand, some minutes) — THE POWER GOES OFF AFTER EVERY STATEMENT OF A LOOK (step 10.3): before each, and after each that writes (a read that was lost has changed nothing), one run for each; every day only after each writer. The base is dark until «heal», the look is begun again, and then every table and the whole
// mailbox must be the same as of a look that nothing stopped. Three looks are cut: `first` — the first pass, `morning` — the next day's one, with the digest, an urgent word, a word of a rule and one thought about the mailings, `word` — by day, with an urgent word and the end of an old one.
// The negative: the mark of the folder written before its letters — a letter is lost, and this very check is red. Every letter and address is made up; the clock stands still, so a second is no difference.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mock } from 'node:test'
import { fileURLToPath } from 'node:url'

const ME = fileURLToPath(import.meta.url), arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] }
const SHARDS = 6, EVERY = process.argv.includes('--every')

if (arg('--shard') === null) {
  const SPOIL = `import { registerHooks } from 'node:module'; registerHooks({ load(url, c, next) { const r = next(url, c); if (!url.endsWith('/lib/mail/threads.mjs')) return r; const s = String(r.source), mark = /\\n  await putMark\\(of, \\{ folder, v, last[^\\n]*/.exec(s)[0]; if (!mark) throw new Error('nothing to spoil'); return { ...r, source: s.replace(mark, '').replace('\\n  await putHeads(of, came', mark + '\\n  await putHeads(of, came') } } })`
  const child = (look, shard, spoil) => new Promise((ok) => {
    let out = ''
    const c = spawn(process.execPath, [...(spoil ? ['--import', `data:text/javascript,${encodeURIComponent(SPOIL)}`] : []), ME, '--look', look, '--shard', String(shard), ...(spoil ? ['--few'] : EVERY ? ['--every'] : [])], { windowsHide: true })
    c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { out += d })
    c.on('close', () => { try { ok(JSON.parse(out.split('\n').find((l) => l.startsWith('{')))) } catch { ok({ broke: out }) } })
  })
  const run = async (look, spoil) => { const all = await Promise.all(Array.from({ length: SHARDS }, (_, i) => child(look, i, spoil))), broke = all.find((x) => x.broke); if (broke) throw new Error(broke.broke); return { statements: all[0].statements, writes: all[0].writes, runs: all.reduce((n, x) => n + x.runs, 0), bad: all.flatMap((x) => x.bad), letters: all[0].letters } }
  let n = 0
  for (const look of ['first', 'morning', 'word']) {
    const r = await run(look, false)
    assert.deepEqual(r.bad, [], `${look}: the tables differ after a cut`); assert.equal(r.runs, r.writes + (EVERY ? r.statements : 0)); assert.ok(r.writes > 15)
    console.log(`ok   ${++n} the look «${look}»: ${r.statements} statements, ${r.writes} of them write; cut ${EVERY ? 'before each and ' : ''}after each writer, ${r.runs} runs, ${r.letters} letters: the tables and the mailbox are those of an uncut look`)
  }
  const { bad } = await run('first', true)
  assert.ok(bad.some((x) => x.lost > 0), 'the mark went first, and nothing was lost: this check sees nothing')
  console.log(`ok   ${++n} negative: the mark before its letters — in ${bad.length} runs the tables differ, up to ${Math.max(...bad.map((x) => x.lost))} letters lost`)
  console.log('===TEST_MAIL_CUT_OK===')
  process.exit(0)
}

const NOW = Date.parse('2026-12-26T18:00:00Z'), NEXT_DAY = { morning: Date.parse('2026-12-27T08:01:00Z'), word: Date.parse('2026-12-27T10:01:00Z') }
mock.timers.enable({ apis: ['Date'], now: NOW })
const clock = (at) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: at }) }
const { person, g } = await import('./world.test-kit.mjs'), { ALL, HQ, OWN, plainAnswer, SPAM } = await import('./office.test-server.mjs')
const { changeGroups } = await import('./groups.mjs'), { changeThreads } = await import('./threads.mjs'), { patch, putClosed, putSenderRule } = await import('./store.mjs')
console.warn = () => {}
/** The base is asked without the network, its answers are the same. */
const net = globalThis.fetch, bases = new Map()
globalThis.fetch = (url, o) => { const base = bases.get(new URL(url).origin); return base ? base.direct(new URL(url).pathname, o) : net(url, o) }

const AD = { 'List-Unsubscribe': '<mailto:x@y.example>' }, at = (d, h) => `2026-12-${d}T${h}:00Z`, L = (id, address, talk, when, more = {}) => ({ id, from: { name: address.split('@')[0], address }, subject: `Тема ${id}`, text: `Скажите про ${id}?`, at: when, talk, ...more })
const HTML = { both: true, html: '<p>срочно</p><a href="https://pay.example/x">Оплатить</a>' }
const FIRST = [L('a1', 'pedro@taller.example', 1, at(20, '09:00')), L('a2', OWN, 1, at(20, '10:00'), { me: true, to: 'pedro@taller.example', refs: ['a1'] }), L('a3', 'pedro@taller.example', 1, at(20, '11:00'), { refs: ['a2'] }),
  L('b1', OWN, 2, at(21, '09:00'), { me: true, to: 'casa@muebles.example' }), L('c1', 'bank@closed.example', 3, at(21, '10:00')), L('c2', 'bank@closed.example', 3, at(22, '10:00')), L('d1', 'luz@power.example', 4, at(22, '11:00'), { text: 'срочно оплатите?', ...HTML }),
  L('e1', 'news@shop1.example', 5, at(23, '09:00'), { headers: AD, subject: 'Rebajas 20 %' }), L('e2', 'news@shop2.example', 6, at(23, '10:00'), { headers: AD }), L('f1', 'no-reply@site.example', 7, at(23, '11:00'), { subject: 'Код входа', text: 'Ваш код: 482913' }),
  L('p1', 'club@pinned.example', 8, at(23, '12:00')), L('h1', 'mama@family.example', 9, at(24, '09:00')), L('i1', 'mia@old.example', 10, at(24, '10:00'), { refs: ['before'] }), L('j1', 'x@one.example', 11, at(24, '11:00')), L('j2', 'x@two.example', 12, at(24, '12:00'))]
const NEXT = [L('n1', 'luz@power.example', 4, at(27, '07:40'), { text: 'срочно, сегодня отключим?', ...HTML }), L('n2', 'mama@family.example', 9, at(27, '07:45')), L('n3', 'news@shop3.example', 13, at(27, '07:50'), { headers: AD, subject: 'Rebajas 30 %' }), L('n4', 'bank@closed.example', 14, at(27, '07:51')), L('n5', OWN, 11, at(27, '07:52'), { me: true, to: 'x@one.example', refs: ['j1'] }), L('n6', 'club@pinned.example', 15, at(27, '07:53'))]
const own = (id, who, people = true) => ({ id, name: `Папка ${id}`, letters: 'x', text: 'x', label: { name: `Папка ${id}`, color: 'red' }, people, who, chat: true, at: NOW / 1000 - 86_400 * 9, from: `d${id}` })

/** The same person every time, up to the look that is cut. The question about the rule `r2` may come in either of two thoughts, with the letter or with the past: both know the same answer. */
async function start(look) {
  clock(NOW)
  const p = await person({ box: { all: structuredClone(FIRST), spam: [L('s1', 'lost@spam.example', 20, at(24, '13:00'))] }, answer: (i) => plainAnswer(i, (l) => ({ urgent: /срочно/.test(l.text), ...(/shop/.test(l.address) ? { topic: 'mailings', state: 'noise' } : {}), ...(/pinned/.test(l.address) ? { rules: ['r2'] } : {}) })), rule: () => ({ name: 'x', letters: 'x', text: 'x', label: 'x', color: 'red', people: false, fits: [1], unclear: '' }) })
  bases.set(p.env.REMOTE_DATA_URL, p.base)
  // the caller keeps two of these talks in its matters, a mailing among them, and takes every letter (step 10.5)
  p.whose = (b) => ({ said: b.do === 'whose' ? { ok: true, ours: b.letters.filter((l) => [g('1'), g('5')].includes(l.thread)).map((l) => ({ id: l.id })) } : { ok: true, taken: b.letters.map((l) => l.id) } })
  await p.name(); await p.set({ zone: 'UTC', digest: { on: look !== 'word', at: '08:00' } })
  await putClosed(HQ.id, { id: 'c0c0c0c0', kind: 'domain', value: '@closed.example', name: 'Банк', on: true, closedAt: NOW / 1000 }, p.env)
  await putSenderRule(HQ.id, { address: 'club@pinned.example', name: 'club', topic: 'home', state: 'know', at: NOW / 1000 }, p.env)
  await changeGroups(HQ.id, (x) => { x.own = [own('r1', ['mama@family.example']), own('r2', [], false)]; x.last = 2; x.offers = { chat: look !== 'word', set: NOW / 1000 - 1 } }, p.env)
  await p.asked({ key: 'form-1', host: 'two.example', at: NOW / 1000 - 86_400 * 8, line: 'Спросили цену' })
  if (look !== 'first') { await p.look(); if (look === 'word') await changeThreads(HQ.id, (t) => { t.cards[g('10')].told = { m: t.cards[g('10')].mails[0].m, end: true, big: { from: t.cards[g('10')].at, last: '2026-12-25' } } }, p.env); await patch(HQ.id, 'state', { began: 1 }, p.env); clock(NEXT_DAY[look]); for (const l of NEXT) p.post.deliver(structuredClone(l)); p.post.deliver(structuredClone({ ...L('s1', 'lost@spam.example', 20, at(24, '13:00')) }), ALL) }
  return p
}
/** `routed` is counted before the router is asked, so a call that was cut is counted twice: the day may only give less than it has, never more. */
const picture = (p) => ({ tables: Object.fromEntries(Object.entries(p.base.picture()).map(([t, rows]) => [t, rows.map((r) => r.replace(/\\*"port\\*":\d+/g, 'port').replace(/\\*"routed\\*":\{[^}]*\}/g, 'routed'))])), box: p.post.picture() })
const lettersIn = (x) => x.tables.mail_letters.length, WRITES = /^\s*(?:insert|update|delete|create)/i
const differ = (a, b) => [...Object.keys(a.tables).filter((t) => JSON.stringify(a.tables[t]) !== JSON.stringify(b.tables[t])).map((t) => ({ table: t, had: b.tables[t].filter((r) => !a.tables[t].includes(r)).slice(0, 2), want: a.tables[t].filter((r) => !b.tables[t].includes(r)).slice(0, 2) })), ...(a.box === b.box ? [] : [{ table: 'the mailbox', had: b.box, want: a.box }])]

const look = arg('--look'), shard = Number(arg('--shard')), whole = await start(look), before = whole.base.said.length
await whole.look()
const said = whole.base.said.slice(before), want = (await whole.look(), picture(whole)), bad = []
await whole.end()
let runs = 0
const cuts = said.flatMap((x, n) => { const writes = WRITES.test(x.sql); return [...(EVERY ? [{ n, when: 'before' }] : []), ...(writes ? [{ n, when: 'after' }] : [])] })
// the portion is among the first writers: the negative needs no more
for (let i = shard; i < (process.argv.includes('--few') ? 12 : cuts.length); i += SHARDS) {
  const { n, when } = cuts[i], p = await start(look)
  p.base.cutAfter(n, when)
  await p.look().catch(() => {})
  p.base.heal()
  await p.look()
  const got = picture(p), d = differ(want, got)
  if (d.length) bad.push({ n, when, sql: said[n].sql.slice(0, 90), lost: lettersIn(want) - lettersIn(got), d: process.argv.includes('--all') ? d : d.map((x) => x.table) })
  runs++
  p.end() // its servers close behind us
}
console.log(JSON.stringify({ statements: said.length, writes: said.filter((x) => WRITES.test(x.sql)).length, runs, bad, letters: lettersIn(want), told: whole.told.map((x) => x.kind), heard: whole.heard.length }))
process.exit(0)
