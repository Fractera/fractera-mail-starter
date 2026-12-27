// npm run check:mail-store — THE BASE OF THE MAIL HAS ONE WRITER (step 10.1): `lib/mail/store.mjs`, its tables in `lib/mail/schema.mjs`. Any other file of `lib/`, `app/` or `scripts/` that names a table of the mail or its door
// `/db/migrate` for the mail is refused: a second writer would write a whole row over another's column. `--spoil` — the negative: a made-up tree with such a file must be refused.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { TABLES } from '../lib/mail/schema.mjs'

const OWN = new Set(['lib/mail/store.mjs', 'lib/mail/schema.mjs', 'scripts/check-mail-store.mjs']), SKIP = new Set(['node_modules', '.next', '.git']), NAMED = new RegExp(`\\b(?:${TABLES.join('|')})\\b`)
function* files(dir) { for (const n of readdirSync(dir)) { if (SKIP.has(n)) continue; const p = join(dir, n); if (statSync(p).isDirectory()) yield* files(p); else if (/\.(?:mjs|cjs|js|ts|tsx)$/.test(n) && !/\.test(?:-[a-z]+)?\.mjs$/.test(n)) yield p } }
export function found(root) {
  const out = []
  for (const top of ['lib', 'app', 'scripts']) {
    let list = []
    try { list = [...files(join(root, top))] } catch { continue }
    for (const f of list) {
      const name = relative(root, f).split(sep).join('/')
      if (OWN.has(name)) continue
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (!/^\s*(?:\/\/|\*|\/\*)/.test(l) && (NAMED.test(l) || (name.startsWith('lib/mail/') && l.includes('/db/migrate')))) out.push(`${name}:${i + 1}`) })
    }
  }
  return out
}
if (process.argv.includes('--spoil')) {
  const root = mkdtempSync(join(tmpdir(), 'mail-store-'))
  mkdirSync(join(root, 'lib', 'mail'), { recursive: true }); mkdirSync(join(root, 'app', 'api', 'x'), { recursive: true })
  writeFileSync(join(root, 'lib/mail/store.mjs'), "run('DELETE FROM mail_letters')\n"); writeFileSync(join(root, 'lib/mail/second.mjs'), "// mail_letters in a comment is no writer\nrun('UPDATE mail_letters SET gist = 1')\n"); writeFileSync(join(root, 'app/api/x/x.mjs'), "run('SELECT * FROM mail_talks')\n")
  const got = found(root).sort().join(' ')
  rmSync(root, { recursive: true, force: true })
  const ok = got === 'app/api/x/x.mjs:1 lib/mail/second.mjs:2'
  console.log(ok ? '===CHECK_MAIL_STORE_SPOIL_OK=== a second writer is refused' : `===CHECK_MAIL_STORE_SPOIL_FAILED=== ${got}`)
  process.exit(ok ? 0 : 1)
}
const bad = found(process.cwd())
for (const x of bad) console.log(`${x} names a table of the mail: only lib/mail/store.mjs reads and writes them`)
console.log(bad.length ? `===CHECK_MAIL_STORE_FAILED=== ${bad.length}` : '===CHECK_MAIL_STORE_OK===')
process.exit(bad.length ? 1 : 0)
