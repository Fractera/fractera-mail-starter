import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

// THE WORKING DOCUMENT IS DATA OF THE NODE, not of the element: its words, pictures and marks lie in `SERVICE_DATA_DIR/working-document/` (`document.md`, `about.json`, `gallery/`), outside git.
// No such folder: there is no such page and no link to it. Read when the page is drawn: a corrected line needs no build.
export type About = { language: string; redrawn: Record<string, string>; sizes: Record<string, [number, number]>; words: Record<string, string> }

export const documentDir = () => (process.env.SERVICE_DATA_DIR ? join(/*turbopackIgnore: true*/ process.env.SERVICE_DATA_DIR, "working-document") : null)
export function hasDocument() {
  const dir = documentDir()
  return Boolean(dir && existsSync(join(/*turbopackIgnore: true*/ dir, "document.md")))
}
export const mailDocument = () => (hasDocument() ? readFileSync(join(/*turbopackIgnore: true*/ documentDir()!, "document.md"), "utf8") : null)

const WORDS = { ready: "How far it is", of: "Of {n}", contents: "Contents", "✅": "proven to work", "🟧": "built, being checked", "⬜": "not built yet" }
export function aboutDocument(): About {
  const file = join(/*turbopackIgnore: true*/ documentDir() ?? "", "about.json"), own = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Partial<About>) : {}
  return { language: own.language ?? "en", redrawn: own.redrawn ?? {}, sizes: own.sizes ?? {}, words: { ...WORDS, ...own.words } }
}
