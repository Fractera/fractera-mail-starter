# widget-static-mail-guide — the pages about the mail

One drawing for the front page and the 44 pages under it (step 11). A page's text is its own `page.md`; what they share lies in `(publicLayer)/_data/guide/`.

- **Read** — `(publicLayer)/_libs/`: `doc.mjs` (the kinds a text is made of), `guide-load.mjs` (all pages, their order, next, covers), `guide.ts` (metadata, data for search, the switch of search), `guide-texts.mjs` (the twin, `llms.txt`, `llms-full.txt`).
- **Drawn** — `frame.tsx` (the head with the menu, the page, the foot), `parts.tsx` (each kind of the text), `guide.module.css` (the parchment sheet; its colours live here alone). The only script is «Ask Google» (`components/ask-google/`): its section on the front page, its round button on every public page (the layout of the branch); its words are `_data/guide/ask.json`.
- **Pictures** — `public/images/guide/`: `covers/`, `screens/`, `snippets/`, `logo.png`. The blur in the HTML is made by `images:previews`. The link picture of the front page, `ai-email-agent-gmail-step-by-step-guide.jpg`, is the former `ai-email-agent-sorts-inbox.jpg` with the line «Step-by-step guide», drawn here on 29 December 2026: the maker of the others does not know it, so do not let it draw the old one over it.
- **A starter** — `own` of `site.json`: the marked section of the front page, the note of the others, the top of `llms.txt` and `llms-full.txt`. `site` is the name of this site, `brand` that of the product.
- **A text changes** only by the person's word: `npm run test:mail-guide` is red until its sum in `_data/guide/texts.json` is the new one.
- **The working document** — `working-document.tsx`, a link in the foot that is there only where its words are, in the data folder (`widget-static-mail-page`).
