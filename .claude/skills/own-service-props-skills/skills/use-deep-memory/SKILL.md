---
name: use-deep-memory
description: >
  Both natures. Which store of the node keeps what — load it before you design how anything is kept or found. And whose job a
  person's «запомни», «сохрани», «напомни о…» is, when it is said to you.
---

# Which store of the node keeps what

**Process: both** — the table serves a design in the build process; a person's words passed on are the working process, one line.

> A hint in HOW: know a better way for the case in front of you — do it and say so.

## A person says «запомни» or «напомни» to you
It is not your job unless section 11 of `CLAUDE.md` says you keep it: the core's main agent keeps, recalls and reminds. Read what they
want by its purpose, never by a word (82 languages, typos, a phone's autocorrect), pass it on whole — `npm run tell-core -- "<their
words>"` — and say so in one line. A decision about the step you are building with them goes verbatim into
`development-docs/current-step.md` (skill `use-development-docs`). «Запиши меня к врачу» or «сохрани файл в проект» is no memory at all.

## Which store — before you design how anything is kept or found
The owner of the node, 2026-12-04 (Telegram 3579–3585), after the core's main agent nearly built a second mirror of the projects tree
beside the graph the node already has: «…из-за того что отсутствует такой навык … чуть-чуть не построил зеркало». Before you design
storage, search, a mirror or a memory — this table first; a second copy of what a store already does is the defect.
- What your key opens in each store — ask the core (`npm run ask-core`).

**What the deep memory is** (the native element `memory`). A phrase, a photo, a PDF or a voice note is parsed ONCE by a model — Claude
on the node's subscription, or OpenAI while the node's key has money on its account — into facts laid into four stores: a row of the
data element's table, a vector by meaning (the node's `embeddings`, no key), a ready graph of who and what is connected in its own space
of the graph element, the whole thing in the object store. A recall climbs from cheap to expensive — the table, the graph, the vectors,
at most one model call — and answers with the date, the source, how sure (affirmative · presumed · depends) and the depth it reached.
Every element has its own space; the core's main agent reads every one. Its prices and limits: every remember costs one model parse, so
it keeps what a person said and decided, never every click; it is off by default and wakes for a memory task, or by itself while more
than 1 GB is free; it never works while `embeddings` is down; it cannot forget yet.

| The job | The store |
|---|---|
| keep what a person said or sent and find it by meaning, with its date and how sure | the deep memory — remember / recall |
| a structure written by functions — a tree, a catalogue, a mirror — found by meaning with its neighbours, no model | the graph directly: a ready graph into a space of your own (`lib/fractera/knowledge.ts`, `learn` and `ask`); one call ≈ 2.4–3.5 s (a process per call — never before every message); a repeated insert REPLACES an entity's description and ADDS a chunk whose text differs (the same text is the same chunk); an entity cannot be deleted yet; a `file_path` mark uses `:`, never `/` (LightRAG keeps only what follows the last slash), and comes back in `file_path` (`origin` names whose space answered); the similarity threshold is asked per query — 0.45 held on the node's skills base and on the chats, measure your own; the meaning misses a bare abbreviation and a declined word — a words layer by functions beside it |
| one passage found by meaning | the vectors (`lib/fractera/vectors.ts`) |
| an exact list, a filter, a count, a state, a date | your tables in the data element |
| what was said in a conversation, before every message, free | the base memory — the diary and its recall hook; nothing to call |

Stores combine — a list in your tables, its mirror in the graph — but each job lives in ONE store. What a call brought about a person
stays in none of them (skill `use-personal-data`), unless section 11 names it among what you keep.

## Never
- Keep, recall or promise to forget for a person: that memory is not yours.
- A second copy of what a store of the node already does.
