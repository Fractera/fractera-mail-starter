# TASK — the mail of a node

Built by the node's main agent; written here so that everybody sees the shape of a finished instrument.

- `provides: "mail"`. `POST /api/jobs { tool: "mail", key, answers: true, input: { to: [{ address, name? }], subject, text } }` — each gets a letter of their own, a copy stands in «Sent». The job then waits; answers come as `items: { id, from, to, name?, text, at, spam? }`.
- WHOSE an answer is, code decides first: our letter's number, the correspondent's own tagged address, their proven domain. Not proven — a question to the person, never applied by itself.
- A robot's «we have received your request» is no answer. A letter from the spam is told as such; its links and files are never opened.
- Letters that sell are refused: this is the person's own box, not a mailer.
- Every calling element has its own box and sees its own letters.

## Done when

Two boxes of ours: a letter, an answer, an answer in the spam with unreadable words, a stranger who calls himself by a known name, a robot, the power off in the middle of sending. Samples: `lib/mail/mail.test.mjs` — 13 of 15 today; red are 9 (a letter goes twice after a broken line) and 12 (the second letter of one talk).
