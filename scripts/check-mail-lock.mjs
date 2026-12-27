// npm run check:mail-lock — ONE DOOR TO A MODEL, AND NO LETTER PAST THE LOCK (step 9.2). `lib/mail/think.mjs` alone calls the core's door of thoughts and asks the lock about every letter; the words of a letter are fetched in `lib/mail/read.mjs` alone
// and leave it by `locked`; a subject alone is asked for there and in `lib/mail/talk.mjs`. A second place of any of these is refused. `--spoil` — the negative: a made-up tree with one breach of each kind must be refused, each by its line.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'

const SKIP = new Set(['node_modules', '.next', '.git']), THINK = 'lib/mail/think.mjs', READ = 'lib/mail/read.mjs', TALK = 'lib/mail/talk.mjs', LOCK = 'lib/mail/lock.mjs', SELF = 'scripts/check-mail-lock.mjs'
/** What may stand where, and what is said of it anywhere else. */
const LAWS = [
  { re: /agents\/decide/, at: [THINK], why: 'calls the model past the one door: think({ letters, build }) of lib/mail/think.mjs' },
  { re: /\.download(?:Many)?\(|\bbodyParts\s*:|\bsource\s*:\s*(?:true|\{)/, at: [READ], why: 'fetches the words of a letter: only lib/mail/read.mjs does, and gives them locked' },
  { re: /\benvelope\s*:\s*true/, at: [READ, TALK], why: 'asks for a subject: only lib/mail/read.mjs and talk.mjs do, and lock it' },
  { re: /new WeakSet\(/, at: [LOCK], only: /^lib\/mail\//, why: 'makes a mark of its own: the lock alone marks a letter' },
]
/** What these files must do themselves: the mark is asked, the letter is locked. */
const MUST = [[THINK, /letters\.every\(isLocked\)/, 'does not ask for the mark of the lock'], [READ, /out\.set\(m\.uid, locked\(/, 'gives a letter that is not locked'], [TALK, /subject: asWritten\(/, 'gives a subject that is not locked']]
function* files(dir) { for (const n of readdirSync(dir)) { if (SKIP.has(n)) continue; const p = join(dir, n); if (statSync(p).isDirectory()) yield* files(p); else if (/\.(?:mjs|cjs|js|ts|tsx)$/.test(n) && !/\.test(?:-[a-z]+)?\.mjs$/.test(n)) yield p } }
const code = (l) => !/^\s*(?:\/\/|\*|\/\*)/.test(l)
export function found(root) {
  const out = []
  for (const top of ['lib', 'app', 'scripts', '_tools', 'components']) {
    let list = []
    try { list = [...files(join(root, top))] } catch { continue }
    for (const f of list) {
      const name = relative(root, f).split(sep).join('/')
      if (name === SELF) continue
      const lines = readFileSync(f, 'utf8').split('\n')
      lines.forEach((l, i) => { if (code(l)) for (const x of LAWS) if (x.re.test(l) && !x.at.includes(name) && (!x.only || x.only.test(name))) out.push({ at: `${name}:${i + 1}`, why: x.why }) })
      if (name === THINK && lines.some((l) => code(l) && /export (?:async )?function decide|export \{[^}]*decide/.test(l))) out.push({ at: name, why: 'lets others call the door without the lock' })
      // every way out of the reader, not one of them
      if (name === READ) lines.forEach((l, i) => { if (/out\.set\(m\.uid, (?!locked\(|\{ who: l\.from\.name)/.test(l)) out.push({ at: `${name}:${i + 1}`, why: 'gives a letter that is not locked' }) })
    }
  }
  for (const [name, re, why] of MUST) { let s = null; try { s = readFileSync(join(root, name), 'utf8').split('\n').filter(code).join('\n') } catch {} if (s === null || !re.test(s)) out.push({ at: name, why }) }
  return out
}
if (process.argv.includes('--spoil')) {
  const root = mkdtempSync(join(tmpdir(), 'mail-lock-')), put = (name, text) => { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), text) }
  const good = { [THINK]: "fetch('/api/agents/decide')\nif (!letters.every(isLocked)) throw 1\n", [READ]: "client.download(1)\nfetchAll({ envelope: true })\nout.set(m.uid, locked({}))\n", [TALK]: 'fetchAll({ envelope: true })\nx = { subject: asWritten(s) }\n', [LOCK]: 'const L = new WeakSet()\n' }
  for (const [n, t] of Object.entries(good)) put(n, t)
  const clean = found(root).length
  put('app/api/x/x.mjs', "// agents/decide in a comment calls nobody\nfetch(`${core}/api/agents/decide`)\n"); put('lib/mail/second.mjs', 'await client.download(1)\nfetchAll({ envelope: true })\nconst M = new WeakSet()\nfetchOne(1, { source: true })\n')
  put(THINK, "fetch('/api/agents/decide')\nexport async function decide() {}\n"); put(READ, 'client.download(1)\nout.set(m.uid, { ...face, ...words })\n'); put(TALK, 'x = { subject: m.envelope.subject }\n')
  const got = found(root).map((x) => x.at).sort().join(' ')
  rmSync(root, { recursive: true, force: true })
  const want = `app/api/x/x.mjs:2 ${READ} ${READ}:2 lib/mail/second.mjs:1 lib/mail/second.mjs:2 lib/mail/second.mjs:3 lib/mail/second.mjs:4 ${TALK} ${THINK} ${THINK}`, ok = clean === 0 && got === want
  console.log(ok ? '===CHECK_MAIL_LOCK_SPOIL_OK=== a second door, a letter without the lock and a mark of one\'s own are refused' : `===CHECK_MAIL_LOCK_SPOIL_FAILED=== clean ${clean}; ${got}`)
  process.exit(ok ? 0 : 1)
}
const bad = found(process.cwd())
for (const x of bad) console.log(`${x.at} ${x.why}`)
console.log(bad.length ? `===CHECK_MAIL_LOCK_FAILED=== ${bad.length}` : '===CHECK_MAIL_LOCK_OK===')
process.exit(bad.length ? 1 : 0)
