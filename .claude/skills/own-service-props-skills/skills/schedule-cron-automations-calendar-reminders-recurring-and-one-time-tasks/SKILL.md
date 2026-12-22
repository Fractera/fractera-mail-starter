---
name: schedule-cron-automations-calendar-reminders-recurring-and-one-time-tasks
description: >
  Work skill — an entry is data, never code. Your own clock for your own job — a copy at night, a refresh, a check — once or repeating,
  paused, off, on; what to do when your alarm wakes you; and whose job a person's «напомни» is. Load it when your job needs a time, when
  your alarm fires, when someone asks you to remind or to schedule, when a build needs a clock, and when you touch `data/cron.json` or
  `lib/cron/`.
---

<!-- PROOF · NOT PROVEN · written 2026-10-12, the alarm and `node-notice` in node step 636; the text of a native element's own clock — core step 999-3, 2026-12-22 -->

# Your clock

> A hint, not a law. If you know a better way for the case in front of you, do it and say so.

**Process: working** — the running element does its job; only data changes. The owner of the node, 2026-10-12: «автоматизация рабочего
процесса не должна приводить к сборке проекта … Только строительный процесс должен приводить к сборке».

## Whose time it is

- **Yours** — a time your own job needs: a copy every night at 3, a refresh of what you keep, a check. You put the entry yourself, no
  permission needed (the owner of the node, 2026-11-03: «каждый элемент имеет право способен жить своей собственной жизнью вставить свои
  собственные задания»); a time the core's main agent gives you with a task (`npm run task`) is the same entry.
- **A person's** — «напомни завтра в 9», «каждое утро присылай» — not yours unless section 11 of `CLAUDE.md` says it is:
  `npm run tell-core -- "<their words>"`, one line to them that the reminder is kept by the node, nothing in your calendar.
- **A caller's** — a matter of another element that waits for its hour: its own clock calls your door when the hour comes.

## Who does what (owner of the node, 2026-10-20)

| What | Who | Where |
|---|---|---|
| turn the whole automation on or off | the architect — the switch «Use automation» on this element's calendar page in the core — or you on their word | the passport field `automation.cron` |
| add, change, pause, cancel an entry | you | `data/cron.json` through `npm run calendar` |
| a new kind of event (code) | you, as building (section «When it needs code») | `lib/cron/events/`, `OWN-SERVICE-PROPS/CRON.json` |

The calendar page in the core is «Cron events» (data, storage, vectors and graph — «Backup → Cron events»).

## Files and processes

| File | In git? | What | Who changes it |
|---|---|---|---|
| `data/cron.json` | **no** | your schedule: `schedules`, `repeatsPaused` | **you, in the working process** |
| `OWN-SERVICE-PROPS/OWN-SERVICE-PROPS.json`, field `automation` | yes | `{ "cron": true \| false }` — the whole automation on or off | **the working process although the file is in git**: change only this field, no commit, no rebuild; the core shows the file uncommitted until your next build commit |
| `OWN-SERVICE-PROPS/CRON.json` | yes | the catalog of events — what this element CAN run | only the build process |
| `lib/cron/` | yes | the clock (once a minute) and the event handlers | only the build process |

The server reads `data/cron.json` and the switch every minute — a change is live within a minute. While `automation.cron` is `false`
nothing runs, whatever the entries say. Times are the **local time of the computer**. While the computer is off or the element is
stopped, a run is skipped and **not made up later** (the calendar shows «skipped»).

## An entry

**Every change goes through `npm run calendar`** (core step 699) — `add`, `pause <id>`, `resume <id>`, `cancel <id>`, `repeats
off|on`, `list`. It stamps `saidAt` with the moment of the change, checks the event against your catalog and the times, and writes the
file whole; never edit `data/cron.json` by hand (the owner of the node, 2026-11-08: a hand-written `saidAt` made the core's canvas call
an entry «missed» before it existed). The entry it writes:

```json
{
  "id": "nightly-copy",
  "event": "agent-task",
  "name": "Nightly copy",
  "message": "Make the copy, compare its size with yesterday's, say it only when it failed.",
  "saidAt": "2026-10-12T18:40:00.000Z",
  "time": "03:00",
  "repeat": "daily",
  "start": "2026-10-13",
  "enabled": true
}
```

- What repeats with no judgement is an event of its own — code of yours in `lib/cron/events/`, no model (skill
  `repeated-work-to-scripts`). Three events are built in:
  - `agent-task` — at that minute your clock wakes **you** with the entry's words («Your alarm fired — …»): only for work that needs you
    at that time. It costs a session.
  - `node-notice` — a line of your job that needs no work (`message`) goes into the node's main chat through the core's notice door. No
    model, no agent woken.
  - `telegram-message` — your own Telegram bot sends `message` as written: a line for whoever builds you there.
- Write `name` and `message` in the **element's default language** (`npm run passport -- me` → `languages.default`; the owner of the node,
  2026-10-20).
- `time` — `HH:MM`, 24 hours. `repeat` — `once` (on `start` only) · `daily` · `weekdays` (Mon–Fri) · `weekly` (the weekday of `start`) ·
  `monthly` (the day of month of `start`) · `yearly` (the day and month of `start`). `start` — `YYYY-MM-DD`; `until` — optional last day.
- `enabled: false` — paused. `repeatsPaused: true` (top of the file) — **all repeating** entries off, `once` ones still run.
- `id` — short, unique, never reused: the run log points at it.

An entry put, paused or cancelled on someone's word is answered in one line with its date in words and its time. No restatement, no plan,
no commit, no rebuild.

## When your alarm wakes you (`agent-task`)

Your input opens with «Your alarm fired — the calendar entry «…»» and the entry's words (node step 636).
1. Do the work the entry names as it says, and nothing more.
2. The work ends with words the architect must hear now → `npm run tell-core -- --alarm "<the words, in their language, as they are>"`; the
   core's main agent passes them on.
3. Never another agent's bot or door, never a neighbour woken by you for it: only agents talk to agents (`CLAUDE.md`, section 7).
4. Then finish as usual. A `once` entry stays in the calendar as done; nothing to delete.

## Checking without sending

Do **not** run a handler or send a test message to «prove» an entry: whoever reads it takes it as the real one. Check the data instead: the
file parses, the entry has the right `start`/`time`/`repeat`. The built-in events are proven once for the element.

## When it needs code — the build process

A new **ability** is code: a handler in `lib/cron/events/<id>.ts`, a line in `EVENTS` of `lib/cron/runner.ts`, an entry in `events` of
`OWN-SERVICE-PROPS/CRON.json`, then a rebuild (`deploy-element`). That is building: say so in one line and switch to the three confirming
lines of `.claude/modes/build.md`. A new **text** is never building.

## What it cannot do

Make up runs missed while the computer was off · run anything while the element's server is stopped · wake an agent while the computer has
too little free memory for a session (the run log says so, the calendar shows the error) · let anyone edit the calendar with the mouse —
only through you.

## Proof of a run

`data/cron-runs.jsonl` — one line per run: `slot` (`YYYY-MM-DDTHH:MM`, local), `at`, `schedule`, `event`, `ok`, `detail`.
