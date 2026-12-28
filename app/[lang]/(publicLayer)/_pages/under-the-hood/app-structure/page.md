---
title: App Structure: Next.js Routes, API Doors and Files
h1: App structure: routes, doors and files
description: How the self-hosted mail is built: the path of one letter, every page and API door, the folders, each module of lib/mail and the tables it keeps.
status: open
updated: 2026-12-28
next: under-the-hood/the-skill, stay-in-control/who-sees-email, connect-gmail
---

Fractera Mail is one Next.js app in one folder: a server with its own port, its own data and its own agent. This page is put together by a script from [the repository](https://github.com/Fractera/fractera-mail-starter), so it says what the code says.

> "Show me how a letter travels through the code"

## In numbers

| What | How many |
|---|---|
| Pages of this guide | 49 |
| Doors of the mail | 17 |
| Doors every element of a node has | 26 |
| Modules in `lib/mail` | 49 |
| Tables of its own | 11 |
| Checks before every build | 64 |
| Next.js and React | 16.2.0 and 19.2.3 |
| Licence | MIT |

## The path of one letter

All these files lie in `lib/mail`. A step that fails stops there: the letter waits for the next look.

1. `clock.mjs` comes round every ten minutes, and `look.mjs` takes one look at one mailbox.
2. `read.mjs` fetches what is new, a hundred letters at a time, from a folder opened read-only.
3. `closed.mjs` drops the senders you closed before their subject or text is fetched.
4. `lock.mjs` takes out letters with passwords and codes before a model, a table or a door sees their words.
5. `heads.mjs` asks the model two things through `think.mjs`, the only door to a model: is this a living letter, and what does it want from you.
6. `answers.mjs` checks what the model said against the letter before anything uses it.
7. `store.mjs` keeps one row for the letter, and `threads.mjs` makes one card of the conversation.
8. `labels.mjs` puts the same labels in Gmail, `tell.mjs` tells the element that keeps your matters, and `word.mjs` decides whether you need to hear about it now.

## The doors of the mail

A door is a folder of `app/api` with a `route.ts`. Whoever calls is known by its key, so each element of a node sees its own mailbox and no other. The fields of every door are on [the page of the skill](/under-the-hood/the-skill).

| Door | What it does |
|---|---|
| GET [/api/contract](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/contract/route.ts) | Give an example of every body and answer. |
| GET, DELETE [/api/jobs/:key](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/jobs/%5Bkey%5D/route.ts) | Say how one job goes, or stop it. |
| GET, POST [/api/jobs](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/jobs/route.ts) | Take a job for an instrument that this element gives. |
| POST [/api/mail-ask](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-ask/route.ts) | Answer a person's question about their own letters, in their words. |
| POST [/api/mail-asked](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-asked/route.ts) | What the person asked elsewhere, so that its answer is known. |
| GET, POST, DELETE [/api/mail-closed](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-closed/route.ts) | Keep the senders whose letters are never read. |
| GET [/api/mail-day](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-day/route.ts) | Give one day of the mail: waiting, done, rest and counts. |
| POST [/api/mail-draft](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-draft/route.ts) | Draft a reply in the person's words, sending nothing. |
| POST [/api/mail-find](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-find/route.ts) | Find the earlier letters of a talk or of an address. |
| GET, POST [/api/mail-group](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-group/route.ts) | The letters of one rule, unread first, and their opening. |
| GET [/api/mail-letter](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-letter/route.ts) | Open one correspondence: its newest letters read from the mailbox now. |
| POST [/api/mail-look](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-look/route.ts) | Look into the caller's mailbox now, not in ten minutes. |
| GET, POST, DELETE [/api/mail-rules](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-rules/route.ts) | The rules of the mail: which letters go under which label. |
| POST [/api/mail-settings](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-settings/route.ts) | Switch the mail on or off and keep its settings. |
| GET, POST [/api/mail-threads](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-threads/route.ts) | List correspondences and take the person's correction of one. |
| GET, POST [/api/mail-topics](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mail-topics/route.ts) | Give the mail by topics and states with counts. |
| GET, POST [/api/mailbox](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/mailbox/route.ts) | Name the caller's mailbox, sign in, tell its state. |

## The doors every element has

These come with the template every element of a node is made from: sign-in, settings, pictures, the menu, the talk between agents.

| Door | What it does |
|---|---|
| POST [/api/a2a](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/a2a/route.ts) | Answer agent-to-agent JSON-RPC calls from neighbours holding the node key. |
| POST [/api/a2a/tasks/:id](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/a2a/tasks/%5Bid%5D/route.ts) | The element's own agent puts its answer into an A2A task. |
| GET [/api/auth/callback](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/auth/callback/route.ts) | Take a sign-in code from the node centre and set a ticket. |
| POST [/api/auth/guest-leave](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/auth/guest-leave/route.ts) | A guest deletes their own guest account and leaves. |
| GET [/api/config-image/:slot](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/config-image/%5Bslot%5D/route.ts) | Serve a settings image slot at one stable address. |
| GET [/api/core-origin](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/core-origin/route.ts) | Tell the browser the origin of its node core. |
| GET [/api/health](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/health/route.ts) | Report liveness and which build of this application answers. |
| POST [/api/i18n/translate](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/i18n/translate/route.ts) | Translate one record's fields without exposing the model key. |
| GET [/api/me](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/me/route.ts) | Tell the browser who is signed in and with which roles. |
| GET [/api/media-proxy/:path*](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/media-proxy/%5B...path%5D/route.ts) | Proxy media files the browser cannot reach directly. |
| GET [/api/media/:id/file](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/media/%5Bid%5D/file/route.ts) | Stream one stored media file to the visitor. |
| GET [/api/media/icons/:setId/file/:name](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/media/icons/%5BsetId%5D/file/%5Bname%5D/route.ts) | Stream one generated application icon from its set. |
| POST [/api/media/upload](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/media/upload/route.ts) | Upload a file into the platform media store. |
| GET [/api/menu/:lang](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/menu/%5Blang%5D/route.ts) | Give every service of the node the project menu in one language. |
| GET [/api/own-service-props](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/own-service-props/route.ts) | Return this element passport, the main door for the node and strangers. |
| GET [/api/prototypes/:id/shot](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/prototypes/%5Bid%5D/shot/route.ts) | The architect gets a design prototype screenshot for its preview. |
| POST [/api/revalidate](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/revalidate/route.ts) | Redraw the pages of this element at once after a change. |
| GET, PATCH [/api/settings/brief](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/settings/brief/route.ts) | The core reads and patches this element design brief. |
| POST [/api/settings/changed](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/settings/changed/route.ts) | Take the CONFIG signal that settings changed and refresh pages. |
| GET, PATCH [/api/settings/design](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/settings/design/route.ts) | The core reads and patches this element own design. |
| POST [/api/settings/platform](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/settings/platform/route.ts) | The architect closes the screen-width badge of this element. |
| GET [/api/shell/:lang](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/shell/%5Blang%5D/route.ts) | Give every node service the project header and footer data. |
| GET [/api/task-report](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/task-report/route.ts) | The build's task report for the preview window on this machine. |
| PATCH [/api/users/:id](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/users/%5Bid%5D/route.ts) | Change the roles of one user account through the auth service. |
| GET [/api/users](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/users/route.ts) | List user accounts from the auth service for the administration page. |
| GET [/api/working-document/:file](https://github.com/Fractera/fractera-mail-starter/blob/main/app/api/working-document/%5Bfile%5D/route.ts) | Give one picture of the working document from the data folder. |

## The pages

The screens you see in Telegram belong to the element that calls the mail. The mail itself shows only these.

| Address | Who opens it | What is there |
|---|---|---|
| `/` | Anyone | This guide: the front page and 48 pages under it, open to search only at mail.fractera.ai. |
| `/index.md`, `/llms.txt`, `/llms-full.txt` | Anyone, an agent first of all | The same guide as plain text. Every page has a twin that ends with `/index.md`. |
| `/privacy`, `/terms`, `/cookies`, `/accessibility` | Anyone | The legal pages of the server the mail runs on. |
| `/working-document` | Anyone | The working paper of whoever builds the mail, on a node that keeps one. |
| `/guest` | A visitor with no account | A branch for visitors who are known without signing in. |
| `/account` | Whoever is signed in | A branch for a person’s own pages. |
| `/staff`, `/finance`, `/admin` | People with that role | One branch for each group of roles. A page added there is closed to everybody else and to search. |
| `/messenger-h2a` | The architect of the node | The list of conversations with the agent. |
| `/prototypes` | The architect of the node | Drafts of a design, before one of them is chosen. |

## The folders

| Folder | What lies there |
|---|---|
| `app` | Routes. Pages lie under `app/[lang]`, doors under `app/api`. |
| `lib` | The code behind the routes. `lib/mail` is the mail itself, `lib/callers` knows whose mailbox it is, `lib/jobs` sends letters, `lib/cron` is the clock. |
| `components` | Parts of the interface: shadcn/ui and the frame of the site. |
| `scripts` | Checks, tests and the commands of `npm run`. |
| `OWN-SERVICE-PROPS` | What the mail says about itself to other agents: its passport, its A2A card, its clock. |
| `APP-CONFIG` | What the app is: name, description, brand, icons. |
| `DESIGN-CONFIG` | How it looks: colours, fonts, spacing. |
| `PLATFORM-CONFIG` | Which parts of the site are switched on. |
| `config` | The code that reads and checks the three folders above. |
| `.claude` | How the mail’s own Claude Code agent works: its modes, skills, hooks and what it knows of the node. |
| `development-docs` | The plan, the current step, the glossary and the proofs of whoever builds it. |
| `public` | Pictures, icons and fonts. |
| `services` | Upload of a file into the storage of the node. |
| `providers` | React providers: the theme and the drawer. |
| `styles` | Global CSS and the design tokens. |
| `assets` | The source of the brand mark. |
| `.github` | The same checks on Ubuntu, macOS and Windows after every push. |

## The files beside them

| File | What it is for |
|---|---|
| [CLAUDE.md](https://github.com/Fractera/fractera-mail-starter/blob/main/CLAUDE.md) | What the agent reads at the start of every session. Its section 11 is shown on [the page of the skill](/under-the-hood/the-skill). |
| [NODE-CONTRACT.json](https://github.com/Fractera/fractera-mail-starter/blob/main/NODE-CONTRACT.json) | What a node needs to install, run and watch the mail: the port, the health check, the build, the keys. |
| [proxy.ts](https://github.com/Fractera/fractera-mail-starter/blob/main/proxy.ts) | The gate in front of every route. |
| [instrumentation.ts](https://github.com/Fractera/fractera-mail-starter/blob/main/instrumentation.ts) | What happens when the server starts: the settings are read, the clock begins. |
| [next.config.ts](https://github.com/Fractera/fractera-mail-starter/blob/main/next.config.ts) | The settings of Next.js and the redirects. |
| [package.json](https://github.com/Fractera/fractera-mail-starter/blob/main/package.json) | Dependencies and every `npm run` command. |
| [.env.example](https://github.com/Fractera/fractera-mail-starter/blob/main/.env.example) | The names of the settings a server gives it, without their values. |

## Inside lib/mail

Every module begins with a comment that says what it does. These are the first words of each.

### Reading the mailbox

| File | What it does |
|---|---|
| [clock.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/clock.mjs) | Every ten minutes. The one-minute clock of the element (lib/cron/runner.ts) calls this; there is no timer of its own. Nobody has a box that is on — nothing is opened, no library is loaded. |
| [look.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/look.mjs) | One look at a box: what is new, its order, the labels, and what there is to say of it. One look of a caller at a time in the whole server — the doors and the clock are bundled apart, so the list of the busy stands on globalThis. |
| [box.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/box.mjs) | The mailbox of one caller: its address, the day it is read from, its switches, and why it cannot be read now. The password is no field of anything here. |
| [hosts.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/hosts.mjs) | Where a mailbox lives: the server that lets us read an address. |
| [read.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/read.mjs) | The letters come in portions: everything since the caller's day, a hundred at a time, a mark after each — a stop in the middle goes on from the mark. The folder is opened read-only, so no letter becomes “read”. |
| [closed.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/closed.mjs) | Whose letters are not read. Code drops them BEFORE any model and before their subject or text is fetched at all; a count is kept. |
| [letter.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/letter.mjs) | What code sees in a letter. Pure: no mailbox, no clock, no model. |
| [names.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/names.mjs) | The name of a letter and of a talk: `<box>-<number>`, the same in every door, link and row. |
| [left.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/left.mjs) | What the person threw out: a letter that is in their mailbox no more, or that they themselves put into the spam, waits for nobody. |
| [open.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/open.mjs) | One letter, or the talk around it, opened. A letter is asked for by its own number, so wherever its person has moved it, it is found; in the bin or nowhere — `gone`. |
| [stay-on.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/stay-on.mjs) | A box that is on keeps the element awake. The mail is asleep until a call, and an update of the node puts such an element to sleep at the install: a box that is on would be read no more. |
| [wall.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/wall.mjs) | The clock on the person's wall: a day, an hour and the moment of the digest in a zone. Pure: no box, no card. |

### Sorting a letter

| File | What it does |
|---|---|
| [lock.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/lock.mjs) | The lock. Every letter passes here before a model, a table or a door sees its words. Pure: no model, no network, no file. |
| [inputs.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/inputs.mjs) | What the two thoughts of the sorting read: the entry (`mail-gate`) and the router (`mail-route`). Byte for byte with the core's file `packs.json`: its packs were tried on inputs built by the same rule. |
| [heads.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/heads.mjs) | The two thoughts of the sorting, how they are asked and what is made of their word: the entry (`mail-gate`), the router (`mail-route`). |
| [think.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/think.mjs) | One door to a model: the core's door `POST /api/agents/decide` with a pack — a bare call, no tools, a form to fill in. |
| [answers.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/answers.mjs) | What the two thoughts of the sorting said, as code may use it. Pure. |
| [sort.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/sort.mjs) | The order of the letters: each has a record of its own. The lock (read.mjs), then the entry — a letter or junk, a secret or none — then the router: what it is about, what it asks, whose matter it may be. |
| [meaning.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/meaning.mjs) | Looking back by meaning: one vector for each living letter in the node's own store of vectors (`REMOTE_DATA_URL/vectors`, this element's key, no model of a provider, counted on this computer). |
| [labels.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/labels.mjs) | The same labels in Gmail: a topic, a state and every rule that fits. A label stands on a letter, so every letter of a talk gets them all; letters in the spam get none, Google says nothing about labels there. |

### Cards, days and lists

| File | What it does |
|---|---|
| [threads.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/threads.mjs) | Correspondences. Letters of one talk are one card: Gmail gives the number of the talk (X-GM-THRID, 64 bits, kept as text), elsewhere the talk is what `References` names. |
| [lists.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/lists.mjs) | The mail by topics and states: what the lists show, and the person's correction. Everything from the cards; only the names of a mailing, which are not kept, are read from the box at the moment they are asked for. |
| [day.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/day.mjs) | One day of the mail. Everything from the cards: no model, no line to the server. A day is the day of the person's own clock, not of this computer. |
| [unread.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/unread.mjs) | What a person has not seen yet: counted from the marks of the letters, never from words. The bar of a rule is the second from which its letters count (`barsOf`, groups.mjs). |

### Questions about the mail

| File | What it does |
|---|---|
| [ask.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/ask.mjs) | A question to the mail. Code gathers the cards and some words, the core's door thinks once, code puts the answer together. Two thoughts at most, whichever road. The line to the mailbox is closed while the thought lasts. |
| [ask-input.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/ask-input.mjs) | What the thought of a question reads: the input of the pack `mail-ask`, at most 20000 characters. Pure: no mailbox, no clock, no model. |
| [ask-check.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/ask-check.mjs) | What the thought said, held against the letters. A number, a date, an hour, a sum, an address or a name that stands neither in the letters it named nor in the question drops the whole answer, and the cards speak for themselves. |
| [find.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/find.mjs) | The search in the whole box: when nothing at hand answers, the words the thought named are looked for in every letter there is, older than the box too. Gmail's own search does it (X-GM-RAW), another server looks through the texts. |
| [asked.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/asked.mjs) | What the person asked elsewhere: a form on a site, a message in a map or a messenger. The caller tells it, 90 days it is kept, so that a letter that answers it is known. |
| [orders.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/orders.mjs) | Several orders of one sentence: “I will answer Marta myself, remind me at seven. The rest is not important”. The thought names them, code holds each against the person's own words. Pure. |

### Replies and letters

| File | What it does |
|---|---|
| [draft.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/draft.mjs) | The draft of a reply. Code says to whom, in which talk and under which subject; the core's door thinks once about the words, once more when the check finds a fault, never a third time. |
| [draft-check.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/draft-check.mjs) | A draft held against the letters. What the person reads (`meaning`) and what goes (`text`) have the same numbers; an address, a link or an account that stands neither in the letters nor in the person's words is not theirs. Pure. |
| [talk.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/talk.mjs) | Whom a reply goes to: the heads of one correspondence, read this minute, and by them alone — never by a model — the address, the subject and the letter that is answered. |
| [send.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/send.mjs) | The reply goes out: the instrument `mail-reply`. The caller brings the text and the address its person allowed; here they are held to the talk and sent as they are. NEVER TWICE. |
| [letters.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/letters.mjs) | A letter to several: the instrument `mail` of the matters, by the contract `examples.json`. Up to twenty addresses, each gets a letter of their own and sees nobody else; the text is the one its person allowed. |
| [smtp.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/smtp.mjs) | The line a letter goes out by: SMTP of the caller's own box, with the password of the same vault. The library is loaded at the first letter. nodemailer 10.0.14, the copy the tests' server brings too. |

### Rules and groups

| File | What it does |
|---|---|
| [groups.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/groups.mjs) | The rules of the mail: “from family and friends — into “Personal”, orange”. |
| [fit.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/fit.mjs) | Which rules a correspondence fits. Code first: who wrote first, who was asked, whose letters the rule names. Then one field more in the thought that sorts the letter anyway — no call more. |
| [group.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/group.mjs) | The group of one rule: its correspondences, the unread first, and the person's opening of it. From the cards; only the names of a mailing are read from the box, as in every list. |
| [group-word.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/group-word.mjs) | The word “group”: new letters came to a rule whose switch is on. The same door as every word (`word.mjs`): we give the count and the freshest card, the caller words it and changes its card. |
| [offers.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/offers.mjs) | The mailings together: the ready rule “offers”. Code weeds a mailing out as before, with no thought; of each letter its sender, subject and second are kept 30 days, at most 1000, and one line about it. |

### What it tells you and your matters

| File | What it does |
|---|---|
| [word.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/word.mjs) | When there is something to say. At the end of a look, after the mailbox is closed: which letters are urgent, which of those told wait no more. |
| [words.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/words.mjs) | What this element says to a person. The caller's screen shows these words as they are, in the language it asked for; another language gets English. |
| [tell.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/tell.mjs) | A letter is told to whoever keeps the matters: the caller's door `POST /api/mail-letters`, by the contract `examples.json`. |

### What it keeps

| File | What it does |
|---|---|
| [store.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/store.mjs) | What is kept of a caller's mail: eleven tables of this element's own base (schema.mjs), and this file alone reads and writes them. A caller is its key, never the request. |
| [schema.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/schema.mjs) | The tables of the mail in this element's own base of the node's data layer. `store.mjs` alone reads and writes them (`check:mail-store`). |
| [move.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/move.mjs) | The one file there was: the version before the base kept a box in `mail/<caller>/box.json` of the element's data folder. |

### A trial of a box on hold

| File | What it does |
|---|---|
| [trial.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/trial.mjs) | The trial of a box on hold. |
| [trial-list.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/trial-list.mjs) | What a trial shows: its state, its numbers and its list, made of its rows. Pure: no base, no mailbox, no model. |

## What it remembers

The text of a letter has no column anywhere: it stays in your mailbox, and the password stays in the vault of the node. The tables are described in [schema.mjs](https://github.com/Fractera/fractera-mail-starter/blob/main/lib/mail/schema.mjs).

| Table | One row is |
|---|---|
| `mail_boxes` | A connected mailbox: its address, your switches, how far the reading is. |
| `mail_marks` | How far each folder is read, and how many closed letters were left out. |
| `mail_letters` | A letter: who, when, one line about it, its topic and its state. |
| `mail_talks` | A conversation as one card, with what you corrected in it. |
| `mail_rules` | Your rules and topics. They stay when the mailbox changes. |
| `mail_closed` | The senders whose letters are never read. |
| `mail_asked` | What you asked on a site or in a messenger, so that its answer is recognised. Kept for 90 days. |
| `mail_jobs` | A letter that goes out, one row for each address, from new to sent. |
| `mail_gone` | Letters that are gone and whose vectors are still to be forgotten. Names alone. |
| `mail_trials` | A trial run: its numbers, which stay. |
| `mail_trial` | The letters of a trial run, for three days. |
