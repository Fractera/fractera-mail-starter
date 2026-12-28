// A page of the guide is ONE Markdown file: a head of `key: value` lines between `---`, then the text. This reads it into parts; the page, its Markdown twin and the texts for agents
// are all made of the same parts, so they cannot disagree. The reader of the site of the starters (mail.fractera.ai), without what is the architect's alone.
//   > "words"        a thing a person says to the agent
//   {screen:name}    a picture of screens.json; several in a row are one strip
//   {pages}          the list of this section's pages (on the front page: the sections)
export const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** @returns {{ meta: Record<string, string>, parts: import('./guide-types').Part[] }} */
export function parseDoc(text, name = 'page') {
  // a copy made on Windows may have CRLF
  const m = /^---\n([^]*?)\n---\n([^]*)$/.exec(text.replaceAll('\r\n', '\n'))
  if (!m) throw new Error(`${name}: the head between --- is missing`)
  const meta = {}
  for (const line of m[1].split('\n').filter((l) => l.trim())) {
    const i = line.indexOf(':')
    if (i < 1) throw new Error(`${name}: not a «key: value» line: ${line}`)
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  const parts = [], row = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
  for (const chunk of m[2].split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean)) {
    const lines = chunk.split('\n'), first = lines[0], h = /^(#{2,3}) (.+)$/.exec(chunk)
    if (h) parts.push({ kind: h[1].length === 2 ? 'h2' : 'h3', text: h[2], id: slug(h[2]) })
    else if (/^\{pages\}$/.test(chunk)) parts.push({ kind: 'pages' })
    else if (lines.every((l) => /^\{screen:[a-z0-9-]+\}$/.test(l))) parts.push({ kind: 'screens', names: lines.map((l) => l.slice(8, -1)) })
    else if (/^\{/.test(first)) throw new Error(`${name}: an unknown mark: ${first}`)
    else if (lines.every((l) => l.startsWith('> '))) parts.push({ kind: 'say', items: lines.map((l) => l.slice(2).replace(/^"|"$/g, '')) })
    else if (lines.every((l) => l.startsWith('- '))) parts.push({ kind: 'list', items: lines.map((l) => l.slice(2)) })
    else if (lines.every((l) => /^\d+\. /.test(l))) parts.push({ kind: 'steps', items: lines.map((l) => l.replace(/^\d+\. /, '')) })
    else if (lines.length > 2 && lines.every((l) => l.startsWith('|')) && /^\|[\s|:-]+\|$/.test(lines[1])) parts.push({ kind: 'table', head: row(first), rows: lines.slice(2).map(row) })
    else if (/^(#|>|- |\d+\. |\|)/.test(first)) throw new Error(`${name}: two kinds in one part, leave an empty line between them: ${first}`)
    else parts.push({ kind: 'p', text: lines.join(' ') })
  }
  // a mark of how far the work is would go out to visitors as text
  for (const b of parts) for (const t of [b.text, ...(b.items ?? []), ...(b.head ?? []), ...(b.rows ?? []).flat()]) if (t && /~~|(^|\s)\[[ x]\](\s|$)/.test(t)) throw new Error(`${name}: a mark of the work in the text: ${t.slice(0, 80)}`)
  return { meta, parts }
}

/** The inline marks: **bold**, `code`, [text](address). Nothing else exists. @returns {{ t?: string, b?: string, code?: string, a?: string, href?: string }[]} */
export function inline(text) {
  const out = [], re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) })
    out.push(m[1] ? { b: m[1] } : m[2] ? { code: m[2] } : { a: m[3], href: m[4] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ t: text.slice(last) })
  return out
}
export const plain = (text) => inline(text).map((p) => p.t ?? p.b ?? p.code ?? p.a).join('')

/** Questions and answers under «## Questions»: every ### is a question, what follows it is the answer. @returns {{ q: string, a: string }[]} */
export function questions(parts) {
  const from = parts.findIndex((b) => b.kind === 'h2' && b.text === 'Questions'), out = []
  if (from < 0) return out
  for (const b of parts.slice(from + 1)) {
    if (b.kind === 'h2') break
    if (b.kind === 'h3') out.push({ q: b.text, a: [] })
    else if (out.length && b.kind === 'p') out.at(-1).a.push(plain(b.text))
  }
  return out.map((x) => ({ q: x.q, a: x.a.join(' ') }))
}
