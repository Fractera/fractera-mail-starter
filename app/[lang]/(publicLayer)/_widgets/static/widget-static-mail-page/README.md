# widget-static-mail-page — a working document of the node

A document its people work on, at `/working-document`, `noindex` (step 2.8; data since step 11). **Its words are not in the code:** they lie in `SERVICE_DATA_DIR/working-document/`, outside git. No such folder: the address is 404 and the foot of the front page has no link.

- **`document.md`** — the whole text; `document.mjs` finds its parts, `index.tsx` draws them.
- **`about.json`** — `language`, `words` (the table of readiness, «Contents»), `redrawn` (the number of a screen → the new name of its files, so that no browser shows the old picture), `sizes` (a picture in the text → width and height).
- **`gallery/`** — the pictures, served by `/api/working-document/<name>.webp`: `NN.webp` (1062×1328, from 1024 px), `NN-m.webp` (723×1328), one file for a picture in the text.
- **Marks** — ⬜ not built · 🟧 built, being checked · ✅ proven. They are changed in the document alone; the table counts them by code.
- **Struck through** — `~~…~~` in any place, quieter than the text.
- **A screen** — `### ⬜ N. Name` (no mark: it will not be built), a line `![alt](gallery/NN.webp)`, four paragraphs, a numbered list. A line that says when it was added or changed stands under the title, or under the numbers.
