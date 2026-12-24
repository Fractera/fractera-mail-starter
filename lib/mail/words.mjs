// What this element says to a person (core step 1011-7): the engine shows a job's `why` as it is, so it is in the person's language. `lang` comes with the job.
const WORDS = {
  en: {
    noBox: 'there is no mailbox to write from yet',
    refused: 'the mailbox does not accept its password',
    unreachable: (host) => `the mail server ${host} does not answer`,
    sells: (why) => `such a letter is advertising, and without the recipient's consent the law forbids it (Spain: LSSI, article 21)${why ? `: ${why}` : ''}`,
    nobody: (list) => `the letter was not taken: ${list}`,
    unsure: (list) => `the line broke at the very moment of sending: the letter to ${list} may have gone out, and may have not. I did not send it a second time`,
    cap: (n) => `${n} letters have already left this mailbox today — no more, or it will be taken for spam`,
    bounced: (address) => `An automatic notice of the mail server, not of a person: the letter to ${address} was not delivered, there is no such mailbox or it does not take letters.`,
    attached: (list) => `[Attached to the letter: ${list}]`,
  },
  ru: {
    noBox: 'ещё нет почтового ящика, из которого писать',
    refused: 'почтовый ящик не принимает свой пароль',
    unreachable: (host) => `почтовый сервер ${host} не отвечает`,
    sells: (why) => `такое письмо — реклама, а без согласия получателя закон её запрещает (Испания: LSSI, статья 21)${why ? `: ${why}` : ''}`,
    nobody: (list) => `письмо не принято: ${list}`,
    unsure: (list) => `связь оборвалась в сам момент отправки: письмо для ${list} могло уйти, а могло и нет. Второй раз я его не отправил`,
    cap: (n) => `сегодня из ящика уже ушло писем: ${n}. Больше нельзя, иначе его примут за спам`,
    bounced: (address) => `Автоматическое уведомление почтового сервера, не человека: письмо для ${address} не доставлено, такого ящика нет или он не принимает писем.`,
    attached: (list) => `[К письму приложено: ${list}]`,
  },
}
export const wordsOf = (lang) => WORDS[lang] ?? WORDS.en
