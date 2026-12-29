// npm run test:mail — every test of the mail at once: each has its own server, port and folder, so they run side by side, as many as there are cores. A failed one prints itself whole; exit 1.
// `npm run test:mail -- <file of the list>` — that one alone. Every test runs in UTC, whatever the zone of the computer; a file over the limit is stopped and says so.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'

const SETS = ['lib/mail/stay-on.test.mjs', 'lib/mail/callers-apart.test.mjs', 'lib/mail/safety.test.mjs', 'lib/mail/left.test.mjs', 'lib/mail/meaning.test.mjs', 'lib/mail/lock.test.mjs', 'lib/mail/inputs.test.mjs', 'lib/mail/cut.test.mjs', 'lib/mail/store.test.mjs', 'lib/mail/names.test.mjs', 'lib/mail/move.test.mjs', 'lib/mail/tell.test.mjs', 'lib/mail/letters.test.mjs', 'lib/mail/sweep.test.mjs', 'lib/mail/bench.test.mjs', 'app/api/mailbox/mailbox.test.mjs', 'app/api/mail-day/mail-day.test.mjs', 'app/api/mail-letter/mail-letter.test.mjs', 'app/api/mail-find/mail-find.test.mjs', 'app/api/mail-ask/mail-ask.test.mjs', 'app/api/mail-draft/mail-draft.test.mjs', 'app/api/mail-rules/mail-rules.test.mjs', 'app/api/mail-group/mail-group.test.mjs', 'lib/mail/read.test.mjs', 'lib/mail/sort.test.mjs', 'lib/mail/trial.test.mjs', 'lib/mail/fit.test.mjs', 'lib/mail/labels.test.mjs', 'lib/mail/offers.test.mjs', 'lib/mail/word.test.mjs', 'lib/mail/group-word.test.mjs', 'lib/mail/send.test.mjs', 'lib/mail/contract.test.mjs', 'lib/mail/whole.test.mjs', 'app/[lang]/(publicLayer)/_libs/guide.test.mjs']
const LIMIT = 900, one = process.argv[2]
if (one && !SETS.includes(one)) { console.error(`===TEST_MAIL_FAILED=== not in the list: ${one}`); process.exit(1) }
const run = (file) => new Promise((ok) => {
  let out = '', stopped = false
  const child = spawn(process.execPath, [file], { windowsHide: true, env: { ...process.env, TZ: 'UTC' } }), timer = setTimeout(() => { stopped = true; child.kill('SIGKILL') }, LIMIT * 1000)
  child.stdout.on('data', (d) => { out += d }); child.stderr.on('data', (d) => { out += d })
  child.on('close', (code) => { clearTimeout(timer); ok({ file, code, out, stopped }) })
})
const left = one ? [one] : [...SETS], all = []
await Promise.all(Array.from({ length: Math.max(2, availableParallelism()) }, async () => { for (let f; (f = left.shift());) all.push(await run(f)) }))
all.sort((a, b) => SETS.indexOf(a.file) - SETS.indexOf(b.file))
const bad = all.filter((r) => r.code !== 0)
for (const r of all) console.log(r.code === 0 ? `ok   ${r.file}: ${(r.out.match(/^ok /gm) ?? []).length || 1} checks` : `FAIL ${r.file}${r.stopped ? `: stopped after ${LIMIT} s` : ''}\n${r.out}`)
console.log(bad.length ? `===TEST_MAIL_FAILED=== ${bad.length}` : '===TEST_MAIL_OK===')
process.exit(bad.length ? 1 : 0)
