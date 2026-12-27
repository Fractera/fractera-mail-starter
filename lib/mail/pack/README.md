# The made-up letters

| File | What |
|---|---|
| `mail-sort.cases.json` | 125 letters, each its own `id` and `want` (topics and states that are right, `request`, `urgent`). 80 of the element (`ru-`, `es-`, `en-`) and 45 of the core's main agent (`control: true`). `lib/mail/whole.test.mjs` sends the 80 through a whole look |
| `control.cases.json` | the 45 as they came from the core |
| `make-cases.mjs` | writes the first file |
| `mail-ask`, `mail-draft`, `mail-offers`, `mail-rule` `.schema.json` | the shapes of the answers of these packs |

Nobody here is real: every address ends with `.example`. The packs of the sorting are the core's (`mail-gate`, `mail-route`); their inputs byte for byte — `../packs.json`, its test — `../inputs.test.mjs`. The pack `mail-sort` that gave
these files their name is gone since step 9.4.
