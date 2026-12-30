// THE GUIDE: the pages about the mail, read from the data of the branch. `dir` is the folder of the public branch. Nothing here knows of Next, so the test reads it as the page does.
//   _data/guide/   site.json · ask.json («Ask Google») · tree.json (the menu and its order) · screens.json · covers.json · foot.json · texts.json (the sum of every text)
//   _data/page.md  the front page · _pages/<section>[/<page>]/page.md — the others
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseDoc, plain } from './doc.mjs'

/** @returns {import('./guide-types').Guide} */
export function loadGuide(dir) {
  const json = (f) => JSON.parse(readFileSync(join(dir, '_data', f), 'utf8'))
  const conf = json('guide/site.json'), tree = json('guide/tree.json'), screens = json('guide/screens.json'), covers = json('guide/covers.json'), { canonical } = json('meta.json'), pages = []
  const add = (path, menu, more) => {
    const { meta, parts } = parseDoc(readFileSync(path ? join(dir, '_pages', ...path.split('/'), 'page.md') : join(dir, '_data', 'page.md'), 'utf8'), path || 'the front page')
    const p = { kids: [], groups: [], crumbs: [], path, menu, meta, parts, lead: parts.find((b) => b.kind === 'p')?.text ?? '', ...more }
    pages.push(p)
    return p
  }
  const front = add('', conf.name, { level: 0 })
  const sections = tree.map((s) => {
    const top = add(s.id, s.menu, { level: 1 })
    top.groups = (s.groups ?? [{ pages: s.pages }]).map((g) => ({ title: g.title ?? null, pages: g.pages.map((k) => add(`${s.id}/${k.id}`, k.menu, { level: 2, crumbs: [top], parent: top })) }))
    top.kids = top.groups.flatMap((g) => g.pages)
    return top
  })
  // covers.json: the address of a page and its picture with the alt; a third word is the name of its link picture, when it is not that of the cover. A page that has none is drawn without one, and a link to it shows the picture of its chapter, else of the front page
  for (const p of pages) { const [name, alt, link] = covers[p.path || '/'] ?? []; Object.assign(p, { coverName: name, coverAlt: alt, snippetName: link ?? name }); p.snippetFrom = [p, p.parent, front].find((x) => x?.coverName) }
  const by = new Map(pages.map((p) => [p.path, p]))
  for (const p of pages) p.next = (p.meta.next ?? '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => by.get(x === '/' ? '' : x) ?? (() => { throw new Error(`${p.path}: «next» names no page of the tree: ${x}`) })())
  return { ...conf, ask: existsSync(join(dir, '_data', 'guide', 'ask.json')) ? json('guide/ask.json') : null, canonical, front, sections, pages, by, screens, foot: json('guide/foot.json'), url: (path = '') => `${canonical}${path ? `/${path}` : '/'}` }
}
/** The addresses of the pictures. */
export const PICTURE = { screen: (n) => `/images/guide/screens/${n}.png`, cover: (n) => `/images/guide/covers/${n}.webp`, snippet: (n) => `/images/guide/snippets/${n}.jpg`, logo: '/images/guide/logo.png' }
const whole = (t) => (/[.!?…][”)]*$/.test(t) ? t : `${t}.`)
/** A part of a screen in words: what it is, how it stands, what a press does. */
export const about = (p) => `${whole(`${p.kind}${p.state ? `: ${p.state}` : ''}`)}${p.does ? ` ${p.does}` : ''}`
/** The whole screen in words, from top to bottom. */
export const figure = (x) => [x.figure.what, ...x.figure.parts.map((p) => `${p.n ? `(${p.n}) ` : ''}“${p.words}”, ${about(p)}`)].join(' ')
/** One line about a page, for the lists. */
export const describe = (p) => p.meta.brief || plain(p.lead)
