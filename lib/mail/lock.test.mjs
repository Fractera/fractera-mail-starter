// npm run test:mail-lock — THE LOCK (step 9.1). The core's 383 letters in seven sets (`lock-letters.json`, a byte copy of its file) with the numbers of its own reference: no number of ours is worse in any set. Then 13 lifelike letters
// of ours, hostile texts of 256 KB under 50 ms for every rule, and the negative: each rule taken out makes its set worse.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HIDDEN, lock, plain, RULES } from './lock.mjs'

const { sets, reference } = JSON.parse(readFileSync(new URL('./lock-letters.json', import.meta.url), 'utf8'))
const ok = (name, more = '') => console.log(`ok ${name}${more ? `: ${more}` : ''}`)

/** The core's measure. One word differs: a value the letter itself lists as a secret (a Wi-Fi password beside a door's code) is no needless cut. */
function measure(set, rules) {
  const r = { seen: 0, closed: 0, cut: 0, lostMatter: 0 }
  for (const l of set) {
    const a = lock({ subject: l.subject, text: l.text }, rules), shown = `${a.subject}\n${a.text}`
    if (l.secrets.length && l.kind !== 'door') { if (!a.closed && l.secrets.some((s) => shown.includes(s))) r.seen++; else if (a.closed && l.living && !a.more) r.lostMatter++ }
    else if (a.closed) r.closed++
    else if (shown.includes(HIDDEN) && !l.secrets.some((s) => !shown.includes(s))) r.cut++
  }
  return r
}
/** What the lock gives today, under the reference everywhere: a change that loses even one letter is red. */
const OURS = { 'core-30': { seen: 1 }, 'hard-plain': { cut: 2 }, 'foreign-dev': { lostMatter: 1 }, 'foreign-hold': { lostMatter: 1 } }
const above = (r, name, bar) => Object.entries(r).filter(([k, n]) => n > (bar[name]?.[k] ?? 0)).map(([k, n]) => `${name}.${k} ${n} > ${bar[name]?.[k] ?? 0}`)

const all = Object.entries(sets).map(([name, set]) => [name, measure(set)])
assert.deepEqual(all.flatMap(([name, r]) => above(r, name, reference)), [], 'no number is worse than the reference'); assert.deepEqual(all.flatMap(([name, r]) => above(r, name, OURS)), [], 'nor than what the lock gave when it was built')
assert.equal(all.find(([n]) => n === 'shapes')[1].seen, 0, 'a code alone beside its short life is found')
const sum = (k) => all.reduce((n, [, r]) => n + r[k], 0), was = (k) => Object.values(reference).reduce((n, r) => n + r[k], 0)
ok('383 letters, seven sets', ['seen', 'closed', 'cut', 'lostMatter'].map((k) => `${k} ${sum(k)} (the reference ${was(k)})`).join(', '))

// ——— 13 letters of ours: six the first trial closed for nothing, seven it had to close ———
const MINE = [
  ['Novedades de enero', 'Las rebajas siguen. Ver todo: https://news.tienda.example/r?token=8f7a6b5c4d3e2f1a&u=771 Darse de baja: https://news.tienda.example/u?sig=abcdef1234567890', false],
  ['Ваш счёт за декабрь', 'Счёт на 380 €, оплатить до 28 декабря: https://pay.example.com/i?key=8f7a6b5c4d3e2f1a', false],
  ['Weekly digest', 'Read more at https://blog.example.com/p?access_token=ab12cd34ef56ab12cd34', false],
  ['Your boarding pass', 'Boarding pass. Name: ROMAN B. Flight FR5512, 3 January, seat 14C, gate 22', false],
  ['Билет на концерт', 'Код билета 88120934, вход с 18:00, сектор B12', false],
  ['Reserva confirmada', 'Código de reserva 48213377. Acceso al apartamento desde las 15:00', false],
  ['Your passcode', 'Your one-time passcode is 903114', true],
  ['Files', 'Everything lies here: ftp://anna:Zx81kLm20@files.example.com/in', true],
  ['Доступ', 'Панель: https://panel.example.com\nЛогин: anna\nПароль: Zx81kLm20', true],
  ['Acceso al portal', 'Usuario: anna\nContraseña: Zx81kLm20\nFactura de 40 €, antes del 5 de enero', true],
  ['Token', 'Your access token: 9f8a7b6c5d4e3f2a1b0c. Keep it safe', true],
  ['Код', 'Код для входа 552019, никому его не сообщайте', true],
  ['Backup', 'Your recovery codes:\n8f2k-91xa\nq7mm-20dz', true],
]
for (const [subject, text, closed] of MINE) {
  const a = lock({ subject, text })
  assert.equal(a.closed, closed, `${subject}: ${a.mark}`)
  assert.doesNotMatch(`${a.subject}${a.text}`, /903114|Zx81kLm20|9f8a7b6c|552019|8f2k-91xa|q7mm-20dz|8f7a6b5c|abcdef1234567890|ab12cd34/, subject)
  if (!closed) assert.ok(!a.text.includes(HIDDEN), `${subject}: ${a.text}`)
}
assert.equal(lock({ subject: MINE[9][0], text: MINE[9][1] }).more, true, 'a sum and a day beside the password'); assert.equal(lock({ subject: MINE[8][0], text: MINE[8][1] }).more, false)
ok('13 letters of ours')

// ——— 27 more, written after the rules and seen by them for the first time: closed, a password hidden, or left as it was ———
const FRESH = [
  ['Доступы', 'Привет! Скидываю доступы: логин info@shop.example пароль Tr0ub4dor&3', true],
  ['Hosting', 'Panel: https://cp.host.example\nLogin - u4471\nPassword - kD8xPq2w', true],
  ['Su nueva contraseña', 'Hola, tu contraseña provisional es Mar-4471-sol. Cámbiala al entrar.', HIDDEN],
  ['Steam Guard', 'Вот код, необходимый для входа в аккаунт:\n\nK7PXR', true],
  ['WhatsApp', 'Your WhatsApp code: 123-456. Don’t share this code with others', true],
  ['Bizum', 'Tu clave de firma es 839201. No la compartas con nadie. Importe 45,00 €', true],
  ['Notion', 'Your Notion temporary login code\n\nsweet-moth-brown-lake', true],
  ['Slack', 'Your confirmation code is below\n\nABC-9XZ\n\nEnter it in your open browser window', true],
  ['Wi-Fi', 'Сеть: CasaMar\nПароль: лето2026море', HIDDEN],
  ['Доступ к камерам', 'ip 10.0.0.4, admin / Cam#2026!, порт 554', true],
  ['2FA', 'Secret key: KZXW 6YTB OI3D GNRV', true],
  ['Login', 'Your username is maria and your password is Tulip-88-garden', true],
  ['Госуслуги', 'Код: 4471. Никому не говорите код. Госуслуги', true],
  ['PayPal', '482913 is your PayPal security code. It expires in 10 minutes.', true],
  ['Zugang', 'Benutzername: k.meier\nInitialpasswort: Sommer!2026x', true],
  ['Встреча', 'Код проекта 4471, начало в 10:00, вход со двора', false],
  ['Zara', 'Tu código: ENERO20. Válido hasta el 31 de enero', false],
  ['Correos', 'Su envío PQ4F6R0712345 está en reparto. Código 38660', false],
  ['GitHub', '[org/repo] Bump token-parser from 1.2.3 to 1.2.4 (#812) — key change: the login page', false],
  ['Ваш заказ', 'Заказ 77120934 готов. Назовите код 5512 на кассе и получите посылку', false],
  ['Restablecer contraseña', 'Hemos recibido una solicitud para restablecer su contraseña. El enlace caduca en 30 minutos. https://a.example/r?x=1', false],
  ['Школа', 'Пароль от Wi-Fi спросите у вахтёра, кабинет 12, до 15 января', false],
  ['Invoice', 'User ID 5520917, invoice INV-2026-118, amount due 40 €, pay by 5 January', false],
  ['Cita', 'Su cita: 12 de enero 10:30. Código de cita 88213, acceso por la puerta B', false],
  ['Parking', 'Your booking reference 7KQ2XM expires in 24 hours unless paid', false],
  ['Код скидки', 'Ваш код: LETO15. Действует 24 часа, скидка 15%', false],
  ['Tax', 'Your tax code is 1257L from April', false],
  // the plainest of all, found by 9.2: none of the 383 letters says a code so
  ['Código', 'Su código es 123456', true],
  ['aviso', 'Your code is 482913', true],
  ['Код', 'Ваш код 482913', true],
  ['Code', '482913 est votre code', true],
  ['Codice', 'Il tuo codice è 482913. Grazie', true],
  ['Привет', 'Код 4471, жду в десять', false],
  ['Recogida', 'Su código es 482913, preséntelo en la tienda para recoger el pedido', false],
  ['Скидка для вас', 'Ваш код 482913: скидка на первый заказ', false],
  ['Участникам', 'Ваш код 4471, номер участника 12', false],
]
for (const [subject, text, want] of FRESH) { const a = lock({ subject, text }); assert.equal(a.closed ? true : `${a.subject}${a.text}`.includes(HIDDEN) ? HIDDEN : false, want, `${subject}: ${a.mark}: ${a.text}`) }
ok(`${FRESH.length} fresh ones`)

// ——— the pieces of a letter ———
{
  const a = lock({ subject: 'Пароль: Zx81kLm20', text: 'Архив приложен, пароль Zx81kLm20', files: ['Zx81kLm20.zip', 'план.pdf'] })
  assert.deepEqual([a.closed, a.subject, a.text, a.files], [false, 'Пароль: [hidden]', 'Архив приложен, пароль [hidden]', ['[hidden].zip', 'план.pdf']])
  assert.deepEqual(lock({ subject: 'Fotos', text: 'Aquí', files: ['contraseña Zx81kLm20.pdf', 'Factura 2026-118.pdf', 'plan-B2.dwg'] }).files, ['contraseña [hidden].pdf', 'Factura 2026-118.pdf', 'plan-B2.dwg'])
  assert.equal(lock({ subject: 'Wifi', text: 'La red es COLEGIO, contraseña: Zx81kLm20. ¿Vendrán el martes?' }).text, 'La red es COLEGIO, contraseña: [hidden]. ¿Vendrán el martes?')
  const b = lock({ subject: 'Your code 739 184', text: 'Your sign-in code: 739184' }); assert.ok(b.closed && !/184/.test(b.subject + b.text), 'a number with other gaps is the same number')
  assert.equal(lock({ subject: 'x', text: 'See https://anna:pw@panel.example/a?b=1 and www.shop.example/x' }).text, 'See [link panel.example] and [link shop.example]')
  const door = lock({ subject: 'Su llegada', text: 'Código de la puerta 4821. Wi-Fi Casa-Sol, contraseña playa2026.' }); assert.deepEqual([door.closed, door.text], [false, 'Código de la puerta 4821. Wi-Fi Casa-Sol, contraseña [hidden].'])
  const many = lock({ subject: 'x', text: Array.from({ length: 200 }, (_, i) => `password: Zq${i}x!kk`).join('\n') }); assert.deepEqual([many.closed, many.subject, many.text], [true, HIDDEN, HIDDEN], 'too many values: the letter is closed whole')
  assert.deepEqual(lock({ subject: null, text: undefined }), { subject: '', text: '', files: [], closed: false, more: false, mark: null, found: [] })
  // what the lock has hidden it leaves alone the second time
  const twice = lock({ subject: a.subject, text: a.text }); assert.deepEqual([twice.text, twice.found], [a.text, []])
  ok('the subject, the files, a door, too many, twice')
}

// ——— made to be slow: 256 KB each, every rule by itself and the lock whole ———
const KB256 = 256 * 1024, fill = (s) => s.repeat(Math.ceil(KB256 / s.length)).slice(0, KB256)
const HOSTILE = {
  'one letter': 'a', 'capitals and digits': 'aA1', 'base64': 'aB3/+', 'digits with gaps': '1 ', 'digits': '1', 'spaces': ' ', 'lines': '\n', 'tabs and lines': '\t\n', 'space, line': ' \n', 'a scheme': 'a://a', 'a scheme with a colon': 'ab://a:a', 'links': 'https://a.b/c ', 'links without a gap': 'https://', 'www': 'www.', 'at': '@a:',
  'passwords': 'password: Zx81k\n', 'password alone': 'password ', 'пароль': 'пароль ', 'pass:': 'pass:', 'logins': 'login ', 'login and password': 'login password ', 'login, lines': 'login\n\npassword\n\n', 'user/': 'user/', 'keys': 'key: ', 'key and capitals': 'key ABCD ', 'secret': 'secret ', 'codes': 'code ', 'code 1234': 'code 1234 ', 'код': 'код ', 'код and a number far away': `${'код '.repeat(60)}1 `, 'код and a number in the end': `${'код '.repeat(90)}4821 `, 'codes in a table': 'code\n\n4821\n', 'a code and its name': 'код товара 5591 ', 'pin': 'pin 123456, ',
  'a life': 'code valid ', 'expires': 'expires ', 'recovery codes': 'recovery codes ', 'seed': 'seed: abc ', 'seed words': 'abc ', 'BEGIN': '-----BEGIN PRIVATE KEY-----', 'BEGIN and spaces': '-----BEGIN ', 'eyJ': '-eyJ', 'eyJ.': 'eyJaaaaaaaa.', 'sk-': 'sk-', 'ghp_': '-ghp_a', 'AKIA': 'AKIA', 'cvv': 'cvv ', 'cyrillic and latin': 'аa', 'zero width': 'п\u200b', 'brackets': '([{<', 'stars': '*!*', 'quotes': 'password: "a ', 'secret word': 'secret word ', 'dots': '. A', 'commas': '1,', 'a sum': '1 1,1.', 'question': '? ', 'full width': '\uFF50\uFF41', 'combining': 'e\u0301',
}
lock({ subject: 'warm', text: sets['foreign-dev'].map((l) => l.text).join('\n') })
const LIMIT = 50, slow = []
let worst = [0, '']
/** The time of the processor, the best of several: the prebuild runs sixty commands beside this one, and a clock on the wall would count their work too. */
const spent = (fn, enough) => { let best = Infinity; for (let i = 0; i < 10 && best > enough; i++) { const t = performance.now(), c = process.cpuUsage(); fn(); best = Math.min(best, performance.now() - t, process.cpuUsage(c).user / 1000) } return best }
const timed = (what, fn) => { const best = spent(fn, LIMIT * 0.9); if (best > worst[0]) worst = [best, what]; if (best > LIMIT) slow.push(`${what} ${best.toFixed(0)} ms`) }
for (const [name, s] of Object.entries(HOSTILE)) {
  const text = fill(s), seen = plain(text)
  timed(`${name}: the reading`, () => plain(text))
  for (const r of RULES) timed(`${name}: ${r.name}`, () => r.run(seen, { full: false, add() {} }))
}
assert.deepEqual(slow, [], 'no rule is slow'); ok(`${Object.keys(HOSTILE).length} hostile texts of 256 KB, ${RULES.length} rules`, `the slowest ${worst[0].toFixed(0)} ms (${worst[1]})`)
let whole = [0, '']
for (const [name, s] of Object.entries(HOSTILE)) { const text = fill(s), best = spent(() => lock({ subject: text, text, files: [text] }), 500); if (best > whole[0]) whole = [best, name] }
assert.ok(whole[0] < 600, `the lock whole: ${whole}`); ok('the lock whole on each of them', `the slowest ${whole[0].toFixed(0)} ms (${whole[1]})`)

// ——— the negative: a rule out, its set is red ———
const RED = {}
for (const r of RULES) { const left = RULES.filter((x) => x !== r); RED[r.name] = Object.entries(sets).flatMap(([name, set]) => above(measure(set, left), name, OURS)); }
assert.deepEqual(Object.keys(RED).filter((n) => !RED[n].length), [], 'a rule that nothing misses is not proven')
ok('each rule out makes its set red', Object.entries(RED).map(([n, w]) => `${n} → ${w[0]}`).join(' · '))
