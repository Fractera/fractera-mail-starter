// THE LIVING PAGE AS DATA (step 2.8): the Markdown file is the whole text; this file only finds its parts — the head, the marks, the screens. Pure: no file, no markup. A screen is a heading of the third
// level with a picture, four answers and a numbered list; whatever is not that shape stays ordinary Markdown.

export const MARKS = ['✅', '🟧', '⬜']
const PICTURE = /^!\[([^\]]*)\]\(gallery\/(\d{2})\.webp\)$/
/** A line that says when the screen was added or changed. It is no answer: it stands under the title, or under the numbers when it is written there. */
const NOTE = /^(?:[✅🟧⬜] )?\*\*(?:Добавлено|Изменено) /u
const LIST = /^\d+\. /
const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')

/** How many marks of each kind the text carries. The legend explains them and is not counted. @returns {Record<string, number>} */
export function countMarks(md) {
  const text = md.split('\n').filter((l) => !l.startsWith('>')).join('\n')
  return Object.fromEntries(MARKS.map((m) => [m, text.split(m).length - 1]))
}

/** @typedef {{ kind: 'h2', id: string, text: string } | { kind: 'text', md: string } | { kind: 'screen', id: string, mark: string, heading: string, alt: string, file: string, notes: string[], answers: string[], items: string[], after: string[] }} Part */
/** @param {string} md @returns {{ title: string, intro: string, legend: string, marks: Record<string, number>, toc: { id: string, text: string }[], text: Part[], gallery: Part[] }} */
export function parse(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n'), seen = new Map()
  /** @type {Part[]} */
  const parts = []
  const idOf = (text) => { const base = slug(text) || 'part', n = (seen.get(base) ?? 0) + 1; seen.set(base, n); return n > 1 ? `${base}-${n}` : base }
  let fenced = false, chunk = [], h3 = null
  const flush = () => {
    const body = chunk.join('\n').trim()
    chunk = []
    const at = h3
    h3 = null
    if (at === null) { if (body) parts.push({ kind: 'text', md: body }); return }
    const all = body.split(/\n{2,}/), at0 = all.findIndex((x) => !NOTE.test(x)), pic = PICTURE.exec(all[at0] ?? '')
    if (!pic) { parts.push({ kind: 'text', md: `### ${at}\n\n${body}` }); return }
    const pieces = all.filter((_, i) => i !== at0), list = pieces.findIndex((x) => LIST.test(x)), above = list < 0 ? pieces : pieces.slice(0, list)
    const items = pieces.flatMap((x) => (LIST.test(x) ? x.split('\n').map((l) => l.replace(/^\d+\.\s+/, '')) : [])), after = list < 0 ? [] : pieces.slice(list).filter((x) => !LIST.test(x))
    parts.push({ kind: 'screen', id: idOf(at), mark: MARKS.find((m) => at.startsWith(m)) ?? '', heading: at, alt: pic[1], file: pic[2], notes: above.filter((x) => NOTE.test(x)), answers: above.filter((x) => !NOTE.test(x)), items, after })
  }
  const title = lines.find((l) => l.startsWith('# '))?.slice(2) ?? ''
  for (const line of lines) {
    if (line.startsWith('```')) fenced = !fenced
    if (!fenced && line.startsWith('# ')) continue
    if (!fenced && line.startsWith('## ')) { flush(); parts.push({ kind: 'h2', id: idOf(line.slice(3)), text: line.slice(3) }); continue }
    if (!fenced && line.startsWith('### ')) { flush(); h3 = line.slice(4); continue }
    chunk.push(line)
  }
  flush()
  const top = parts[0]?.kind === 'text' ? parts.shift() : null, head = top?.kind === 'text' ? top.md : '', legend = head.split('\n').filter((l) => l.startsWith('>')).map((l) => l.replace(/^>\s?/, '')).join('\n')
  // the screens need room: from the heading above the first of them on
  const first = parts.findIndex((p) => p.kind === 'screen'), chapters = parts.map((p, i) => (p.kind === 'h2' && i < first ? i : -1)).filter((i) => i >= 0), from = first < 0 ? parts.length : (chapters.at(-2) ?? 0)
  return { title, intro: head.split('\n').filter((l) => !l.startsWith('>')).join('\n').trim(), legend, marks: countMarks(md), toc: parts.flatMap((p) => (p.kind === 'h2' ? [{ id: p.id, text: p.text }] : [])), text: parts.slice(0, from), gallery: parts.slice(from) }
}
