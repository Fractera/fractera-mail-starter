import type { AskWords } from "@/components/ask-google/google"

/** The shapes of the guide (`guide-load.mjs`, `doc.mjs`). */
export type Part =
  | { kind: 'p'; text: string } | { kind: 'h2' | 'h3'; text: string; id: string } | { kind: 'say' | 'list' | 'steps'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] } | { kind: 'screens'; names: string[] } | { kind: 'pages' }
export type Screen = { width: number; height: number; label: string; under: string; alt: string; question: string; answer: string; notes: { name: string; text: string }[]; figure: Figure }
/** The whole screen as a drawing is told in a patent: its parts from top to bottom, `n` is the number on the picture (README of `_data/guide`). */
export type Figure = { what: string; parts: { n?: number; words: string; kind: string; state?: string; does?: string }[] }
export type GuidePage = {
  path: string; menu: string; level: number; meta: Record<string, string>; parts: Part[]; lead: string
  crumbs: GuidePage[]; parent?: GuidePage; next: GuidePage[]; kids: GuidePage[]; groups: { title: string | null; pages: GuidePage[] }[]; coverName?: string; coverAlt?: string; snippetName?: string; snippetFrom: GuidePage
}
/** What is said of a starter: `title` and `text` on the front page, `note` on every other one, `at` — the heading both lead to. */
export type Own = { at: string; link: string; title: string; text: string; note: string; product: string }
export type Guide = {
  name: string; brand: string; /** the name of this site; `brand` is the product */ site: string; partOf: { name: string; url: string }; own: Own; /** «Ask Google»; no file of its words — the site stands without it (a rollback takes the file away before the build) */ ask: AskWords | null; summary: string; canonical: string; starter: { href: string; key: string; button: string }; code: { href: string; id: string; button: string }
  maker: { name: string; href: string; logo: string }; social: { name: string; href: string; handle?: string }[]; foot: { site: string; main: [string, string][]; legal: [string, string][]; powered: [string, string] }
  front: GuidePage; sections: GuidePage[]; pages: GuidePage[]; by: Map<string, GuidePage>; screens: Record<string, Screen>; url: (path?: string) => string
}
