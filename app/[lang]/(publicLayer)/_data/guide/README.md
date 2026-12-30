# The data of the guide

`tree.json` — the menu and its order · `screens.json` — the pictures of screens · `covers.json` — the cover of a page and its alt · `site.json`, `foot.json` — the names and the links · `ask.json` — the words of «Ask Google» · `structure.json` — the words for `npm run guide:structure` · `texts.json` — the sum of every page's text.

## How a new picture of a screen is described

Open the picture, read its words and the text of its page, then write its entry in `screens.json`:

- `width`, `height`, `label`, `under`, `notes` — the size, the names and the numbers on the picture.
- `alt` — one sentence a blind person can listen to, 120 to 220 letters: what the screen is for, «Fractera», which screen or step it is, what is switched on, the buttons in “quotes” as they are written there. Never a chain of nouns, no «+» and no «|»: Google calls it keyword stuffing (developers.google.com/search/docs/appearance/google-images).
- `question`, `answer` — what a person would type, and a first sentence that answers it with its limit, as the picture and its page say.
- `figure` — the whole screen, as a drawing is told in a patent: `what` it is, then `parts` from top to bottom: `n` (the number on the picture, if it has one), `words` (as written there), `kind` (a button, a switch, a row), `state`, and `does` — what a press does, as the picture and its page say.

`npm run check:screens` (a part of `prebuild`) refuses a picture without these fields. A changed function of the mail → change the page, then the words of its pictures here.

These fields stand in this file alone. A copy of `screens.json` from before 29 December 2026 has `when` in their place: merge into this one, do not put the old file over it.

A cover is a drawn scene: its alt is one sentence with «Fractera», 40 to 220 letters, and no buttons.
