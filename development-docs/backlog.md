# Backlog — built but not explained, built halfway, or promised

What exists only partly: a capability built and not described, a page or door built halfway, a thing promised to the person or to
another agent and not built yet. Without this file such things are found again by accident — or never.

- A line is added the day the gap appears: when a step closes with something left undone, when a promise is given, when you
  find a half-built thing on the way.
- A line is deleted by the same commit that closes the gap — deleting it without the work buys a clean list and nothing else.
- Not here: dead ends already paid for (`anti-patterns.md`), texts in one language (`translation-debt.md`), dropped work
  (`cancelled.md`), requests not started yet (`pre-steps/`).

Format, one line per item, address first:

```
- `<path or page>` — <what is missing> · <why it is not done; the person's word if any> · <date>
```

- `lib/mail/read.mjs:14` (`dayStart`) — the first moment of the day a box is read from is counted in the zone of the computer, not of the person; callers `lib/mail/read.mjs:21`, `lib/mail/trial.mjs:83`, `app/api/mail-find/mail-find.mjs:27`. The box may keep the person's zone (`zoneOf`, `lib/mail/store.mjs:220`), and `dayStartIn` (`lib/mail/wall.mjs:12`) counts in it · seen in step 1, whose runner now holds the tests in UTC and so hides it; the core asked to look and change nothing · 2026-12-29
