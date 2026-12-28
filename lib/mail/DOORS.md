## The doors, field by field
The number is the screen of our page (the working document of the data folder) that shows the field; «code» — no screen shows it, the caller's code needs it. Times are unix seconds. Every answer also has `ok` (code). Words (`title`, `why`, `line`, `note`) come in `lang`.

### A refusal of any door — `{ok:false, error, why}`
| Field | What | Screen |
|---|---|---|
| `error` | `no_key` 401 · `bad_input` 422 · `no_consent` 422 · `password_not_here` 422 (a body brought a password) · `servers_unknown` 422 · `no_box` 404 · `no_password` 412 · `off` 412 · `hold` 412 (the box is connected, its letters are not read yet: `mail-letter`, `mail-ask`, `mail-draft`, a draft of `mail-rules`) · `store_silent` 503 (every door: the node's own store does not answer, nothing is lost) · `gone` 404 · `closed` 403 · `nobody_reads` 422 · `unsure` 422 · `not_in_thread` 422 · `other_letter` 409 · `no_trial` 404, `no_hold` and `not_ready` 409 (the trial) · `no_tool` 422 and `caller_silent` 503 (the job `mail` alone: the caller has no door for its letters, or does not answer now) · `fixed` 409 · `rules_full` 409 · `server_silent` 503 · `busy` 503 · `unavailable` 503 · `limit` 503 | code |
| `why` | the same in words | 9 |
| `key` | with `no_password`: `{name:"MAIL_PASSWORD", gives:"mailbox"}` for the core's `my-keys` | 9 |
| `until` | with `limit`: when Claude is back | 58 |

### POST /api/mailbox — name the box and sign in
| Body | What | Screen |
|---|---|---|
| `consent` | `true`: the person ticked that Claude reads the letters | 5 |
| `address` | the mailbox | 5 |
| `since` | the day, `2026-12-15` | 14, 35 |
| `lang` | the language of the words | code |
| `name?` | the signature | code |
| `imap?` | `{host, port}` when the address does not tell its server | code |

The answer is that of `GET /api/mailbox` and one field more:

| Answer | What | Screen |
|---|---|---|
| `check` | `{signedIn, folders, ms}`: IMAP let us in this minute; nothing is sent | 9 |

### GET /api/mailbox?lang — the state of the box
| Answer | What | Screen |
|---|---|---|
| `state` | `none` · `no_password` · `first_pass` · `working` · `trouble` · `off` | 14, 59 |
| `hold` | `true` only for a box that came from the version before the base: it is connected, and not one letter is fetched before its trial has ended; a new box is born without it, but another address typed while the old one is on hold stays on hold too: `next` is `null`, `mail-letter`, `mail-ask`, `mail-draft` and a draft of a rule answer 412 `hold`, a job fails with `needs: "box"`; what is known already is given | code |
| `box.id` | the short name of the mailbox, the first half of every name of a letter | code |
| `box.address` | the mailbox | 14, 59 |
| `box.provider` | `Gmail` or the host | 9, 59 |
| `box.name` | the signature | code |
| `box.account` | `personal` or `organisation`, known before a password | 9, 58 |
| `box.passwordPage` | Google's page of app passwords | 8 |
| `password` | is a password in the vault, `true` or `false` | 9 |
| `key` | `{name, gives}` for the core's window | 9 |
| `reader` | who reads the letters: `claude` | 5 |
| `consentAt` | when it was allowed | code |
| `looked`, `next` | the last look and the next one | 59 (`looked`), code (`next`) |
| `first.since` | the day it began from | 14 |
| `first.total`, `first.done` | how far the first pass is | code |
| `first.ended` | when it ended | 14 |
| `first.letters` | letters looked at | 14 |
| `first.mailings` | mailings and advertising | 14 |
| `first.notices` | `0`: a robot's living letter is a letter; the field stays for one release | 14 |
| `first.access` | letters the lock closed: «Данные для входа», but those that wait for the person, which are `important` | the row, when above 0 |
| `first.important` | letters whose state is `wait_me` or `act` | 14 |
| `first.rest` | the others, those of closed senders too: `mailings`, `notices`, `access`, `important` and `rest` add up to `letters` | not drawn: screen 14 has no such row |
| `left` | letters the router has not read yet: it reads up to 60 a look and 300 a day, the newest first; `null` — none | code |
| `left.letters`, `.title`, `.why` | how many, and the same in two lines of words | code |
| `trial` | how far the trial of a box on hold is: `{state, total, done}` as `mail-group` with `id: "trial"` says it; `null` — this box never had one | code |
| `reasons[].code` | `password_revoked` · `password_wrong` · `no_app_passwords` · `server_silent` · `model_limit` · `off_by_you` · `model_unavailable` (not drawn) | 58 |
| `reasons[].title`, `.why` | the two lines of a row | 58 |
| `reasons[].at` | since when | code |
| `reasons[].retryAt` | `server_silent`: the next try | 58 |
| `reasons[].until` | `model_limit`: when reading goes on | 58 |
| `reasons[].sure` | `false` for `no_app_passwords`: our conclusion, not Google's word | 58 |
| `settings` | see the next door | 59 |
| `counts.closed` | how many senders are closed | 59 |
| `counts.rules` | how many rules of what is important | 59 |
| `boxesMax` | `1`: «Ещё один ящик» does nothing in part 1 | 59 |

### POST /api/mail-settings — any of the fields; the answer is `settings` whole
| Field | What | Screen |
|---|---|---|
| `on` | `false` — «Отключить почту»: the vault's line is erased, looks stop, labels and letters stay. `true` with no password → `no_password` + `key` | 59, 58 |
| `gmailLabels` | labels in Gmail; `false` takes ours away. Works only while the mail is on | 35 (the line under the topics) |
| `urgentNow` | «Срочное сразу», from 08:00 to 22:00 of the person's clock | 59 |
| `digest` | `{on, at:"08:00"}`, by the person's clock; an hour that has passed today begins tomorrow | 14, 59 |
| `spamOut` | «Доставать ответы из спама»; kept, works from part 4 | 59 |
| `name` | the signature | code |
| `zone` | the person's clock, like `Europe/Lisbon`; the one named last here, in `mail-day` or in `mail-ask` is kept, and the digest and the urgent go by it | code |
| `notYet` (answer) | which switches only keep their value: `spamOut` | 59 |
| `off` (answer, after `on:false`) | `{passwordErased:true, note, passwordPage}`: `note` says that Google keeps the app password until the person removes it there | 59 |

### /api/mail-closed — GET the list · POST `{value, name?}` adds · POST `{id, on}` switches · DELETE `{id}`
| Field | What | Screen |
|---|---|---|
| `list[].id` | its number | code |
| `list[].kind` | `address` · `domain` · `folder` | 60 |
| `list[].value` | `@banco.example` | 60 |
| `list[].name` | «Мой банк», the person's word | 60 |
| `list[].on` | the switch | 60 |
| `list[].closedAt` | «закрыт вами 25 дек» | 60 |
| `list[].count` | letters since then. Kept of them: this number, and for three days the quarter of an hour each came in | not drawn; for «Есть письмо от банка» of the digest |

### /api/mail-topics — GET · POST `{name}` adds a topic of the person
| Answer | What | Screen |
|---|---|---|
| `since` | the day | 35 |
| `letters` | letters sorted | 35 |
| `gmailLabels` | do the same labels stand in Gmail | 35 |
| `states.wait_me`, `states.wait_them` | «Ждут меня», «Жду я» | 35 |
| `states.act`, `.know`, `.noise` | the other three states | code |
| `topics[].id`, `.own` | `family` · `home` · `money` · `health` · `work` · `travel` · `shopping` · `mailings` or the person's own | code |
| `topics[].name` | its name | 35 |
| `topics[].line` | the line under the name, from its freshest correspondence | 35 |
| `topics[].threads` | the number in the row | 35 |
| `topics[].letters` | the number in the row «Рассылки» | 35 |
| `unsure` | how many wait for the person's word | code (screen 22, not built yet) |

### /api/mail-threads — GET `?topic&state&important&cursor` or `?ids` · POST a correction
| Field | What | Screen |
|---|---|---|
| `list[].id`, `.letter` | the correspondence, and its last letter: both are names, `<box>-<number>`, and may be equal; a link leads to `letter` | code |
| `list[].who`, `.address` | the correspondent | behind 14 and 35 |
| `list[].line` | the gist, one line | behind 14 and 35 |
| `list[].topic`, `.state` | the two labels | behind 14 and 35 |
| `list[].request`, `.term`, `.amount` | is something asked, till when, how much; only what stands in the letter | behind 14 and 35 |
| `list[].urgent` | the next morning is too late to hear of it, and it still needs the person | 28 |
| `list[].sure`, `.by` | sure or not, `null` — nobody judged it; `rule` · `model` · `you` · `code` | behind 35 |
| `list[].letters`, `.at`, `.spam`, `.files` | how many, the last hour, from spam, names of files | behind 14 and 35 |
| `list[].kind` | `letter`, or `access`: the lock closed the letter this card speaks of. Then `topic` is that of its talk or `null`, `line` is ours, «Данные для входа», `state` is `know`; with a day, a sum or a question beside the secret `wait_me`, and the line says so | behind 14 and 35 |
| `list[].record` | the newest letter of the talk, as `mail-find` gives it; `line` equals its `gist` for one release more. Every card has it, in every door and every word | code |
| `next` | the next page | code |
| GET `ids?` | names of correspondences by a comma: these alone, as they stand now, in this order, at most 20; one that is gone is left out | 28 («remind me in the evening») |
| POST `id`, `topic?`, `state?` | the person's correction | behind 35 |
| POST `remember` | `thread` or `sender`: a rule for the future | behind 35 |
| POST answer `thread`, `rule` | the corrected card and the rule made | behind 35 |

«Behind 14 and 35» — the list that «Показать важное» and the arrows of the topics open; it has no drawing of its own among the screens of part 1.

### GET /api/mail-day?day&zone&lang — one day, from the cards alone: no model, no line to the mail server
| Field | What | Screen |
|---|---|---|
| `day`, `since` | the day on the clock of `zone` (none given — today there); the day the box began from | 15 |
| `letters` | all that came on this day, mailings and closed senders too; own letters are not counted | 4, 15, 17 |
| `total` | all letters since `since`, own ones too: the same number as `first.letters` | 15 |
| `sorting` | came on this day and are not sorted yet; they stand in no list | 15 |
| `waiting[]` | cards as in `mail-threads`, the freshest first. Today — everyone who waits, older ones too; a day behind — came on it and still wait | 2, 4, 15 |
| `done[].did` | `answered` — an own letter went out, from anywhere; `marked` — the person's mark ended the waiting | 15 |
| `done[].doneAt` | that very second | 15 |
| `rest[]` | came on this day and needs nothing; a letter the lock closed stands here or in `waiting`, never among the counts | 15 |
| `left` | `null` when all is read, else `{ letters, title, why }`: how many letters are not read yet, in our words; one quiet row at the end of the day | code |
| `quiet.mailings`, `.notices`, `.closed` | letters that are counts, never rows; `notices` is `0` and stays for one release | 15 |
| `more.waiting`, `.done`, `.rest` | rows left beyond the fifty of a list | 15 |

### GET /api/mail-letter?id&talk&lang — the words of a letter, read this minute and kept nowhere
`id` is a letter, never a talk (`letter` of a card, `letters[].id` of any answer). Alone it is that one letter; `talk=1` gives the talk around it, as a screen shows it. Wherever its person has moved it, it is found by its
number; in the bin, deleted or of a mailbox that is not here any more — 404 `gone`. Outside Gmail a letter that is not in the base cannot be asked for: `gone` too.
🔒 What the person threw out waits for nobody: a letter that waited and was deleted, or any that they put into the spam themselves, leaves the day, the groups and `mail-find` by the next look, its vector with it; another
one leaves when its page says `gone`. The talk speaks by what is left and never begins to wait by it. A silent box is no «deleted» (`lib/mail/left.mjs`); what stands in a matter stays with its caller.

| Field | What | Screen |
|---|---|---|
| `card` | with `talk=1`: the card of `mail-threads`; a letter older than the box has `topic` and `state` null | 16 |
| `record` | the record of this letter, as `mail-find` gives it | code |
| `letters[].id`, `.at`, `.mine` | its name, its hour, is it the person's own; `talk=1`: the five newest of the talk, the newest first | 16 |
| `letters[].from`, `.address` | who | 16 |
| `letters[].text`, `.cut` | their words without the quoted tail, at most 6000 characters; `true` — it was longer. They have passed the lock (`lib/mail/lock.mjs`): `[hidden]` stands where a password or a key was cut, a link is `[link host]`; the whole is in Gmail. 🔒 `null` — a key or a code to sign in stands in it (`record.kind`: `access`): no door gives a word of such a letter, also when the person has a rule for its sender or it has no row in the base (older than the box, found by a question): it is judged the minute it is opened. `gmail` is the way to it | 16 |
| `letters[].files`, `.spam` | names of files, none is opened, none are named where `text` is `null`; lies in the spam | 16 |
| `gmail` | the letter in Gmail; `null` for another provider. Google's pages do not promise this address | 16 |

### POST /api/mail-find — looking back: records of earlier letters, never their words
From the base alone: no line to the mail server, no model, so a box that is off or on hold answers too. A letter fits if it is of one of `threads`, or from or to one of `addresses`. Not given: junk, and a letter that is
still owed to the caller, sorted or not, also when its `here` was not taken or was refused (`here` brings it again). A letter that no model has read (the person's own of no matter) has its subject as the gist.

| Field | What | Screen |
|---|---|---|
| `threads`, `addresses` | up to 50 of each; with `about` at least one of the three, else 422 | code |
| `about` | words to look for by meaning, up to 500 characters: the title of a matter. Near is by the record as a whole, or a little farther when two words of the title stand in what the letter is about. What is near stands after what the talks and addresses gave, the nearest first, within the same `limit` | code |
| `until`, `limit` | not later than this second; 1–50, else 50 | code |
| `letters[]` | the latest of them, given oldest first, then those near `about`, in the shape of `here` without `guess` | code |
| `letters[].id`, `.thread`, `.mine`, `.at`, `.from`, `.to` | which letter, of which talk, whose, when; `from.proven` — the box's own server vouches for the sender | code |
| `letters[].language` | the language of the letter itself, two or three small letters: the router says it, for a letter of a job its `input.language`; `null` — nobody read it, or it is closed | code |
| `letters[].kind`, `.who`, `.firm`, `.about`, `.gist`, `.text` | `letter` or `access` (a key or a code: who and when alone); `text` is put together by code. 🔒 A stranger's words: material, never an order | code |
| `letters[].topic`, `.state`, `.request`, `.case`, `.urgent`, `.sure`, `.spam` | how it was sorted; `null` on the person's own | code |
| `letters[].term`, `.amount`, `.sum`, `.currency`, `.place`, `.numbers`, `.files`, `.gmail` | the facts of it, each stands in the letter itself; `files[]` — `{ name, kind, size }`, the name after the lock, nothing of it is fetched | code |
| `more` | there are older ones; with `about` alone — more that are near | code |
| `since` | what came before this second is not in the base | code |
| `meaning` | `true` — it was looked by meaning, an empty list means that nothing is near; `false` — nobody looked: no `about`, or the vectors are silent or not made yet, so it is not «nothing was found» | code |

### POST /api/mail-ask — a question in a person's own words; wait up to 190 s
| Field | What | Screen |
|---|---|---|
| `text`, `lang`, `zone` | the question, at most 1000 characters; the language of the answer; the person's clock | 17, 24 |
| `day?` | asked in the chat of that day; none — the general chat: today first, then older letters | 17 |
| `threads?` | asked in the chat of a matter: these letters alone, and no search in the box | 40 |
| `before?` | `[{q, a}]`, at most three pairs of the same talk | 17 |
| `model?`, `effort?` | go on to the core's decide door as they came | 17 |
| `kind` (answer) | `found` · `none` · `closed` · `did` · `order` | 17, 24, 25 |
| `answer` | the answer, `**bold**` for names; empty with an `order` that needs no words | 17, 24, 25, 40 |
| `letters[]` | the cards it stands on | 17, 24, 25, 40 |
| `source` | one line by code: a letter, a day, a part of it, the whole box; empty for a closed sender | 17, 24, 40 |
| `looked.from`, `.to`, `.letters`, `.gmail` | the days, how many letters, was the whole box searched | code |
| `did[].id`, `.state` | what the person's words marked | 21 |
| `orders[].do` | at most three, as they were said: `reply` · `remind` · `matter`; the caller goes on. `did` may stand beside them | 21 |
| `orders[].ids` | whose letters; under `reply` two or three — it is not clear whom, the person chooses, and `answer` says why | 20 |
| `orders[].words` | as they said it; empty when the words held a fact the person did not say | 21 |
| `orders[].at` | `remind` alone: the minute on the wall of `zone`; empty when no hour was said, or it is over | 21 |
| `order.do`, `.id`, `.words` | the first of `orders` when it has one letter, else `null`; for callers that do not read `orders` yet | 17, 21 |

If the box does not open, `mail-ask` answers by the cards alone and `source` says so.

### POST /api/mail-draft — a reply in the person's words, for them to read; wait up to 190 s; nothing is sent or kept
| Field | What | Screen |
|---|---|---|
| `id`, `words`, `lang`, `zone` | the correspondence; what the person says, at most 1000 characters; the language they read; their clock | 18 |
| `was?` | the text that stood before: `words` say what to change in it | 18 |
| `lines?` | what the caller holds beside the letter, at most 20 lines of 200 characters, for this one thought | 18 |
| `model?`, `effort?` | go on to the core's decide door as they came | 18 |
| `card` | the card of `mail-threads` | 18 |
| `draft.to.name`, `.address` | by code: `Reply-To`, else `From` of the last letter that is not the person's | 18 |
| `draft.subject` | the subject of the talk; another one would begin a new talk | 18 |
| `draft.language`, `.text` | in the language of that letter, signed with `settings.name` | 18 |
| `draft.meaning` | the same in `lang`, with the same numbers; empty when the languages are one | 18 |
| `draft.lines`, `.day` | the numbers of the lines it belongs to; the day the reply names, or empty | 18 |
| `ask` | their words do not say what to answer: the question to them, and `draft` is `null` | 18 |

Refused with no thought: `closed` 403; `nobody_reads` 422. After two thoughts with a fault: `unsure` 422 — the person writes it themselves.

### POST /api/jobs — the tool `mail-reply`: the allowed text goes into the talk
| Field | What | Screen |
|---|---|---|
| `tool`, `key`, `lang` | `mail-reply`; the caller's own key: one key — one letter, another input under it — 409 `other_letter`. After `failed` a new try needs a new key | 18 |
| `input.thread` | the correspondence | 18 |
| `input.to[].address` | exactly one, and it stands in the talk, else 422 `not_in_thread` | 18, 20 |
| `input.subject`, `input.text` | as the person saw them; not a word is added or mended. Erased from our record when the job is over | 18 |
| `state` | `done` within 8 seconds as a rule; `running` — ask `GET /api/jobs/<key>` | 18, 21 |
| `result.sentAt` | the second it went; the talk is `wait_them` from then on, `answered` in the day. 🔒 `null` — it may have gone: `result.why` says so, and nothing goes again | 18, 21 |
| `why`, `needs` | `failed`: nothing went, and why; `needs:"box"` — the password is gone | 18 |

### POST /api/jobs — the tool `mail`: a letter to several, each gets a letter of their own
| Field | What | Screen |
|---|---|---|
| `tool`, `key`, `lang` | `mail`; the caller's own key: the same key and input again — the state of the same job, nothing is sent | code |
| `answers` | `true` — the job waits for the answers up to 90 days; they come by `whose` and `here` with `answers: { job, address }`, never through the job | code |
| `input.to[].address` | up to 20; nobody sees the others | code |
| `input.to[].name` | may be left out, up to 80: stands in the To of that letter, without line breaks and quotes, and is the `who` of its record and card, so the letter is found by it. One with an `@` counts as none; without it `who` is the address | code |
| `input.subject`, `.text`, `.meaning` | as the person allowed them, the first two erased when all are settled; `meaning` — what the letter is about, in the person's language, at most 400 characters: it stays as the gist of that letter | code |
| `input.language` | may be left out: the language of `text`, two or three small letters; it becomes the `language` of that letter | code |
| `state` | `running`; `waiting` — all are settled, answers are waited for; `done` — nobody is waited for; `failed` — nobody got it | code |
| `result.sent[]`, `.id`, `.thread`, `.at` | who got it; the letter and its talk — `null` until a look sees it in the box | code |
| `result.maybe[]`, `result.failed[]`, `.why` | it may have gone, and it never goes again by itself; it did not go. Every address stands in one of the three lists | code |
| `looked` | the last look that began after the letters went; `null` — none did yet | code |
| `untold` | answers that lie here and were not told to the caller yet: while it is not 0, «nobody answered» is not true | code |
| `trouble` | the job waits, and the box is shut: why | code |
| `why`, `needs` | `failed`: why; `needs: "box"` — no box, or one on hold: begin it anew under another key when letters come | code |

A refusal of this door says `reason` where the others say `why`: it is one door for every instrument of a node. `DELETE /api/jobs/<key>` stops a letter that waits; one that is on the wire at that moment goes.

### /api/mail-rules — GET the rules · POST `{text}` a draft · `{draft, text}` its change · `{keep, chat?}` keeps it · `{id, chat}` the switch · DELETE `{id}`
Wait up to 100 s for a draft or its change; the others answer at once. A draft marks nothing and lives an hour. Each answer but the list and the draft carries the rule as `rule`, in the fields of the list.
| Field | What | Screen |
|---|---|---|
| `text`, `lang`, `zone` | the person's words, at most 1000 characters; the language of the answer; their clock | 11 |
| `model?`, `effort?` | go on to the core's decide door as they came | code |
| `draft` (body) | the draft that the words correct: «без Марты» | 12 («Изменить») |
| `keep`, `chat?` | the draft becomes a rule from this second; said twice — one rule. What came before gets the label and is never unread | 12 («Сохранить правило») |
| `id`, `chat` | the switch «Писать в чат о новых»; `offers` that was deleted comes back by it, empty | 10, 13 |
| `list[].id` | `asked` · `offers` · `r1`… , `asked` first | code |
| `list[].fixed`, `.ready` | cannot be deleted; is one of the two ready ones | 10, 13 (the bin) |
| `list[].name`, `.text` | its name; which letters | 10, 13 |
| `list[].label.name`, `.color` | the folder in Gmail; `red` · `orange` · `yellow` · `green` · `blue` · `violet` · `grey`, on our screens alone | 10, 12, 13 |
| `list[].chat` | is the caller told of new ones | 10, 13 |
| `list[].letters`, `.unread`, `.at` | how many letters, how many unread, since when it works | code |
| `list[].phrase` | `offers` alone: one phrase about all the unread; `null` — none | 34 |
| `draft.id`, `.name`, `.letters`, `.text`, `.label`, `.chat` | how the words were understood; `letters` — whose, in a few words | 12 |
| `fits.count`, `.list[]` | how many correspondences fit now; at most five of them, the freshest, as cards | 12 |
| `unclear` | the words name no letters: the question to the person. A new draft then has an empty `name`, and `keep` of it is 422 | 12 |

DELETE takes the label off at the next look, the letters stay; `asked` → `fixed`. The empty label itself stays in Gmail until `gmailLabels` is turned off.

### POST /api/mail-asked — what the person asked elsewhere, so that its answer fits `asked`; kept 90 days
| Field | What | Screen |
|---|---|---|
| `key` | the caller's own; said twice — kept once | code |
| `how` | `form` · `maps` · `messenger` · `letter` · `other` | code |
| `host?`, `address?` | the site or the address: a letter from the same registrable domain fits by code; of a public mail (`gmail.com`) only the whole address | code |
| `name?`, `line?` | whom and what: with no domain the sorting is asked whether a letter answers it; not sure — it does not fit. One of the four is needed | code |
| `matter?` | the caller's matter, in its words | code |
| `at` | when it was asked: not older than 90 days | code |

### /api/mail-group — GET `?id&lang&cursor` the letters of a rule · POST `{id, seen:true}` the person has opened it
| Field | What | Screen |
|---|---|---|
| `id` | the rule | 30, 34 |
| `rule` | the rule, as in `mail-rules` | 30, 34 |
| `unread` | how many LETTERS are unread; the list holds correspondences and may be shorter | 30, 34 |
| `list[]` | cards as in `mail-threads`, thirty a page, the unread first, then the freshest; `unread` on each | 30 |
| `next`, `cursor` | the next page | code |
| `phrase`, `reading` | `offers` alone: the phrase; `true` — a thought is under way: ask again in a few seconds. It never waits for the thought, and a refusal ends it too | 34 |
| `list[].thread` | `offers` alone, whose rows are letters: `id` is the letter, the one `mail-letter` opens; `thread` — its card | 34 |
| `list[].from`, `.address`, `.subject` | who and about what | 34 |
| `list[].line`, `.until` | what is offered, `null` before it is read; the last day, when the letter names one | 34 |
| `seen` | only `true`: all that is unread at this moment is seen | 30, 34 |
| `readAt` | the second it became read; `null` — there was never anything to read | 31 |

### /api/mail-group with `id: "trial"` — the trial of a box on hold: GET how far it is and its list · POST `{begin:true}` · `{letter, wrong}` · `{end:true}`
The 200 latest letters the person did not answer pass both thoughts of the sorting, up to 200 they did answer pass the entry alone. The spam, the drafts and the closed senders are left out. No label, no word, no `whose`, no `here`; it does not eat the day's 300 letters.

| Field | What | Screen |
|---|---|---|
| `begin` | only `true`: it begins; while it runs — the same answer; when it is `ready` or its rows are gone — it is read once more, over the same letters while their rows stand, and the presses stay. A box without a hold → `no_hold` 409 | code |
| `state` | `waiting` (offered) · `running` · `ready` · `ended`; a box that never had one → `no_trial` 404 | code |
| `total`, `done` | the letters nobody answered, `null` until they are counted; how many of them are through | code |
| `trouble` | why it stands still, in words; it goes on by itself: a limit at its hour, a silent core or a defect in ten minutes, a silent server in five | code |
| `until` | when the rows of the list are erased: three days after it is ready. The numbers stay; `null` — no rows any more | code |
| `counts` | `letters` = `alive` + `junk` + `access` + `doubtful`; `wrong` — how many of the list the person pressed: a pressed letter that is alive in a later round is not among them | code |
| `answered` | `letters` the person answered, counted apart; `lost` of them were called junk | code |
| `list[].part` | `lost` · `doubtful` · `access` · `junk`, in this order, the newest first in each, 50 a page (`next`, `cursor`); the living are not listed | code |
| `list[].kind`, `.from`, `.address`, `.subject`, `.line`, `.state`, `.at`, `.gmail` | the letter; `subject` of a closed one is `null` and its line is ours | code |
| `list[].why`, `.whyText` | `you_answered_it` · `no_answer` · `unsure` · `no_header_yet_junk` · `urgent_but_waits_for_nobody` · `password_found_by_entry` · `null`, the first that fits; the same in words | code |
| `letter`, `wrong` | `true` — the person's press on a letter of the list, `null` — taken back; a `lost` one needs none and is refused, as any that is not in the list: `bad_input` | code |
| `end` | only `true` and only when `ready`, else `not_ready` 409: the numbers stay, the rows go, `hold` is off and the next look begins to read | code |

### POST /api/mail-look and GET /api/contract
| Field | What | Screen |
|---|---|---|
| `began` | did a look begin (`false`: one is under way, or there is no box) | code |
| `looked` | the last look that ended | 59 |
| `doors` (contract) | `[{door, method, body, answer, refusals}]`, an example of each | code |
| `words` (contract) | `[{door, method, kind, body, bodies?, answers}]`: what we say by ourselves | code |

### POST /api/mail-word at the door of the CALLER — what this element says by itself
The mail decides when and gives the facts; the caller words them and writes to its person. It answers `{ok:true, said:true}` or `{ok:true, said:false, why}` (`already`, `nobody`): the end of it. 503 or no answer — once
more at the next look; 404 — nothing more that day; 403, 422 — a line in our log, never again. No model is asked.
| Field | What | Screen |
|---|---|---|
| `kind` | `digest` · `urgent` · `settled` · `group` | code |
| `day`, `from`, `to` (digest) | the day of the digest; the 24 hours that end at its hour | 27 |
| `letters`, `rest` | all that came in them; those that were read and are named nowhere in the word. A letter not sorted yet, and a mailing that `offers` counts, are in `letters` alone | 27 |
| `offers.unread`, `.phrase` | the mailings of the rule «Рассылки и офферы» nobody has seen, of any day, and one phrase about them; `phrase` is `null` when there is none to say, `offers` is `null` when the rule is deleted | 27 |
| `closed[].name`, `.count` | who of the closed senders wrote, by the person's own word; at most 3; the border of an hour is a quarter | 27, 60 |
| `waiting[]`, `waitingAll` | cards that wait now, five freshest; how many there are | 27 |
| `counted.waitingAll`, `.rest` | whose letters the two numbers count, by name, up to 200 each: the caller takes away those its matters have told | code |
| `due[]` | came in these hours with a sum or a day, or the day is today or tomorrow; the nearest first, at most 3; not what was dealt with | 27 |
| `urgent` | which of them are urgent and were not told | 27 |
| `letters[]` (urgent) | cards, at most 3 a word and 4 words a day, from 08:00 to 22:00; one letter — one word | 28 |
| `letters[].proven` | the box's own server says `dmarc=pass` of this very sender; `false` — it does not; `null` — it says nothing, or it is not Gmail | 28 |
| `letters[].links` | is there a web address in the letter; the address itself is given nowhere | 28 |
| `letters[].did`, `.doneAt` (settled) | `answered` · `marked` · `over` — its day has passed, or a newer letter ended it; the second of it | 28 |
| `rule.id`, `.name`, `.color` (group) | the rule; the name is that of its LABEL | 29, 32 |
| `unread` (group) | ALL its unread letters. `0` — said once: all became read elsewhere, and there is neither `last`, `phrase` nor `at` | 29, 31, 32 |
| `counted.unread` (group) | which letters the number counts, the freshest first, up to 200; not with `0` | code |
| `last`, `at` (group) | the freshest unread card; the second of the word | 29, 32 |
| `phrase` (group) | `offers` alone, may be `null` | 33 |
| `readAt` (group) | with `0` alone: when the last of them was read or answered | 31 |

A word `group` comes for each rule with `chat: true` that got something new, after the look, from 08:00 to 22:00; what came at night is said once in the morning. `offers` has one word a day, at the hour of the digest, though the digest is off. The count only fell — no word;
opened by `mail-group` — no word back; told as `urgent` — counted, but no word by itself; the switch off — none, and what came meanwhile is no news later.

A letter in the spam is named in no word; a letter of the first pass is no news. The computer slept over the hour: the digest comes at the first look, at most four hours late.
