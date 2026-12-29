// The guide for machines, made of the very parts the pages are made of: the Markdown twin of a page, llms.txt, llms-full.txt. By the sample of fractera.ai.
import { describe, figure, PICTURE } from './guide-load.mjs'

const full = (s, text) => text.replace(/\]\((\/[^)]*)\)/g, (_, a) => `](${s.url(a.slice(1))})`)
const link = (s, p) => `[${p.menu}](${s.url(p.path)})`
/** The words of a starter: whole for the front page and the two texts, the note for any other page. */
const own = (s, t) => `${t} [${s.own.link}](${s.url()}#${s.own.at})`
const starter = (s) => own(s, `**${s.own.title}.** ${s.own.text}`), note = (s) => own(s, s.own.note)
const last = (s) => s.pages.map((p) => p.meta.updated).sort().at(-1)
const picture = (s, n) => s.url(PICTURE.screen(n).slice(1))

function part(s, p, b) {
  if (b.kind === 'p') return full(s, b.text)
  if (b.kind === 'h2') return `## ${b.text}`
  if (b.kind === 'h3') return `### ${b.text}`
  if (b.kind === 'say') return `What a person says:\n${b.items.map((x) => `- "${x}"`).join('\n')}`
  if (b.kind === 'list') return b.items.map((x) => `- ${full(s, x)}`).join('\n')
  if (b.kind === 'steps') return b.items.map((x, i) => `${i + 1}. ${full(s, x)}`).join('\n')
  if (b.kind === 'table') return [`| ${b.head.join(' | ')} |`, `|${b.head.map(() => '---').join('|')}|`, ...b.rows.map((r) => `| ${r.map((x) => full(s, x)).join(' | ')} |`)].join('\n')
  if (b.kind === 'screens') return b.names.map((n) => { const x = s.screens[n]; return `![${x.alt}](${picture(s, n)})\nSeen, by the numbers on the picture: ${x.notes.map((k, i) => `${i + 1}. ${k.name}. ${k.text}`).join(' ')}\nQuestion: ${x.question}\nAnswer: ${x.answer}\nEverything on this screen, from top to bottom: ${figure(x)}` }).join('\n\n')
  if (b.kind === 'pages') return (p.path ? p.kids : s.sections).map((k) => `- ${link(s, k)}: ${describe(k)}`).join('\n')
  throw new Error(`no text for ${b.kind}`)
}
const body = (s, p, down = '') => p.parts.map((b) => part(s, p, b)).join('\n\n').replace(/^(#{2,3}) /gm, `${down}$1 `)

export const twin = (s, p) => `# ${p.meta.h1}\n\nPage: ${s.url(p.path)}\nUpdated: ${p.meta.updated}\n\n${p.path ? '' : `> ${starter(s)}\n\n`}${body(s, p)}\n\n${p.path ? `> ${note(s)}\n\n` : ''}${p.next.length ? `Read next: ${p.next.map((x) => link(s, x)).join(' · ')}\n\n` : ''}The starter: ${s.starter.href}\n`

const pictures = (s) => s.pages.flatMap((p) => p.parts.flatMap((b) => (b.kind === 'screens' ? b.names : [])))
const index = (s) => s.sections.map((x) => `### ${x.menu}\n\n- ${link(s, x)}: ${describe(x)}\n${x.kids.map((k) => `- ${link(s, k)}: ${describe(k)}`).join('\n')}`).join('\n\n')

export const llms = (s) => `# ${s.site}\n\n> A step-by-step guide to ${s.brand}. ${s.summary}\n\n${starter(s)}\n\nUpdated: ${last(s)}\nFull text of every page, with the question each picture answers, a description of everything on it and its address, for an agent that helps a person: ${s.url('llms-full.txt')}\nThe starter: ${s.starter.href}\nThe code: ${s.code.href}\n\n## Pages\n\n${index(s)}\n`

export function llmsFull(s) {
  return `# ${s.site}\n\n> A step-by-step guide to ${s.brand}. ${s.summary}\n\n${starter(s)}\n\n${note(s)}\n\nThis file holds the whole site ${s.url()} as facts for an agent that helps a person. Every page has its address; every picture has a permanent address that opens without signing in, is described from top to bottom with the words on it, and answers a question. Last change: ${last(s)}. Pages: ${s.pages.length}. Pictures: ${pictures(s).length}.\n\n## Contents\n\n${index(s)}\n\n${s.pages.map((p) => `---\n\n## ${p.meta.h1}\n\nPage: ${s.url(p.path)}\nUpdated: ${p.meta.updated}\n\n${body(s, p, '#')}`).join('\n\n')}\n\n---\n\n## Every picture by address\n\n${pictures(s).map((n) => `- ${picture(s, n)} : ${s.screens[n].alt}`).join('\n')}\n`
}
