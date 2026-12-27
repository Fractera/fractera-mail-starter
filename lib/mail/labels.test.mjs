// npm run test:mail-labels — the same two labels in Gmail (step 2.5). The stand-in keeps a label as a mark on a letter and as a folder, so its whole picture before and after can be compared.
import assert from 'node:assert/strict'
import { ALL, HQ, lettersOf, plainAnswer, SPAM } from './office.test-server.mjs'
import { readGroups } from './groups.mjs'
import { cutAt, endAll, person, test, g } from './world.test-kit.mjs'

const A = { address: 'marta@casa.example' }, at = (h) => `2026-12-20T${String(h).padStart(2, '0')}:00:00`
const HOME = { all: [
  { id: 'a', from: A, subject: 'Grifo', text: '¿Puede venir?', at: at(1), talk: 1, labels: ['Дом', '\\Important'] }, { me: true, to: A.address, refs: ['a'], subject: 'Re: Grifo', text: 'Sí', at: at(2), talk: 1 }, { from: A, subject: 'Re: Grifo', text: '¿Cuándo?', at: at(3), talk: 1, flags: ['\\Seen'] },
  { from: { address: 'news@shop.example' }, headers: { 'List-Unsubscribe': 'x' }, subject: 'Rebajas', text: 'x', at: at(4), talk: 2 },
], spam: [{ from: { address: 'b@c.example' }, subject: 'Hola', text: '¿Está?', at: at(5), talk: 3 }], labels: ['Дом', 'Работа'] }
const answer = (i) => plainAnswer(i, (l) => (l.address === A.address ? { topic: 'home' } : {}))
const mark = (p, uid, path) => p.post.labelsOf(uid, path).filter((l) => l.startsWith('Почта узла')).sort()

await test('every letter of a talk gets both labels under one parent; a letter in the spam gets none; nothing becomes read', async () => {
  const p = await person({ box: HOME, answer }); await p.name(); await p.look()
  for (const uid of [1, 2, 3]) assert.deepEqual(mark(p, uid), ['Почта узла/Дом', 'Почта узла/Ждут меня'])
  assert.deepEqual(mark(p, 4), ['Почта узла/Офферы', 'Почта узла/Рассылки', 'Почта узла/Шум'])
  assert.deepEqual(mark(p, 1, SPAM), [])
  assert.ok(p.post.labelsOf(1).includes('Дом') && p.post.labelsOf(1).includes('\\Important'))
  assert.deepEqual(p.post.imap.getMailbox(ALL).messages.map((m) => (m.flags ?? []).some((f) => /seen/i.test(f))), [false, false, true, false])
})
await test('a state that changes replaces OUR state label alone; a second look touches nothing', async () => {
  const p = await person({ box: HOME, answer }); await p.name(); await p.look()
  p.post.deliver({ me: true, to: A.address, subject: 'Re: Grifo', text: 'Mañana', at: at(6), talk: 1 }); await p.look()
  for (const uid of [1, 2, 3, 5]) assert.deepEqual(mark(p, uid), ['Почта узла/Дом', 'Почта узла/Жду я'])
  p.post.state.lines.length = 0; await p.look(); assert.ok(!/STORE|CREATE|DELETE/i.test(p.post.state.lines.join('')))
})
await test('put and taken back: labels, flags and folders are what they were; the person\'s own «Дом» survives', async () => {
  const p = await person({ box: HOME, answer }), before = p.post.picture()
  await p.name(); await p.look(); assert.notEqual(p.post.picture(), before)
  await p.set({ gmailLabels: false }); await p.look()
  assert.equal(p.post.picture(), before)
  assert.ok(p.post.labelsOf(1).includes('Дом'))
  assert.equal((await p.topics()).gmailLabels, false)
  await p.set({ gmailLabels: true }); await p.look(); assert.deepEqual(mark(p, 1), ['Почта узла/Дом', 'Почта узла/Ждут меня'])
})
await test('the person already has a label with our parent\'s name: we take another, theirs is never touched', async () => {
  const own = { ...HOME, all: HOME.all.map((l, i) => (i ? l : { ...l, labels: ['Почта узла/Дом'] })), labels: ['Почта узла', 'Почта узла/Дом'] }
  const p = await person({ box: own, answer }), before = p.post.picture(); await p.name(); await p.look()
  assert.deepEqual(p.post.labelsOf(3).filter((l) => l.startsWith('Почта')).sort(), ['Почта узла 2/Дом', 'Почта узла 2/Ждут меня'])
  await p.set({ gmailLabels: false }); await p.look(); assert.equal(p.post.picture(), before)
})
await test('a label the person made under our parent stays, and the parent with it', async () => {
  const p = await person({ box: HOME, answer }); await p.name(); await p.look()
  p.post.make('Почта узла/Моё'); await p.set({ gmailLabels: false }); await p.look()
  const left = p.post.folders().filter((f) => f.startsWith('Почта узла')); assert.deepEqual(left.sort(), ['Почта узла', 'Почта узла/Моё'])
})
await test('the power goes off between a label and its writing down: the next look ends with the same picture', async () => {
  const p = await person({ box: HOME, answer }), q = await person({ box: HOME, answer })
  await p.name(); await q.name(); await assert.rejects(p.look({ cut: cutAt('after a label') }), /power/); await p.look(); await q.look()
  assert.equal(p.post.picture(), q.post.picture())
})
await test('the mail is turned off: the labels stay as they are', async () => {
  const p = await person({ box: HOME, answer }); await p.name(); await p.look(); const before = p.post.picture()
  await p.set({ on: false }); await p.look(); assert.equal(p.post.picture(), before)
})
await test('the person\'s correction reaches Gmail at the next look; every command that changes names a label of ours', async () => {
  const p = await person({ box: HOME, answer }); await p.name(); await p.look(); p.post.state.lines.length = 0
  await p.fix({ id: g('1'), topic: 'money' }); await p.look(); assert.deepEqual(mark(p, 1), ['Почта узла/Деньги', 'Почта узла/Ждут меня'])
  const wire = p.post.state.lines.join(''); assert.ok(!/EXPUNGE|\\Deleted|\bMOVE\b|\bCOPY\b|APPEND/i.test(wire)); assert.ok(lettersOf(p.mind.inputs[0]).length)
})
const talk = (address, n, h) => ({ from: { address }, subject: `Тема ${n}`, text: '¿Puede?', at: at(h), talk: n })
const THREE = { all: [talk('mum@family.example', 1, 1), talk('tio@family.example', 2, 2), talk('gestor@work.example', 3, 3)], labels: ['Рабочие', 'Личные'] }
/** A rule by the talks it fits; the rows of the input tell their numbers. */
const keep = async (p, label, talks, o = {}) => {
  p.rule = (input) => ({ name: label, letters: 'x', text: 'x', label, color: 'blue', people: false, unclear: '', fits: input.split('\n').filter((l) => l.startsWith('[')).flatMap((l, i) => (talks.some((n) => l.includes(THREE.all[n - 1].from.address)) ? [i + 1] : [])), ...o })
  const { draft } = (await p.rules({ text: 'x' })).body; return (await p.rules({ keep: draft.id })).body.rule.id
}
const short = (p, uid) => mark(p, uid).map((l) => l.slice('Почта узла/'.length)).filter((l) => !['Работа', 'Ждут меня'].includes(l))
await test('a rule kept: its label is on the letters that fit and on no other; two rules — both; a new letter of the talk gets them too; deleted — the label is off, the letters are there', async () => {
  const p = await person({ box: THREE }), theirs = () => p.post.imap.getMailbox(ALL).messages.map((m) => [m.uid, (m.flags ?? []).length]); await p.name(); await p.look(); const before = p.post.picture(), flags = theirs()
  const { draft } = (await p.rules({ text: 'x' }, 'POST', HQ)).body; await p.look(); assert.equal(p.post.picture(), before, 'a draft marks nothing'); assert.ok(draft.id)
  const a = await keep(p, 'Личные', [1, 2]); await keep(p, 'Важное', [1]); await p.look()
  assert.deepEqual([1, 2, 3].map((u) => short(p, u)), [['Важное', 'Личные'], ['Личные'], []])
  for (const u of [1, 2, 3]) assert.deepEqual(mark(p, u).filter((l) => /Работа|Ждут меня/.test(l)).length, 2, 'the topic and the state stand')
  p.post.deliver(talk('mum@family.example', 1, 4)); await p.look(); assert.deepEqual(short(p, 4), ['Важное', 'Личные'])
  p.post.state.lines.length = 0; await p.rules({ id: a }, 'DELETE'); await p.look()
  assert.deepEqual([1, 2, 3, 4].map((u) => short(p, u)), [['Важное'], [], [], ['Важное']]); assert.deepEqual(theirs().slice(0, 3), flags); assert.equal(theirs().length, 4)
  assert.ok(!/EXPUNGE|\\Deleted|\bMOVE\b|\bCOPY\b|\\Seen/i.test(p.post.state.lines.join(''))); p.post.state.lines.length = 0; await p.look(); assert.ok(!/STORE|CREATE|DELETE/i.test(p.post.state.lines.join('')))
})
await test('the first rule has its label too; the person\'s own «Рабочие» and «Личные» are untouched; the switch off — none of ours, on — all of them again', async () => {
  const p = await person({ box: { ...THREE, all: [{ me: true, to: 'x@one.example', id: 'q', subject: 'Вопрос', text: '¿?', at: at(1), talk: 9 }, { ...talk('x@one.example', 9, 2), refs: ['q'], labels: ['Рабочие'] }, ...THREE.all] } }), before = p.post.picture(); await p.name(); await p.look()
  assert.deepEqual([1, 2, 3].map((u) => short(p, u)), [['Рабочие'], ['Рабочие'], []]); assert.ok(p.post.labelsOf(2).includes('Рабочие')); const all = p.post.picture()
  await p.set({ gmailLabels: false }); await p.look(); assert.equal(p.post.picture(), before); await keep(p, 'Личные', [1]); await p.look(); assert.equal(p.post.picture(), before, 'switched off: a new rule marks nothing')
  await p.rules({ id: 'r1' }, 'DELETE'); await p.set({ gmailLabels: true }); await p.look(); assert.equal(p.post.picture(), all)
})
await test('one label name of two rules, and of a rule and a topic, whatever its capitals: it goes only when nobody wants it', async () => {
  const p = await person({ box: THREE }); await p.name(); await p.look(); const a = await keep(p, 'Семья', [1, 2]), b = await keep(p, 'семья', [1]), c = await keep(p, 'работа', [1, 3]); await p.look()
  assert.deepEqual([1, 2, 3].map((u) => short(p, u)), [['Семья'], ['Семья'], []]); assert.deepEqual(p.post.folders().filter((f) => /семья|работа/i.test(f)), ['Почта узла/Работа', 'Почта узла/Семья'])
  await p.rules({ id: a }, 'DELETE'); await p.rules({ id: c }, 'DELETE'); await p.look(); assert.deepEqual([1, 2, 3].map((u) => short(p, u)), [['Семья'], [], []]); for (const u of [1, 2, 3]) assert.ok(mark(p, u).includes('Почта узла/Работа'))
  await p.rules({ id: b }, 'DELETE'); await p.look(); assert.deepEqual(short(p, 1), [])
})
await test('a label the person made under our parent, and a rule of that name in other capitals: our letters get theirs, and turning the labels off leaves it', async () => {
  const p = await person({ box: THREE }); await p.name(); await p.look(); p.post.make('Почта узла/личные');
  await keep(p, 'Личные', [1]); await p.look(); assert.deepEqual(short(p, 1), ['личные']); assert.ok((await readGroups(HQ.id, p.env)).own.length)
  await p.set({ gmailLabels: false }); await p.look(); assert.deepEqual(short(p, 1), []); assert.deepEqual(p.post.folders().filter((f) => f.startsWith('Почта узла')).sort(), ['Почта узла', 'Почта узла/личные'])
})
await endAll()
console.log('===TEST_MAIL_LABELS_OK===')
process.exit(0)
