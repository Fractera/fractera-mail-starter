// THE LOCK (step 9.1). Every letter passes here before a model, a table or a door sees its words. Pure: no model, no network, no file. Two thresholds, never one:
//   CUT   — wide: whatever looks like a secret beside a word of access becomes `[hidden]`, and the letter goes on. A needless cut costs one number that is seen in Gmail.
//   CLOSE — strict: a login with its password, a key, a code to sign in said by its own words. A needless close costs a whole letter.
// 🔒 A stranger writes these texts, up to 256 KB of them: every pattern is bounded, every rule looks at no more than LOOKS places. A letter that has more of them, or more than MOST values, is closed.
// The rules stand in RULES by their names; `lock.test.mjs` takes them out one by one and wants its set red. Limits: a password named by no word of access («назовите слово апельсин») is left to the entry.
export const HIDDEN = '[hidden]'
const LOOKS = 200, MOST = 60, HEAD = 300, NAMES_OF_FILES = 20

// ——— one reading of a text: invisible marks out, one kind of space, one alphabet in a word, no long runs of emptiness ———
const LOOK = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', y: 'у', x: 'х', k: 'к', A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', X: 'Х', Y: 'У' }
const BACK = Object.fromEntries(Object.entries(LOOK).map(([l, c]) => [c, l]))
const swap = (w, m) => [...w].map((c) => m[c] ?? c).join('')
const oneAlphabet = (w) => {
  if (!/[A-Za-z]/.test(w) || !/[А-Яа-яЁё]/.test(w)) return w
  const cy = swap(w, LOOK), la = swap(w, BACK)
  return !/[A-Za-z]/.test(cy) ? cy : !/[А-Яа-яЁё]/.test(la) ? la : w
}
/** Only a word that has both alphabets is touched: the rest of a text is never handed to a function. */
const MIXED = /(?<!\p{L})(?=\p{L}{0,39}[A-Za-z])(?=\p{L}{0,39}[А-Яа-яЁё])\p{L}{3,40}/gu
export const plain = (s) => String(s ?? '').normalize('NFC').replace(/[\uFF01-\uFF5E]{1,4000}/g, (w) => String.fromCharCode(...Array.from(w, (c) => c.charCodeAt(0) - 0xfee0)))
  .replace(/[\u00AD\u034F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '').replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ').replace(/\r\n?|[\u2028\u2029\v\f]/g, '\n')
  .replace(/[ \t]{3,}/g, (w) => (w.includes('\t') ? '\t' : '  ')).replace(/\n(?:[ \t]{0,2}\n){2,}/g, '\n\n').replace(MIXED, oneAlphabet)

// ——— the words ———
const word = (s, inside = '') => new RegExp(`(?:(?<![\\p{L}\\d_])(?:${s})${inside})(?![\\p{L}_])`, 'giu')
const PASS = word('парол(?:ь|я|ю|ем|е)|пас|password|passcode|passphrase|passwd|pass(?=\\s?[:=])|pwd|pw(?=\\s?[:=])|contrase(?:ñ|n)a|clave(?:\\s+de\\s+(?:acceso|activaci[oó]n|firma|seguridad|un solo uso))?(?!\\s+(?:del?\\b|catastral|para el [eé]xito))|senha|palavra-passe|mot de passe|mdp|parola|hasło|гасло|şifre|wachtwoord', '|passwort|kennwort') // «Gerätepasswort» is one word
const LOGIN = word('логин|логін|имя пользователя|пользователь|учётная запись|учетная запись|username|user name|user id|user|login|usuario|identificador|identifiant|utilisateur|nome utente|utente|utilizador|benutzername|benutzer|benutzerkennung|kullanıcı adı|e-?mail|correo(?: electr[oó]nico)?|почта|account|admin|root')
const KEY = word('api[ -]?key|api[ -]?ключ\\p{L}{0,3}|ключ\\p{L}{0,3} api|access key|secret key|private key|client secret|secret|bearer|token|токен\\p{L}{0,3}|ключ|key|clave api|clave de api|clé(?: api)?|chiave(?: api)?')
const SOLD = /(?:licen[cs]e|licencia|лицензи\p{L}{0,8}|product|serial)[ -]?$/iu
const CODE = word('код(?:а|ом|у|е)?|code|passcode|c[oó]digo|codice|kod|pin(?:-?code)?|пин(?:-?код)?|puk|otp|tan')
const MANY = word('recovery codes?|backup codes?|резервн\\p{L}{1,4} код\\p{L}{0,3}|код\\p{L}{0,3} восстановлени\\p{L}{1,3}|c[oó]digos de (?:recuperaci[oó]n|respaldo)|codes de (?:secours|récupération)|codici di (?:recupero|backup)')
const TOLD = word('(?:секретн|кодов)\\p{L}{1,3} слов\\p{L}{1,2}|secret word|code ?word|palabra (?:secreta|clave)|mot secret|parola d.ordine')
const SEED = /(?:seed|мнемо|recovery phrase|фраз\p{L}{0,3} восстановлени\p{L}{0,3}|frase (?:semilla|de recuperaci[oó]n))[^\n]{0,60}?[:\n]\s{0,4}((?:\p{Ll}{3,10}[\s,]{1,4}){11,23}\p{Ll}{3,10})/giu
/** What a code opens: a way in. */
const IN = '(?:sign|log)[ -]?in|verif\\p{L}*|auth\\p{L}*|one[ -]?time|single[ -]?use|security|access|activation|подтвержд\\p{L}*|проверк\\p{L}*|проверочн\\p{L}*|вход\\p{L}*|войти|доступ\\p{L}*|авториз\\p{L}*|активац\\p{L}*|безопасност\\p{L}*|одноразов\\p{L}*|смс|sms|verificaci[oó]n|acceso|seguridad|confirmaci[oó]n|iniciar sesi[oó]n|inicio de sesi[oó]n|un solo uso|firma|best[aä]tigung\\p{L}*|anmeld\\p{L}*|vérification|connexion|sécurité|verifica|accesso|conferma'
/** What a code only names. */
const NAMES = 'товар\\p{L}*|скид\\p{L}*|промо\\p{L}*|купон\\p{L}*|проду\\p{L}*|акци\\p{L}*|стран\\p{L}*|город\\p{L}*|подраздел\\p{L}*|брон\\p{L}*|заказ\\p{L}*|посыл\\p{L}*|отслеж\\p{L}*|трек\\p{L}*|операци\\p{L}*|перевод\\p{L}*|анализ\\p{L}*|ошибк\\p{L}*|банк\\p{L}*|договор\\p{L}*|клиент\\p{L}*|билет\\p{L}*|склад\\p{L}*|полис\\p{L}*|документ\\p{L}*|вакансии|проект\\p{L}*|заявк\\p{L}*|участник\\p{L}*|групп\\p{L}*|назначени\\p{L}*|оплат\\p{L}*|чек\\p{L}*|postal\\p{L}*|zip|area|country|promo\\p{L}*|discount|coupon|voucher|gift|booking|reservation|order|tracking|product|error|fault|dress|source|bar|qr|swift|iata|customs|vacancy|job|project|tax|member|proyecto|cita|socio|reserva|descuento|promoci\\p{L}*|seguimiento|barras|cliente|producto|error|env[ií]o|pedido|expediente|localizador|seguro de verificaci[oó]n|csv|identificaci[oó]n fiscal|réservation|promotionnel|suivi|client|prenotazione|sconto|prodotto|spedizione|fiscale|vin|artikel\\p{L}*|buchung\\p{L}*|fehler\\p{L}*|получени\\p{L}*|выдач\\p{L}*|recogida|pick-?up|collection|retrait|ritiro|abholung'
const NAMED_AFTER = new RegExp(`^\\s*(?:de(?:l| la| los)?|di|du|da|for|of|для)?\\s*(?:su |tu |your |ваш\\p{L}* )?(?:${NAMES})(?!\\p{L})`, 'iu')
const NAMED_BEFORE = new RegExp(`(?:^|[^\\p{L}])(?:${NAMES})[\\s-]*$`, 'iu')
const OPENS_AFTER = new RegExp(`^\\s*(?:de(?:l| la)?|di|du|for|to|para|per|pour|для|zur|zum)?\\s*(?:${IN})(?!\\p{L})`, 'iu')
const OPENS_BEFORE = new RegExp(`(?:^|[^\\p{L}])(?:${IN})[\\s-]*$`, 'iu')
const QUIET = /никому|do not share|don.t share|no (?:lo |la )?compart|ne (?:le |la )?(?:partagez|communiquez)|non condividere|nicht weiter/iu
const OPENS = new RegExp(`(?<!\\p{L})(?:${IN})(?!\\p{L})|${QUIET.source}`, 'iu')
/** A word and a number, «LETO15»: a price is lowered by such a code, nobody comes in by it. */
const PROMO = /^\p{Lu}{4,}\d{1,4}$/u
const ENTER = /enter (?:it|this|the code)|введите (?:его|этот|код)|introdu\p{L}{1,5} (?:el |este )?c[oó]digo|saisissez ce code/iu
const CONFIRMS = /^\s*(?:de )?confirmation(?!\p{L})/iu
const ONCE = /одноразов|one[ -]?time/iu
const COMES_IN = /(?:sign|log)[ -]?in|одноразов|verif/iu
/** The short life of a code: «expires in 10 minutes», said near the number and nowhere else. */
const LAPSE = /(?:expires?|valid|good|действ\p{L}{1,6}|годен|caduca\p{L}{0,2}|v[aá]lido|expira|vence|expire|valable|scade|valido|g[uü]ltig|l[aä]uft)(?!\p{L})[^.\n\d]{0,24}\d{1,3}\s?(?:min|мин|sec|сек|seg|hour|час|hora|heure|ore(?!\p{L})|ora(?!\p{L})|stunde)/iu
const DOOR = /двер|домофон|подъезд|ворот|калитк|замк|замок|сейф|ключниц|ячейк|постамат|шлагбаум|сигнализац|door|gate|entry phone|lock ?box|key ?box|locker|building|puerta|portal(?!\p{L})|portero|caja|cajet|verja|garaje|parking|taquilla|porta(?!\p{L})|portone|portail|porte(?!\p{L})|digicode|haust[uü]r|schl[uü]ssel|alarm/iu
const STAY = /бронир|брон[ьи]|заезд|рейс|посадк|перрон|билет|отел|booking|reservation|check-?in|flight|boarding|hotel|reserva|vuelo|embarque|and[eé]n|billete|tren|alojamiento|vol(?!\p{L})|réservation|volo|prenotazione/iu
const MEET = /zoom|meet(?:ing)?(?!\p{L})|teams|webex|конференц|созвон|reuni[oó]n|videollamada/iu
/** A till: a code that lowers a price is no way in, though the same line says «sign in». */
const TILL = /checkout|на касс|бесплатн\p{L}{1,4} доставк|скидк|free (?:shipping|delivery)|% off|env[ií]o gratis|descuento/iu
/** «Your code is 482913» and not a word more: a short letter that names nothing a code could belong to. One that says how long it lives has a rule of its own. */
const YOURS = /(?<!\p{L})(?:your|ваш|твой|su|tu|votre|ton|ihr|dein|(?:il )?(?:tuo|suo)|(?:o )?seu|teu)\s{1,3}$/iu
const NAMED_AT_ALL = new RegExp(`(?<!\\p{L})(?:${NAMES})(?!\\p{L})`, 'iu')
const BARE = 200
/** Money that has gone already: its code of authorisation opens nothing. */
const PAID = /чек об оплате|плат[её]ж (?:выполнен|принят|проведён|проведен)|оплата (?:прошла|получена)|receipt|payment (?:received|successful|complete)|recibo de pago|pago (?:realizado|recibido|completado)|paiement (?:effectué|accepté)/iu
const GRANTED = /^\s*(?:de )?(?:авториз|autoriz|authori[sz])/iu
/** A day, a sum or a question beside the secret: the letter has another matter too. */
const LIFE = /(?<!\d)(?:\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?|\d{4}-\d{2}-\d{2})(?!\d)|(?<!\d)\d{1,2}(?:\s{1,2}de)?\s{1,2}(?:янв|фев|мар|апр|ма[йя]|июн|июл|авг|сен|окт|ноя|дек|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|ene|abr|ago|dic|gen|mag|giu|lug|set|ott|janv|févr|avr|juil|août|déc|okt|dez|mai)|(?:january|february|march|april|june|july|august|september|october|november|december) \d{1,2}|понедельник|вторник|сред[уа]|четверг|пятниц|суббот|воскресень|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunes|martes|miércoles|jueves|viernes|sábado|domingo|montag|dienstag|mittwoch|donnerstag|freitag|завтра|tomorrow|mañana|(?<!\d)\d{1,2}\s?(?:a|al|to|до|bis|à|[-–])\s?\d{1,2} (?:d[ií]as|days|дн|tage|jours|giorni)|(?<!\d)\d[\d .,]{0,14}(?:€|\$|£|₽|руб|eur|usd)|[€$£]\s?\d|\?(?=\s|$)/iu

// ——— what a value looks like ———
const strip = (v) => v.replace(/^[("'«“„[<:=—–\-/|]+/u, '').replace(/[.,;:)"'»”“\]>|]+$/u, '')
const kinds = (v) => [/\p{L}/u, /\d/, /[^\p{L}\d]/u].filter((r) => r.test(v)).length
const DATE = /^\d{1,4}[./-]\d{1,2}(?:[./-]\d{1,4})?$|^\d{1,2}[:.h]\d{2}$/
const common = (v) => DATE.test(v) || (/^[\d.,]+$/.test(v) && !/^\d{4,12}$/.test(v)) || /^\+\d[\d() -]{8,}$/.test(v) || /^(?:https?:|www\.|\[)/i.test(v) || /^[^@\s]+@[^@\s]+\.\p{L}{2,}$/u.test(v)
  || /\.(?:pdf|docx?|xlsx?|png|jpe?g|fig|zip|psd|dwg|txt|csv|html?)$/i.test(v) || /^(?:\p{L}\.)+\p{L}?$/u.test(v) || /^[\d.,]+(?:€|\$|£|₽|%|px|kg|кг|см|cm|mm|мм|gb|гб|mb|мб|kwh|квт)\.?$/iu.test(v) || /^[€$£₽]/.test(v) || /^v?\d+(?:\.\d+)+$/i.test(v)
const words = (v) => /^\p{L}+(?:[-'’/.]\p{L}+)*[!?]*$/u.test(v)
const strange = (v) => v.length >= 5 && v.length <= 80 && !common(v) && ((kinds(v) >= 2 && !words(v)) || /\p{Ll}\p{Lu}/u.test(v))
const digits = (v) => /^\d{4,12}$/.test(v)
const STOP = /^(?:и|или|для|от|на|по|в|во|не|нет|это|будет|был|была|есть|мы|вы|он|она|ваш|ваша|мой|твой|его|её|must|should|will|is|are|was|has|have|and|or|for|to|in|on|at|the|a|an|your|you|we|not|no|reset|changed|expired?|required|protected|y|o|de|del|la|el|los|las|en|es|ha|su|se|para|con|sin|por|debe|será|le|les|et|ou|du|des|est|di|il|e|per|der|die|das|und|ist|wird|скрыт|прежний|старый|новый|тот|same|below|attached|hidden|\[hidden\]|минимум|менее|at least|как)$/iu
const NUM = /(?<![\p{L}\d#№.,:/-])((?:[A-Z]-)?\d(?:[ -]?\d){3,7}|(?=[A-Z\d-]{0,9}\d)(?=[A-Z\d-]{0,9}[A-Z])[A-Z\d]{4,10})(?![\p{L}\d]|[.,:/]\d|\s?[€$£₽%])/u
const ALONE = new RegExp(`^(?:${NUM.source}|(?=[A-Z\\d-]*\\d)([A-Z\\d]{3,5}(?:-[A-Z\\d]{3,5}){1,2}))\\s*[.!]?$`, 'u')
const alone = (x) => { const m = ALONE.exec(x.trim()); return m?.[1] ?? m?.[2] }
/** A code of a few plain words, on its own line. */
const IN_WORDS = /^\p{Ll}{3,10}(?:-\p{Ll}{3,10}){2,5}$/u
/** What stands after a word: its own line, then the next cells of a table, three at most. */
const cells = (t, i) => t.slice(i, i + 220).split(/\n\s*/).slice(0, 4)
const SPLIT = /[.!?](?=\s+[\p{Lu}\d«"(])|\n/gu
const sentenceAt = (t, i) => {
  const from = Math.max(0, i - 400), part = t.slice(from, i + 400)
  let a = 0, b = part.length
  for (const m of part.matchAll(SPLIT)) { if (from + m.index < i) a = m.index + 1; else { b = m.index; break } }
  return part.slice(a, b)
}
const luhn = (d) => [...d].reverse().reduce((s, c, i) => s + (i % 2 ? (+c * 2 > 9 ? +c * 2 - 9 : +c * 2) : +c), 0) % 10 === 0
/** The places of a word, up to LOOKS; one more says «too many» and the letter is closed. `near`: a place with nothing of the kind around is passed by and not counted. */
function* places(t, re, out, near) {
  let n = 0, next = -1
  for (const m of t.matchAll(re)) {
    if (near) { if (next < m.index - 400) { near.lastIndex = Math.max(0, m.index - 400); next = near.exec(t)?.index ?? Infinity } if (next > m.index + 1200) continue }
    if (++n > LOOKS) { out.full = true; return }
    yield m
  }
}

// ——— the rules: each looks for its own kind of secret and tells `out.add(value, kind, strong)` ———
const BEGIN = /-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/g
const FORMATS = [/(?<![\w-])(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,200}/g, /(?<![\w-])(?:ghp|gho|ghs|ghu|github_pat|glpat|xox[abprs]|npm|hf|shpat|whsec)[-_][A-Za-z0-9_-]{16,200}/g, /(?<!\w)(?:AKIA|ASIA)[A-Z0-9]{16}(?!\w)/g, /(?<![\w-])AIza[\w-]{30,50}/g,
  /(?<![\w-])eyJ[\w-]{8,2000}\.[\w-]{8,4000}\.[\w-]{8,1000}/g, /(?<!\d)\d{8,10}:[A-Za-z0-9_-]{35}(?!\w)/g, /(?<![\w+/=])(?=[\w+/]{0,60}\d)(?=[\w+/]{0,60}[a-z])(?=[\w+/]{0,60}[A-Z])[\w+/]{36,120}={0,2}(?![\w+/=])/g]
const SAID = /^\s*(?:\([^)\n]{0,40}\)\s*)?[^:=\n—–]{0,40}?\s?(?:[:=—–]|-\s|(?<!\p{L})(?:это|is|es|ist|lautet|est|è|será|теперь|now)(?!\p{L})\s?:?)/iu
const COLUMNS = /(?<!\p{L})(?:логин|login|username|user|usuario|benutzer\p{L}{0,8}|identifiant|utente|utilizador)\s{0,3}(?:\||\/|и|and|y|und|et|e|,|\t| )\s{0,3}(?:пароль|password|pass|contraseña|clave|kennwort|passwort|mot de passe|senha|parola)([ \t]{0,3}[|:=—–-]?\s{0,4}\|?)\s{0,3}(\S{2,64})(\s{0,3}[/,|\t ]\s{0,3})(\S{3,64})([^\n]{0,3})/giu
const STROKE = /(?<![\p{L}\d])(?:root|admin\d{0,4}|user\d{0,4}|login)\s{0,3}[/|:]\s{0,3}(\S{6,64})/giu

export const RULES = [
  { name: 'keys by their look', run(t, out) {
    let end = 0
    for (const m of places(t, BEGIN, out)) { if (m.index < end) continue; const e = t.indexOf('-----END', m.index), near = e > 0 && e - m.index < 8000 ? e + 40 : m.index + 8000; end = t.indexOf('\n', near - 40); end = end < 0 || end > near ? near : end; out.add(t.slice(m.index, end), 'key', true) }
    for (const re of FORMATS) for (const m of places(t, re, out)) out.add(m[0], 'key', true)
  } },
  { name: 'cards', run(t, out) {
    for (const m of places(t, /(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, out)) { const d = m[0].replace(/\D/g, ''); if (/^(?:4|5[1-5]|2[2-7]|3[47]|6)/.test(d) && luhn(d) && !/\b[A-Z]{2}\d{2}[ \d]*$/.test(t.slice(Math.max(0, m.index - 12), m.index))) out.add(m[0].trim(), 'card') }
    for (const m of places(t, /(?<!\p{L})(?:cvv2?|cvc2?|код безопасности)\s{0,3}[:=—–-]?\s{0,3}(\d{3,4})(?!\d)/giu, out)) out.add(m[1], 'card')
  } },
  { name: 'words of a seed', run(t, out) { for (const m of places(t, SEED, out)) out.add(m[1], 'key', true) } },
  { name: 'codes in reserve', run(t, out) { let end = 0; for (const m of places(t, MANY, out)) { if (m.index < end) continue; end = m.index + 500; for (const x of t.slice(m.index + m[0].length, m.index + m[0].length + 500).split(/\s+/).map(strip)) if (strange(x) || /^\d{6,10}$/.test(x)) out.add(x, 'key', true) } } },
  { name: 'a password after its word', run(t, out) { for (const m of places(t, PASS, out)) password(t, m, out) } },
  { name: 'a word told in secret', run(t, out) { for (const m of places(t, TOLD, out)) { if (TILL.test(t.slice(Math.max(0, m.index - 100), m.index + 160))) continue; const v = /^[ :—–-]{0,4}(?:(?:это|is|es|est|che è|è)\s)?["«“]?([^\s"»”.,;]{4,40})/iu.exec(t.slice(m.index + m[0].length, m.index + m[0].length + 80))?.[1]; if (v && !STOP.test(v)) out.add(v, 'password', !words(v)) } } },
  { name: 'two columns', run(t, out) {
    for (const m of places(t, COLUMNS, out)) {
      const [, gap, , between, raw, rest] = m, v = strip(raw)
      // «Логин и пароль пришлём завтра» is a sentence: plain words are a pair only under a heading or after a mark, and only when they are the whole line
      if (strange(v) || digits(v) || (/[|:=—–\n-]/.test(gap) && !STOP.test(v) && (/[/|\t]/.test(between) || !rest.trim()))) out.add(v, 'pair', true)
    }
  } },
  { name: 'a login and a stroke', run(t, out) { for (const m of places(t, STROKE, out)) { const v = strip(m[1]); if (strange(v)) out.add(v, 'pair', true) } } },
  { name: 'a key after its word', run(t, out) {
    for (const m of places(t, KEY, out)) {
      if (SOLD.test(t.slice(Math.max(0, m.index - 20), m.index))) continue
      const at = m.index + m[0].length, near = cells(t, at).join(' \n ').slice(0, 160), v = near.split(/\s+/).map(strip).find((x) => x.length >= 16 && strange(x))
      if (v && /[:=\n—–]|(?:is|es|это|est|è)\s/iu.test(near.slice(0, near.indexOf(v)))) out.add(v, 'key', true)
      const groups = /(?<![A-Z\d])([A-Z2-7]{4}(?:[ -][A-Z2-7]{4}){3,7})(?![A-Z\d])/.exec(near); if (groups) out.add(groups[1], 'key', true)
    }
  } },
  { name: 'a code to come in', run(t, out) { const c = about(t); for (const m of places(t, CODE, out, /\d/g)) code(t, m, out, c) } },
  { name: 'a code with a short life', run(t, out) {
    const c = about(t)
    for (const m of places(t, CODE, out, /\d/g)) {
      const at = m.index + m[0].length, life = LAPSE.exec(t.slice(Math.max(0, m.index - 160), at + 260))
      if (!life || c.stay || NAMED_AFTER.test(t.slice(at, at + 40)) || NAMED_BEFORE.test(t.slice(Math.max(0, m.index - 40), m.index)) || TILL.test(sentenceAt(t, m.index)) || DOOR.test(t.slice(Math.max(0, m.index - 200), at + 260))) continue
      const [here, ...next] = cells(t, at), v = here.match(NUM)?.[1] ?? next.map(alone).find(Boolean) ?? t.slice(Math.max(0, m.index - 60), m.index).split('\n').map(alone).find(Boolean)
      if (v && !DATE.test(v) && !PROMO.test(v)) out.add(v, 'signin', true)
    }
  } },
]

/** A password after its word: in its own line, in the next cell, or somewhere near. */
function password(t, m, out) {
  const [here, ...next] = cells(t, m.index + m[0].length), cell = (next.find((x) => x.trim()) ?? '').trim()
  // its own cell is empty: the value is the next line that holds something, unless that is one more label. «Пароль Wi-Fi» has a cell too, but then only a strange value counts
  const only = /^\s*[:=—–-]?\s*$/.test(here), label = /^[ -]{1,2}[^\d:=.,!?\n]{2,24}:?\s*$/u.test(here)
  if (only || label) { const v = strip(cell); if (v && v.length <= 64 && !/\s/.test(v) && !common(v) && !STOP.test(v) && !/[:=]$/.test(cell) && (only || strange(v))) return out.add(v, 'password', true); if (label) return }
  const said = SAID.exec(here), quiet = QUIET.test(t.slice(m.index, m.index + 300)), tail = (said ? here.slice(said[0].length) : here).trim(), first = strip(tail.split(/\s+/)[0] ?? '')
  if (said) {
    const marked = /[:=]\s*$/.test(said[0]), quoted = /^["«“„]([^"»”“\n]{3,40})["»”“]/u.exec(tail)?.[1]
    if (quoted && !/\s/.test(quoted)) return out.add(quoted, 'password', !words(quoted))
    // a phrase of a few short pieces, most of them no words: «Kot 12345 !z»; what begins a new sentence is no part of it
    const pieces = tail.split(/\s+/)
    if (marked && pieces.length > 1 && pieces.length <= 4 && tail.length <= 40 && !STOP.test(first) && !DATE.test(first) && pieces.filter((x) => !words(strip(x) || x)).length > 1 && !pieces.some(common) && !/[:=]|[.!?]\s+[\p{Lu}¿¡]/u.test(tail)) return out.add(tail, 'password', true)
    if (first.length >= 3 && !STOP.test(first) && !DATE.test(first) && !/^https?:|^\[/.test(first) && (strange(first) || digits(first) || (marked && first.length >= 4 && /^\S{3,40}\s*(?:$|[.,;!)]|\s\p{Lu}|\n)/u.test(tail)))) return out.add(first, digits(first) && quiet ? 'signin' : 'password', true)
  } else if (strange(first)) return out.add(first, 'password', true)
  if (/^p(?:ass|w)$/i.test(m[0])) return
  const v = here.slice(0, 90).split(/\s+/).map(strip).find((x) => strange(x) || /^\d{6,12}$/.test(x)); if (v) out.add(v, 'password')
}
/** What the whole letter says, asked once. */
const about = (t) => { const quiet = QUIET.test(t); return { quiet, opens: OPENS.test(t), paid: PAID.test(t), stay: STAY.test(t) && !quiet && !ONCE.test(t), lapse: LAPSE.test(t), enter: ENTER.test(t), bare: t.length < BARE && !NAMED_AT_ALL.test(t) && !TILL.test(t) && !MEET.test(t) } }
/** A code: what it opens or what it names stands beside the word. */
function code(t, m, out, c) {
  const at = m.index + m[0].length, s = sentenceAt(t, m.index), [first, ...rest] = cells(t, at)
  const here = first.match(NUM)?.[1] ?? s.slice(0, Math.max(0, s.indexOf(m[0]))).match(NUM)?.[1] ?? rest.map(alone).find(Boolean)
  const said = here ? null : rest.map((x) => x.trim()).find((x) => IN_WORDS.test(x))
  if (said && (OPENS_AFTER.test(t.slice(at, at + 40)) || OPENS_BEFORE.test(t.slice(Math.max(0, m.index - 40), m.index)))) return out.add(said, 'signin', true)
  const v = here ?? t.slice(at, at + 1200).split('\n').slice(1, 9).map((x) => /^(\d(?:[ -]?\d){3,7})$/.exec(x.trim())?.[1]).find(Boolean)
  if (!v || DATE.test(v) || (!here && !OPENS.test(s))) return
  const before = t.slice(Math.max(0, m.index - 40), m.index), line = t.slice(at, at + 40)
  if (NAMED_AFTER.test(line) || NAMED_BEFORE.test(before) || (c.paid && GRANTED.test(line))) return
  const pin = /^(?:pin|пин|puk|otp|tan)/iu.test(m[0]) && !/map|карт[еу]/iu.test(line.slice(0, 12)), opens = pin || OPENS_AFTER.test(line) || OPENS_BEFORE.test(before) || ((c.quiet || c.lapse || c.enter) && (CONFIRMS.test(line) || /confirmation[ -]*$/i.test(before)))
  if (!opens && (TILL.test(s) || PROMO.test(v) || /^(?:19|20)\d\d$/.test(v))) return
  // the PIN code of India is a place: six digits and a town
  if (pin && /^\d{6}$/.test(v) && /^\s*,\s*\p{Lu}\p{Ll}{2}/u.test(t.slice(t.indexOf(v, m.index) + v.length, at + 260))) return
  if (DOOR.test(s) && !COMES_IN.test(s)) return out.add(v, 'door')
  if (c.stay) return
  if (opens) out.add(v, 'signin', true)
  else if (OPENS.test(s) || (c.opens && t.length < 400)) out.add(v, 'signin', t.length < 400 && /никому|do not share|don.t share|no (?:lo |la )?compart|sign|log ?in|войти|для входа|iniciar/iu.test(t))
  else if (c.bare && !c.lapse && YOURS.test(before)) out.add(v, 'signin', true)
  else if (/^\s*[:=—–]/.test(line)) out.add(v, 'signin')
}

// ——— the lock itself ———
const INSIDE = /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/]{1,100}:([^\s@/]{1,200})@/gi
const LINK = /(?:https?:\/\/|www\.)([^\s/?#<>"')\]]{1,253})[^\s<>"')\]]*/gi
const hosts = (s) => s.replace(/(?<=https?:\/\/)[^\s/@]{1,300}@/gi, '').replace(LINK, (_, h) => `[link ${h.replace(/^www\./i, '')}]`)
const safe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/** One value wherever it stands: a number also with other gaps between its digits, a short one never inside another. */
const wherever = (v) => { const d = /^\d(?:[ -]?\d)+$/.test(v), body = d ? [...v.replace(/\D/g, '')].join('[ -]?') : safe(v); return v.length < 6 || d ? `(?<![\\p{L}\\d])${body}(?![\\p{L}\\d])` : body }

/**
 * @param {{ subject?: string | null, text?: string | null, files?: string[] }} l
 * @param {typeof RULES} [rules] the tests alone take one out
 * @returns {{ subject: string, text: string, files: string[], closed: boolean, more: boolean, mark: string | null, found: { v: string, kind: string, strong: boolean }[] }} 🔒 `found` holds the values: it goes no further than the caller of this function
 */
export function lock({ subject, text, files }, rules = RULES) {
  const found = new Map(), out = { full: false, add(v, kind, strong = false) {
    const x = String(v ?? '').trim(); if (x.length < 2 || /^\[/.test(x)) return
    const old = found.get(x); if (old) { if (strong && old.kind !== 'door' && (old.kind === 'password' || old.kind === 'card' || !old.strong) && kind !== 'password') old.kind = kind; old.strong ||= strong } else if (found.size < MOST) found.set(x, { v: x, kind, strong }); else out.full = true
  } }
  const parts = [plain(subject).replace(/\s+/g, ' ').trim().slice(0, HEAD), plain(text), ...(files ?? []).slice(0, NAMES_OF_FILES).map((f) => plain(f).replace(/\s+/g, ' ').slice(0, 120))]
  // a password inside a link is looked for first, then a link is only its host
  for (const p of parts) for (const m of places(p, INSIDE, out)) out.add(m[1], 'pair', true)
  const inside = [...found.keys()].sort((a, b) => b.length - a.length)
  let open = parts
  if (inside.length) { const re = new RegExp(inside.map(wherever).join('|'), 'gu'); open = open.map((p) => p.replace(re, HIDDEN)) }
  open = open.map(hosts)
  // «contraseña Zx81kLm20.pdf»: with its ending the password would look like any name of a file
  const [head, body, ...names] = open, whole = `${head}\n\n${body}${names.length ? `\n\n${names.map((n) => n.replace(/\.[a-z\d]{2,5}$/i, ' $&')).join('\n')}` : ''}`
  for (const r of rules) r.run(whole, out)
  const all = [...found.values()], doors = new Set(all.filter((f) => f.kind === 'door').map((f) => f.v)), cut = all.filter((f) => !doors.has(f.v)).sort((a, b) => b.v.length - a.v.length)
  // a password alone is hidden; beside its login it closes the letter, but not in an invitation to a call
  const beside = (f) => { const i = whole.indexOf(f.v); LOGIN.lastIndex = 0; return i >= 0 && LOGIN.test(whole.slice(Math.max(0, i - 260), i + f.v.length + 120)) }
  const has = (kind) => cut.some((f) => f.kind === kind && f.strong), pair = has('pair') || (cut.some((f) => f.kind === 'password') && !MEET.test(whole) && cut.some((f) => f.kind === 'password' && f.strong && beside(f)))
  const mark = out.full ? 'too much' : pair ? 'login + password' : has('key') ? 'key' : has('signin') ? 'sign-in code' : cut.length ? 'something hidden' : doors.size ? 'door' : null
  const closed = out.full || pair || has('key') || has('signin')
  let shown = open
  if (out.full) shown = open.map(() => HIDDEN)
  else if (cut.length) { const re = new RegExp(cut.map((f) => wherever(f.v)).join('|'), 'gu'); shown = open.map((p) => p.replace(re, HIDDEN)) }
  const more = closed && !out.full && LIFE.test(shown.slice(0, 2).join('\n').split('\n').filter((l) => !l.includes(HIDDEN)).join('\n'))
  return { subject: shown[0], text: shown[1], files: shown.slice(2), closed, more, mark, found: all }
}

// ——— a locked letter: the only thing a model may be given (step 9.2) ———
const LOCKED = new WeakSet()
const mark = (l) => { LOCKED.add(Object.freeze(l)); return l }
/** Did these words pass the lock? The mark is put here alone and does not outlive a copy: whoever builds a letter anew by hand has lost it. */
export const isLocked = (l) => LOCKED.has(l)
/** One line or a text after the lock, for the words a caller brings and for a name: what it closes is hidden, the rest stays. */
export const clean = (s) => (s ? lock({ text: s }).text : s)
/** A subject that goes back to who wrote it: as it was written when the lock found nothing to hide, for another subject would begin a new talk; closed — none. */
export const asWritten = (s) => { const l = lock({ subject: s }); return l.closed ? '' : l.found.some((f) => f.kind !== 'door') ? l.subject : s }
/** Does something stand in an open letter that a person must know in time: a day, a sum, a question. Of a letter the entry called a secret (the lock left it open): it is said on its card, not one word of it. */
export const hasMore = (l) => LIFE.test(`${l.subject}\n${l.text ?? ''}`)
const named = (who) => who && { name: who.name ? clean(who.name) : null, address: who.address ?? null }
/**
 * A letter as everything after the lock may see it. Closed — `access`, no text, no subject, no names of files; `other` — a day, a sum or a question stands in it beside the secret. What was found is told to nobody.
 * @param {{ from: { name?: string | null, address?: string | null }, to?: { name?: string | null, address: string }, subject?: string | null, text?: string | null, files?: string[] } & Record<string, any>} l
 * @param {{ shut?: boolean }} [o] `shut` — it is known to be closed: its words were not even asked for
 */
export function locked({ from, to, subject, text, files, ...facts }, { shut = false } = {}) {
  const who = { ...facts, from: named(from), ...(to ? { to: named(to) } : {}) }, l = shut ? null : lock({ subject, text, files })
  return mark(!l || l.closed ? { ...who, access: true, ...(l?.more ? { other: true } : {}), subject: '', text: null, files: Object.freeze([]) } : { ...who, subject: l.subject, text: l.text, files: Object.freeze(l.files) })
}
const WORDS = ['from', 'to', 'subject', 'text', 'files', 'access']
/** The same letter with facts of ours beside it: its number, its hour. Words are never put in this way. */
export function beside(l, facts) {
  if (!isLocked(l)) throw new Error('a letter without the mark of the lock')
  const bad = Object.keys(facts).find((k) => WORDS.includes(k)); if (bad) throw new Error(`«${bad}» of a letter is not put beside the lock`)
  return mark({ ...l, ...facts })
}
/** A card as a model may see it: what stands on it passes the lock like a letter, for it was made of one. */
export const ofCard = (c, subject = null) => locked({ from: { name: c.who, address: c.address }, subject: c.line ?? subject, files: c.files, id: c.id, at: c.at, topic: c.topic, state: c.state, term: c.term, amount: c.amount })
