// WHAT THIS ELEMENT SAYS TO A PERSON (step 2.2). The caller's screen shows these words as they are, in the language it asked for; another language gets English.
const hour = (at) => { const d = new Date(at * 1000), p = (n) => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}` }

const WORDS = {
  en: {
    topics: { family: 'Family and school', home: 'Home', money: 'Money', health: 'Health', work: 'Work', travel: 'Travel', shopping: 'Shopping', mailings: 'Mailings' },
    states: { wait_me: 'They wait for me', wait_them: 'I wait', act: 'To do', know: 'For knowledge', noise: 'Noise' },
    parent: 'Node mail', code: 'Details to sign in', codeMore: 'Details to sign in. There is also a day or a question in the letter', mailing: 'Filtered out, no need to open', closedCount: (n) => `letters: ${n}`,
    left: (n, full, { look, day }) => [`Letters still to be read: ${n}`, full ? `Today I have read ${day}, the rest tomorrow. The newest go first` : `I read up to ${look} at a time and ${day} a day, the newest first`],
    off: 'The mail is turned off and its password is erased from your node. Google keeps the app password until you remove it there.',
    offOther: 'The mail is turned off and its password is erased from your node. Your mail provider keeps the password until you remove it there.',
    refuse: {
      bad_input: (x) => `this cannot be taken: ${x}`, no_consent: 'nothing begins until you allow the letters to be read', password_not_here: 'a password is never sent here: it is typed in the secure window alone',
      servers_unknown: (x) => `the domain of ${x} does not say where its mail lives: name its IMAP server`, no_box: 'no mailbox is connected yet', no_password: (x) => (x ? `${x[0]}. ${x[1]}` : 'the mailbox waits for its password: type it in the secure window'),
      off: 'you turned the mail off: turn it on, and I will go on', hold: 'the mailbox is connected, but I do not read the letters yet: their sorting is still being prepared', server_silent: (x) => `${x?.[0] ?? 'The mail server does not answer'}. Try again in a few minutes`, unavailable: 'Claude is not available now', busy: 'Claude is busy now, ask again in a minute',
      store_silent: 'the store of your node does not answer: nothing is lost, try again in a minute', limit: (at) => `the limit of Claude is used up until ${hour(at)}`, closed: 'There is a letter, you have forbidden to read it', gone: 'this letter is not in the mailbox any more',
      nobody_reads: (x) => (x === 'nobody_wrote' ? 'nobody has written to you in this correspondence yet' : 'nobody reads this address: an answer would not reach a person'), fixed: 'this rule is always here: only its word in the chat is switched', rules_full: 'there are 20 rules already: remove one, and I will take the new one',
      no_hold: 'this mailbox is being read already: there is nothing to try', no_trial: 'this mailbox never had a trial', not_ready: 'the trial is not over yet: wait until all its letters are read',
      not_in_thread: 'this address is not in the correspondence, or there is more than one', unsure: 'I could not write this reply without a mistake. Write it yourself, and I will send it as it is',
    },
    reasons: {
      password_revoked: (b) => [b.google ? 'Google has revoked the password' : 'The mailbox no longer takes its password', 'It happens after the password is changed. Create a new one'],
      password_wrong: (b) => (b.google ? ['The ordinary password does not fit', 'An app password is needed, I will show where to get it'] : ['The password does not fit', 'Check it at your mail provider and type it again']),
      no_app_passwords: () => ['It looks like this mailbox has no app passwords', 'It happens with work and school accounts. Ask its administrator or connect a personal Gmail'],
      server_silent: (b) => [`${b.google ? 'Google' : b.provider} does not answer`, 'I will try again in 5 minutes'],
      model_limit: (_, r) => ['The limit of Claude is used up', `I keep collecting letters and will read them after ${hour(r.until)}`],
      model_unavailable: (_, r) => (r.why === 'pack' ? ['Your node does not know how to sort letters yet', 'I keep collecting them and will read them when the node is updated'] : r.why === 'busy' ? ['Claude did not answer', 'I keep collecting letters and will ask again at the next look'] : ['Claude is not available now', 'I keep collecting letters and will read them when it answers']),
      off_by_you: () => ['You turned the mail off', 'Turn it on, and I will go on'],
    },
  },
  ru: {
    topics: { family: 'Семья и школа', home: 'Дом', money: 'Деньги', health: 'Здоровье', work: 'Работа', travel: 'Поездки', shopping: 'Покупки', mailings: 'Рассылки' },
    states: { wait_me: 'Ждут меня', wait_them: 'Жду я', act: 'Сделать', know: 'К сведению', noise: 'Шум' },
    parent: 'Почта узла', code: 'Данные для входа', codeMore: 'Данные для входа. В письме есть ещё срок или вопрос', mailing: 'Отсеяны, открывать не нужно', closedCount: (n) => `писем: ${n}`,
    left: (n, full, { look, day }) => [`Ещё не прочитано писем: ${n}`, full ? `Сегодня прочитано ${day}, остальные завтра. Сначала самые новые` : `Читаю до ${look} за раз и до ${day} в день, сначала самые новые`],
    off: 'Почта отключена, её пароль стёрт с вашего узла. В Google пароль приложения остаётся, пока вы не удалите его там.',
    offOther: 'Почта отключена, её пароль стёрт с вашего узла. У почтовой службы пароль остаётся, пока вы не удалите его там.',
    refuse: {
      bad_input: (x) => `это не подходит: ${x}`, no_consent: 'ничего не начнётся, пока вы не разрешите читать письма', password_not_here: 'пароль сюда не присылают: он вводится только в защищённом окне',
      servers_unknown: (x) => `домен адреса ${x} не говорит, где живёт его почта: назовите сервер IMAP`, no_box: 'почтовый ящик ещё не подключён', no_password: (x) => (x ? `${x[0]}. ${x[1]}` : 'ящик ждёт пароль: введите его в защищённом окне'),
      off: 'почту отключили вы: включите, и я продолжу', hold: 'ящик подключён, но писем я пока не читаю: их разбор ещё готовится', server_silent: (x) => `${x?.[0] ?? 'Почтовый сервер не отвечает'}. Попробуйте ещё раз через несколько минут`, unavailable: 'Claude сейчас недоступен', busy: 'Claude сейчас занят, спросите ещё раз через минуту',
      store_silent: 'хранилище вашего узла не отвечает: ничего не потеряно, попробуйте ещё раз через минуту', limit: (at) => `лимит Claude исчерпан до ${hour(at)}`, closed: 'Есть письмо, читать его вы запретили', gone: 'этого письма больше нет в ящике',
      nobody_reads: (x) => (x === 'nobody_wrote' ? 'в этой переписке вам ещё никто не писал' : 'этот адрес никто не читает: ответ не дойдёт до человека'), fixed: 'это правило есть всегда: у него меняется только сообщение в чат', rules_full: 'правил уже 20: уберите одно, и я возьму новое',
      no_hold: 'этот ящик уже читается: пробовать нечего', no_trial: 'пробы на этом ящике не было', not_ready: 'проба ещё не закончена: дождитесь, пока прочитаны все её письма',
      not_in_thread: 'этого адреса нет в переписке, или их несколько', unsure: 'Не получилось написать этот ответ без ошибки. Напишите его сами, отправлю как есть',
    },
    reasons: {
      password_revoked: (b) => [b.google ? 'Google отозвал пароль' : 'Ящик больше не принимает пароль', 'Так бывает после смены пароля. Создайте новый'],
      password_wrong: (b) => (b.google ? ['Обычный пароль не подходит', 'Нужен пароль приложения, покажу, где взять'] : ['Пароль не подошёл', 'Проверьте его у почтовой службы и введите ещё раз']),
      no_app_passwords: () => ['Похоже, у этой почты нет паролей приложений', 'Так бывает у рабочих и школьных аккаунтов. Спросите администратора или подключите личный Gmail'],
      server_silent: (b) => [`${b.google ? 'Google' : b.provider} не отвечает`, 'Попробую ещё раз через 5 минут'],
      model_limit: (_, r) => ['Лимит Claude исчерпан', `Письма собираю, прочту после ${hour(r.until)}`],
      model_unavailable: (_, r) => (r.why === 'pack' ? ['Ваш узел пока не умеет разбирать письма', 'Письма собираю, прочту, когда узел обновится'] : r.why === 'busy' ? ['Claude не ответил', 'Письма собираю, спрошу ещё раз при следующем взгляде'] : ['Claude сейчас недоступен', 'Письма собираю, прочту, когда он ответит']),
      off_by_you: () => ['Почту отключили вы', 'Включите, и я продолжу'],
    },
  },
}
/** What the answer to a question says by code, never by the model (step 3.3). */
const many = (lang, n, forms) => forms[new Intl.PluralRules(lang).select(n)] ?? forms.other
const RU = { one: 'письмо', few: 'письма', many: 'писем', other: 'писем' }, EN = { one: 'letter', other: 'letters' }
const date = (lang, day) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.parse(`${day}T00:00:00Z`))
const ASK = {
  en: {
    day: (day, today) => (day === today ? 'today' : `on ${date('en', day)}`), one: (who, when, hour) => `From the letter of ${who}, ${when} at ${hour}`,
    all: (n, when) => `Looked through all ${n} ${many('en', n, EN)} ${when}`, some: (n, of, when) => `Looked through ${n} of ${of} letters ${when}`, span: (a, b) => `Looked through the letters from ${date('en', a)} to ${date('en', b)}`,
    matter: (n) => `Looked through ${n} ${many('en', n, EN)} of this matter`, box: 'Searched the whole mailbox', cardsOnly: 'The mailbox did not open, looked through the short notes only',
    none: 'I found no such letter.', closed: (name) => `There are letters from «${name}», you have forbidden to read them.`, closedOne: 'There is a letter, you have forbidden to read it.', noName: 'A letter', whom: (n) => `It is not clear whom to answer: there are ${n} letters. Choose one.`, did: (n) => `Done: ${n} ${many('en', n, EN)} no longer wait for you.`, didNone: 'These letters do not wait for you anyway.', unclear: 'I did not understand which letters to put away. Name them, please.',
  },
  ru: {
    day: (day, today) => (day === today ? 'сегодня' : date('ru', day)), one: (who, when, hour) => `Из письма: ${who}, ${when} в ${hour}`,
    all: (n, when) => `Смотрел все ${n} ${many('ru', n, RU)} за ${when}`, some: (n, of, when) => `Смотрел ${n} ${many('ru', n, RU)} из ${of} за ${when}`, span: (a, b) => `Смотрел письма с ${date('ru', a)} по ${date('ru', b)}`,
    matter: (n) => `Смотрел ${n} ${many('ru', n, RU)} этого дела`, box: 'Искал во всём ящике', cardsOnly: 'Ящик не открылся, смотрел только краткие записи',
    none: 'Такого письма не нашёл.', closed: (name) => `Письма от «${name}» есть, читать их вы запретили.`, closedOne: 'Есть письмо, читать его вы запретили.', noName: 'Письмо', whom: (n) => `Неясно, кому ответить: подходят ${n} ${many('ru', n, RU)}. Выберите.`, did: (n) => `Готово: ${n} ${many('ru', n, RU)} больше не ${n % 10 === 1 && n % 100 !== 11 ? 'ждёт' : 'ждут'} вас.`, didNone: 'Эти письма вас и так не ждут.', unclear: 'Не понял, какие письма закрыть. Назовите их, пожалуйста.',
  },
}
/** The two rules that are there from the start, and what is asked when the words of a new one name no letters (step 6.1). */
const GROUP = {
  en: { asked: { name: 'Answers to my requests', text: 'Letters I wait for: answers to requests of my projects, to forms on web sites, to messages from Google Maps, messengers and other services.', label: { name: 'Work', color: 'red' } }, offers: { name: 'Mailings and offers', text: 'Advertising, discounts and news of shops. I gather them together and tell of them in one phrase.', label: { name: 'Offers', color: 'grey' } }, which: 'Which letters go into this folder?' },
  ru: { asked: { name: 'Ответы на мои запросы', text: 'Письма, которых я жду: ответы на запросы из проектов, на заявки с сайтов, на сообщения из Google Карт, мессенджеров и других сервисов.', label: { name: 'Рабочие', color: 'red' } }, offers: { name: 'Рассылки и офферы', text: 'Реклама, скидки и новости магазинов. Собираю вместе и говорю одной фразой.', label: { name: 'Офферы', color: 'grey' } }, which: 'Какие письма класть в эту папку?' },
}
export const groupWords = (lang) => GROUP[lang] ?? GROUP.en
/** What a sending says to the person (step 5.4). */
const SEND = {
  en: {
    maybe: (to) => `The letter to ${to} may have gone, and may have not: the line broke at the last moment. Look into «Sent» in your mail; I will not send it again by myself.`, nowhere: (p) => `I do not know which server ${p} sends letters by. Reading works, sending does not.`,
    silent: (p) => `${p} does not take letters now. Nothing was sent, try again later.`, full: 'Gmail has closed sending for today: the limit of letters is reached. It opens again in 1 to 24 hours. Nothing was sent.', refused: (to, x) => `The letter to ${to} was not taken, nothing was sent. The server said: ${x}`,
    mail: { maybe: 'The line broke at the last moment: the letter may have gone, and may have not', address: 'The mail did not take this address', none: 'Not one address took the letter', stopped: 'Stopped before it was sent', no_box: 'The mail is not connected yet. The letter will go by itself as soon as you connect it',
      closed: 'You have forbidden to read the letters of this address: I would not see the answer', older: 'Letters of matters cannot be sent yet: the element that asks does not know how to take the answers', later: 'The element that asks does not answer now. Nothing was sent, try again in a minute' },
  },
  ru: {
    maybe: (to) => `Письмо на ${to} могло уйти, а могло и нет: связь оборвалась в последний момент. Посмотрите «Отправленные» в своей почте, сам я второй раз не отправлю.`, nowhere: (p) => `Не знаю, через какой сервер ${p} отправляет письма. Читать могу, отправить нет.`,
    silent: (p) => `${p} сейчас не принимает письма. Ничего не ушло, попробуйте позже.`, full: 'Gmail закрыл отправку: дневной предел писем исчерпан. Откроется через 1–24 часа. Ничего не ушло.', refused: (to, x) => `Письмо на ${to} не принято, ничего не ушло. Ответ сервера: ${x}`,
    mail: { maybe: 'Связь оборвалась в последний миг: письмо могло уйти, а могло и нет', address: 'Почта не приняла этот адрес', none: 'Ни один адрес не принял письмо', stopped: 'Остановлено до отправки', no_box: 'Почта ещё не подключена. Письмо уйдёт само, как только вы её подключите',
      closed: 'Письма этого адреса вы запретили читать: ответа я не увижу', older: 'Письма по делам пока не отправляются: тот, кто просит, ещё не умеет принимать ответы', later: 'Тот, кто просит письмо, сейчас не отвечает. Ничего не ушло, попробуйте через минуту' },
  },
}
/** How the record of the person's own letter begins (step 10.5). */
const RECORD = { en: { you: (who) => `You to ${who}` }, ru: { you: (who) => `Вы для ${who}` } }
/** The trial (step 9.6): why a letter stands in its list, and why it stands still. */
const TRIAL = {
  en: {
    why: { you_answered_it: 'You answered it', unsure: 'The model at the entry was not sure', no_header_yet_junk: 'The letter has no mark of a mailing, but the model took it for one', urgent_but_waits_for_nobody: 'The model at the entry called it urgent, but it asks nothing of you', no_answer: 'The model gave no answer about it, twice', password_found_by_entry: 'The model at the entry noticed the password, the code did not' },
    trouble: { model_limit: (t) => `The limit of Claude is used up. I will go on after ${hour(t.until)}`, model_unavailable: (t) => (t.why === 'pack' ? 'Your node does not know how to sort letters yet. I will go on when it is updated' : 'Claude does not answer. I will go on in 10 minutes'), server_silent: () => 'The mail server does not answer. I will go on in 5 minutes', broke: () => 'The trial was interrupted. I will go on in 10 minutes' },
  },
  ru: {
    why: { you_answered_it: 'Вы на него отвечали', unsure: 'Модель на входе сомневалась', no_header_yet_junk: 'Пометки рассылки в письме нет, а модель сочла его рассылкой', urgent_but_waits_for_nobody: 'Модель на входе сочла его срочным, а от вас в нём ничего не ждут', no_answer: 'Модель дважды не ответила об этом письме', password_found_by_entry: 'Пароль заметила модель на входе, код его не узнал' },
    trouble: { model_limit: (t) => `Лимит Claude исчерпан. Продолжу сам после ${hour(t.until)}`, model_unavailable: (t) => (t.why === 'pack' ? 'Ваш узел пока не умеет разбирать письма. Продолжу сам, когда он обновится' : 'Claude не отвечает. Продолжу сам через 10 минут'), server_silent: () => 'Почтовый сервер не отвечает. Продолжу сам через 5 минут', broke: () => 'Проба прервалась. Продолжу сам через 10 минут' },
  },
}
export const trialWords = (lang) => TRIAL[lang] ?? TRIAL.en
export const recordWords = (lang) => RECORD[lang] ?? RECORD.en
export const sendWords = (lang) => SEND[lang] ?? SEND.en
export const askWords = (lang) => ASK[lang] ?? ASK.en
export const langOf = (lang) => (/^[a-z]{2}$/.test(lang ?? '') ? lang : 'en')
export const wordsOf = (lang) => WORDS[lang] ?? WORDS.en
