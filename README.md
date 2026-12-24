# fractera-native-item-starter

The reference starter template of a Fractera native element. Native elements are the root elements of a node: they stand on
every node, they come only from the Fractera repository, and they are never sold and never join an outside network. They serve
the person and the other elements of their own node. Custom elements are born from `fractera-custom-item-starter` by the node's
button «Create WEB4 ITEM»; native ones are added from here.

The template is the custom reference template without the network parts: no showcase or Nostr fields in the passport
(`visibility: node`, `messengers: { h2a: true, h2h: false, a2a: false }`), no messenger between people, no work for outside agents
and no order summaries. The home page shows one line, «Reference native template», and the yellow starter sign.

## In the Fractera project

The template of the node's native (built-in) elements. The core reads its address and tag from `WEB4-ITEMS-REGISTRY/native-template.json`
when a native element is born; native elements come only from Fractera repositories, are never sold and carry nothing of Lagrix. An
element already built on it keeps its copy.

You can change it in your own fork and point `native-template.json` of your core to your fork and tag. An element born from this
template starts with this README; its owner rewrites it to describe the element.

## The contract a replacement must keep

- `OWN-SERVICE-PROPS/` — the passport, the element's main door (`GET /api/own-service-props`); `NODE-CONTRACT.json` — what the node needs to install it.
- The port comes from the `PORT` environment variable.
- `GET /api/health` answers 200 without a session.
- Sign-in only through the node's auth element; stored data only through the node's data element.
- Public pages stay static.

A repository that does not keep this contract is refused; the node does not bend to it.

## Callers — who calls, whose key pays, whose history (core step 920)

Every element of the node may call this element's doors. Three things are the same in every native element; everything else — the
request, the settings, the provider — is its own. Keep this section when you rewrite the README, and name your integrations in it.

1. **Who calls** — from the key in `X-Node-Key`, never from the request: `nodeCaller()` (`lib/node-key.ts`) gives `{ kind: "node" }` or
   `{ kind: "element", id }`. An «element id» in a body is never trusted.
2. **Whose key pays** — the card (`OWN-SERVICE-PROPS/A2A-CARD.json`) says it: an integration of `process`
   (`{ kind: "integration", what, service, env, docs, keys, payer, fallback }`) and, on every door that pays, `spends: ["<ENV NAME>"]`.
   `payer: "caller"` — each caller pays with its own key, typed once by its person in the window «on behalf of» that element; without
   one — `412 no_caller_key` with the window's command, or (`fallback: "owner-for-project"`) the owner's key for a caller of the same
   project. `payer: "owner"` — the owner pays, for the project's own callers only. A caller of another owner never runs on the owner's
   key: provider licences forbid passing it on (Exa's terms, https://exa.ai/terms, 1.1 and 4.2(e)).
3. **The request** — this element's own input, as the card's `input` example shows.

Always also: the cost of the call in every answer; history and memory belong to the caller and another caller never reads them; one
line of the node's ledger per paid call (`lib/usage-ledger.cjs`) — for whom and whose key paid, never the key. Optional: the caller's own
settings (not secret) through a door of yours. How to build it — the skill `serve-callers` and `lib/callers/callers.mjs` (`paidCall`); the core checks the card on
`describe:publish` (`npm run check:passport`), and `npm run check:callers` (in the prebuild) checks the code: the key has one reader,
the card and the code agree, a door's outside call is paid through `paidCall` or marked `@owner-call` / `@free-call` with its reason. The code that calls a provider holds the key it calls with: advise a separate key for
every native element.

## Jobs — when this element is an instrument (core step 1011-4)

An engine of another element (the matters of a person) asks an instrument for something that takes seconds or a night: a letter, a walk through sites. One contract for every instrument, so that a
caller finds it by one word of the passport (`provides`) and never by an id:

- `POST /api/jobs { tool, key, input }` → `{ ok, key, state, ready? }` · `GET /api/jobs/<key>` → the same with `result` or `why` · `DELETE /api/jobs/<key>` stops it. States: `queued`, `running`, `waiting`, `done`,
  `failed`, `cancelled`. **The key is the caller's own and it is the job**: asked twice, it is one job, and nothing goes out twice.
- When a job ends, this element calls the caller's `POST /api/job-done { key }` — «look now», with no result in it; a lost call costs minutes.
- An instrument is a line of `lib/jobs/tools.mjs`: `{ mail: { seats: 1, check, run } }`, its word the same as in the passport's `provides` (`npm run test:jobs` holds the two together). `check(input)` says in
  words why an input cannot be taken. `run({ input, caller, key, kept, signal, keep, ready })` does the work: `ready(unixSeconds)` — when it means to be ready; the returned object is the result — `{ text }`
  for words, `{ list: [{ title, price, when, url, party }] }` for several ways to choose from.
- An instrument whose letters are answered (core step 1011-5): `answers: true` beside the input asks it to wait. `run` sends and returns `{ wait: <unix seconds> }` — the job is `waiting` and holds no seat; each
  answer goes in by `give(caller, key, { id, from, to, name?, text, at, spam? })` and stands in the view as `items`: `id` is the letter's own, `to` — the address of the caller's that it answers. Only an answer that
  is proven to be one goes in; a job that is `done` still takes them, people answer late.
- 🔒 The power may go off at any moment: a job is begun again with what it kept. So `keep({ sending: id })` BEFORE an act outside, and, begun again with `kept.sending`, first ask the outside world whether it
  was done. A worker listens to `signal`.
- `/api/jobs` stands in the card's `private` while there is no instrument; an instrument moves it to `doors` with a real sample of its input.

## Run on its own

```
npm install
npm run build
PORT=24683 node .next/standalone/server.js
```

License: MIT.
