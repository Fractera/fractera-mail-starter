// npm run guide:structure [-- --check] — THE TWO PAGES ABOUT THE CODE, WRITTEN FROM THE CODE. «App structure»: the path of a letter, the doors, the pages, the folders, the modules, the tables.
// «The skill»: the laws of section 11 of CLAUDE.md, the skills of the A2A card, the doors field by field (lib/mail/DOORS.md). What code cannot say of itself — the sentence of a folder, the chapter of a
// module — lies in `_data/guide/structure.json`. `--check` (a part of prebuild) is red when a page says anything else than the code; the cure is the same command without it.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TABLES } from '../lib/mail/schema.mjs'

const ROOT = join(import.meta.dirname, '..'), LAYER = 'app/[lang]/(publicLayer)', HOME = 'under-the-hood', CHECK = process.argv.includes('--check')
const text = (f) => readFileSync(join(ROOT, f), 'utf8').replaceAll('\r\n', '\n'), json = (f) => JSON.parse(text(f))
const told = json(`${LAYER}/_data/guide/structure.json`), site = json(`${LAYER}/_data/guide/site.json`), pkg = json('package.json')
const unknown = []

/** A file on GitHub. The reader of a page takes an address without brackets and parentheses. */
const to = (file, label = file) => `[${label}](${site.code.href}/blob/main/${file.split('/').map((x) => encodeURIComponent(x).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)).join('/')})`

/** Our own papers in the words of a visitor: the numbers of steps and screens, the lock sign and the Russian words are ours alone. */
function plain(t) {
  let s = t
  for (const [ru, en] of Object.entries(told.words)) s = s.replaceAll(ru, en)
  s = s.replace(/🔒\s*/gu, '').replace(/\s*\((?=[^()]*\b(?:steps?|screens?|the mends|the agreed|draft of core)\b)[^()]*\)/g, '').replaceAll('«', '“').replaceAll('»', '”')
  return s.replace(/\s+/g, ' ').replace(/\|/g, '/').trim()
}
const NAMES = { GMAIL: 'Gmail', SMTP: 'SMTP', IMAP: 'IMAP' }
/** «EVERY TEN MINUTES. The clock…» → «Every ten minutes. The clock…» */
function sentence(t) {
  const words = t.split(' '), to = words.findIndex((w, i) => /[a-z]/.test(w) || (i > 0 && /[.:!?]$/.test(words[i - 1]))), n = to < 0 ? words.length : to
  const s = [...words.slice(0, n).map((w) => NAMES[w.replace(/[^A-Z]/g, '')] ? w.replace(/[A-Z]+/, NAMES[w.replace(/[^A-Z]/g, '')]) : w.toLowerCase()), ...words.slice(n)].join(' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
/** What a file says of itself on top: its first sentences, at most `max` signs, none with a Russian word left in it. */
function head(file, max = 230) {
  const lines = []
  for (const l of text(file).split('\n')) { if (!l.startsWith('//')) break; lines.push(l.replace(/^\/\/ ?/, '')) }
  let out = ''
  for (const x of plain(lines.join(' ')).split(/(?<=[.!?])\s+(?=[A-Z“`])/)) { if (/[А-Яа-яЁё]|\bstep \d/.test(x)) continue; if (out && out.length + x.length > max) break; out += (out ? ' ' : '') + x }
  return sentence(out).replace(/[:;,]$/, '.')
}
const table = (heads, rows) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')

// ---- the doors: a folder of app/api with a route.ts; its first line `// @api` says what it does
const routes = readdirSync(join(ROOT, 'app/api'), { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => /(^|\/)route\.ts$/.test(f)).sort().map((f) => {
  const src = text(`app/api/${f}`), verbs = [...src.matchAll(/export (?:async function|const|function) (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1])
  return { address: `/api/${f.replace(/\/?route\.ts$/, '')}`.replace(/\[\.\.\.(\w+)\]/g, ':$1*').replace(/\[(\w+)\]/g, ':$1'), file: `app/api/${f}`, verbs: verbs.length ? verbs : ['GET'], says: sentence(plain(/^\/\/ @api (.+)$/m.exec(src)?.[1] ?? '')) }
})
const ofMail = routes.filter((r) => /^\/api\/(mail|contract|jobs)/.test(r.address)), others = routes.filter((r) => !ofMail.includes(r))
const doorTable = (list) => table(['Door', 'What it does'], list.map((r) => [`${r.verbs.join(', ')} ${to(r.file, r.address)}`, `${r.says}.`]))

// ---- the modules of lib/mail, by the chapters of structure.json
const modules = readdirSync(join(ROOT, 'lib/mail')).filter((f) => f.endsWith('.mjs') && !/\.test(-[a-z]+)?\.mjs$/.test(f)).map((f) => f.slice(0, -4)).sort()
const inChapter = new Set(told.chapters.flatMap((c) => c.files)), chapters = [...told.chapters.map((c) => ({ title: c.title, files: c.files.filter((f) => modules.includes(f)) })), { title: 'More', files: modules.filter((f) => !inChapter.has(f)) }].filter((c) => c.files.length)
for (const f of modules.filter((x) => !inChapter.has(x))) unknown.push(`lib/mail/${f}.mjs has no chapter`)
for (const l of told.path) for (const [, f] of l.matchAll(/`([\w-]+)\.mjs`/g)) if (!modules.includes(f)) throw new Error(`structure.json, the path of a letter: lib/mail has no ${f}.mjs`)
for (const t of TABLES.filter((x) => !told.tables[x])) unknown.push(`the table ${t} has no sentence`)
const stands = (o) => Object.entries(o).filter(([f]) => existsSync(join(ROOT, f)))
const guidePages = json(`${LAYER}/_data/guide/tree.json`).reduce((n, s) => n + 1 + (s.groups ?? [{ pages: s.pages }]).reduce((k, g) => k + g.pages.length, 0), 0)

const structure = () => [
  `Fractera Mail is one Next.js app in one folder: a server with its own port, its own data and its own agent. This page is put together by a script from [the repository](${site.code.href}), so it says what the code says.`,
  '> "Show me how a letter travels through the code"',
  '## In numbers',
  table(['What', 'How many'], [['Pages of this guide', guidePages + 1], ['Doors of the mail', ofMail.length], ['Doors every element of a node has', others.length], ['Modules in `lib/mail`', modules.length], ['Tables of its own', TABLES.length], ['Checks before every build', pkg.scripts.prebuild.split(' && ').length], ['Next.js and React', `${pkg.dependencies.next} and ${pkg.dependencies.react}`], ['Licence', 'MIT']]),
  '## The path of one letter',
  'All these files lie in `lib/mail`. A step that fails stops there: the letter waits for the next look.',
  told.path.map((x, i) => `${i + 1}. ${x}`).join('\n'),
  '## The doors of the mail',
  `A door is a folder of \`app/api\` with a \`route.ts\`. Whoever calls is known by its key, so each element of a node sees its own mailbox and no other. The fields of every door are on [the page of the skill](/${HOME}/the-skill).`,
  doorTable(ofMail),
  '## The doors every element has',
  'These come with the template every element of a node is made from: sign-in, settings, pictures, the menu, the talk between agents.',
  doorTable(others),
  '## The pages',
  'The screens you see in Telegram belong to the element that calls the mail. The mail itself shows only these.',
  table(['Address', 'Who opens it', 'What is there'], told.routes.map(([a, who, what]) => [a.split(', ').map((x) => `\`${x}\``).join(', '), who, what.replace('{under}', guidePages)])),
  '## The folders',
  table(['Folder', 'What lies there'], stands(told.folders).map(([f, x]) => [`\`${f}\``, x])),
  '## The files beside them',
  table(['File', 'What it is for'], stands(told.files).map(([f, x]) => [to(f), x])),
  '## Inside lib/mail',
  'Every module begins with a comment that says what it does. These are the first words of each.',
  ...chapters.flatMap((c) => [`### ${c.title}`, table(['File', 'What it does'], c.files.map((f) => [to(`lib/mail/${f}.mjs`, `${f}.mjs`), head(`lib/mail/${f}.mjs`)]))]),
  '## What it remembers',
  `The text of a letter has no column anywhere: it stays in your mailbox, and the password stays in the vault of the node. The tables are described in ${to('lib/mail/schema.mjs', 'schema.mjs')}.`,
  table(['Table', 'One row is'], TABLES.map((t) => [`\`${t}\``, told.tables[t] ?? 'Described in the schema.'])),
]

// ---- the skill: section 11 of CLAUDE.md, the card, DOORS.md
function section(name) {
  const all = text('CLAUDE.md'), from = all.indexOf(`### ${name}\n`)
  if (from < 0) throw new Error(`CLAUDE.md has no «### ${name}»`)
  const items = []
  for (const l of all.slice(from).split('\n').slice(1)) { if (/^#{2,3} /.test(l)) break; if (l.startsWith('- ')) items.push(l.slice(2)); else if (l.startsWith('  ') && items.length) items[items.length - 1] += ` ${l.trim()}` }
  return items.map(plain)
}
function doorsByField() {
  const out = [], names = new Set()
  let para = [], rows = null, screen = false
  const close = () => { if (para.length) out.push(plain(para.join(' '))); if (rows) out.push([rows[0], `|${'---|'.repeat(rows[0].split(' | ').length)}`, ...rows.slice(1)].join('\n')); para = []; rows = null }
  for (const l of text('lib/mail/DOORS.md').split('\n').slice(2)) {
    if (l.startsWith('### ')) {
      close()
      const [call, ...rest] = l.slice(4).split(' — '), more = rest.join(' — '), word = /`([\w-]+)`/.exec(more)?.[1] ?? /id: "(\w+)"/.exec(call)?.[1]
      let name = call.replace(/ with .*$/, '').replace(/[?`].*$/, '').trim()
      if (names.has(name) && word) name = `${name}: ${word}`
      names.add(name)
      out.push(`### ${name}`)
      if (more) out.push(plain(`${/[?]/.test(call) ? `\`${call.replaceAll('`', '')}\`. ` : ''}${more.charAt(0).toUpperCase()}${more.slice(1)}.`))
    } else if (l.startsWith('|')) {
      const cells = l.trim().replace(/^\||\|$/g, '').split('|').map((c) => plain(c))
      if (!rows) { if (para.length) { out.push(plain(para.join(' '))); para = [] } screen = cells.at(-1) === 'Screen'; rows = [`| ${(screen ? cells.slice(0, -1) : cells).join(' | ')} |`] }
      else if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(`| ${(screen ? cells.slice(0, -1) : cells).map((c) => c || '–').join(' | ')} |`)
    } else if (!l.trim()) close()
    else if (told.leave.some((x) => l.includes(x))) continue
    else { if (rows) close(); para.push(l) }
  }
  close()
  return out
}
const card = () => json('OWN-SERVICE-PROPS/A2A-CARD.json').skills.filter((s) => /\/api\/(mail|contract|jobs)/.test(s.description)).map((s) => {
  const [says, door = ''] = s.description.split('. Not over A2A: an HTTP door — ')
  return [`\`${s.id}\``, `${sentence(plain(says))}.`, [...door.matchAll(/((?:[A-Z]+(?:, | and | ))+)(\/api\/[\w/:-]+)/g)].map((m) => `\`${m[1].trim()} ${m[2]}\``).join(', '), `“${plain(s.examples?.[0] ?? '').replace(/[“”]/g, '’')}”`]
})
const skill = () => [
  `This is what an agent reads before it works with your mail, whole and as it lies in [the repository](${site.code.href}): the laws in ${to('CLAUDE.md')}, the skills in ${to('OWN-SERVICE-PROPS/A2A-CARD.json', 'A2A-CARD.json')}, the doors in ${to('lib/mail/DOORS.md', 'DOORS.md')}. A script puts them on this page, so a change of the code changes the page.`,
  '> "Read the skill of the mail and tell me what you may do with my letters"',
  `Your own agent can read the same text without the design: [the page as Markdown](/${HOME}/the-skill/index.md).`,
  '## What it is for',
  section('From the core').map((x) => `- ${x}`).join('\n'),
  '## The laws it keeps',
  'The agent that builds the mail reads these lines at the start of every session. Code holds them, and `check-mail-lock`, `check-mail-store` and `check-callers` stop a build that breaks theirs.',
  section('The laws of this element').map((x) => `- ${x}`).join('\n'),
  '## What it can do',
  'Other agents of the node find these skills in the A2A card. A call goes through a door on the same computer. A question, a draft of a reply and a new rule ask a model; the rest is code.',
  table(['Skill', 'What it does', 'Door', 'In your words'], card()),
  '## The doors, field by field',
  'Times are unix seconds. Every answer also has `ok`. Words such as `title`, `why`, `line` and `note` come in the language named by `lang`.',
  ...doorsByField(),
]

// ---- a page is written again only when its text has changed, so the date on it is the day of a change
const PAGES = [
  { path: `${HOME}/app-structure`, next: `${HOME}/the-skill, stay-in-control/who-sees-email, connect-gmail`, title: 'App Structure: Next.js Routes, API Doors and Files', h1: 'App structure: routes, doors and files',
    description: 'How the self-hosted mail is built: the path of one letter, every page and API door, the folders, each module of lib/mail and the tables it keeps.', body: structure },
  { path: `${HOME}/the-skill`, next: `${HOME}/app-structure, stay-in-control/what-it-never-does, stay-in-control/passwords-and-codes`, title: 'Claude Code Skill for Gmail: Laws, Doors and Fields', h1: 'The skill an agent reads before it opens your mail',
    description: 'The whole skill in the open: the laws an agent keeps with your letters, what it can do, and every door of the mail with its fields, straight from the code.', body: skill },
]
const bodyOf = (t) => t.replace(/^---\n[^]*?\n---\n/, ''), sum = (t) => createHash('sha256').update(t).digest('hex')
let red = 0
for (const p of PAGES) {
  const file = `${LAYER}/_pages/${p.path}/page.md`, old = existsSync(join(ROOT, file)) ? text(file) : '', day = /^updated: (\S+)$/m.exec(old)?.[1]
  const make = (d) => `---\ntitle: ${p.title}\nh1: ${p.h1}\ndescription: ${p.description}\nstatus: open\nupdated: ${d}\nnext: ${p.next}\n---\n\n${p.body().join('\n\n')}\n`
  const same = old && make(day) === old
  if (CHECK) { if (!same) { red++; console.error(`❌ ${p.path} says something else than the code. The cure: npm run guide:structure`) } continue }
  const now = same ? old : make(new Date().toISOString().slice(0, 10))
  writeFileSync(join(ROOT, file), now)
  const sums = json(`${LAYER}/_data/guide/texts.json`); sums[p.path] = sum(now); writeFileSync(join(ROOT, `${LAYER}/_data/guide/texts.json`), `${JSON.stringify(sums, null, 2)}\n`)
  console.log(`${same ? 'the same' : 'written'}: ${p.path}, ${bodyOf(now).length} signs`)
}
for (const u of unknown) console.log(`⚠ ${u}: name it in _data/guide/structure.json`)
if (red) process.exit(1)
console.log('===GUIDE_STRUCTURE_OK===')
