// THE SPOILED TWIN OF A CHECK (step 12): the same test file in a process of its own, where one line of one module is another one. A check that stays green there sees nothing. No file is written.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const SPOILED = process.argv.includes('--only')
/** @param {string} test `import.meta.url` of the test @param {string} only the check, by its name @param {[string, string, string]} how the end of the module's address, what stands there, what stands instead @param {RegExp} says what its red says */
export function red(test, only, [file, was, is], says) {
  const hook = `import { registerHooks } from 'node:module'; registerHooks({ load(url, c, next) { const r = next(url, c); if (!url.endsWith(${JSON.stringify(file)})) return r; const s = String(r.source); if (!s.includes(${JSON.stringify(was)})) throw new Error('nothing to spoil'); return { ...r, source: s.replace(${JSON.stringify(was)}, () => ${JSON.stringify(is)}) } } })`
  const r = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, fileURLToPath(test), '--only', only], { encoding: 'utf8', windowsHide: true, timeout: 60_000 }), out = `${r.stdout}${r.stderr}`
  assert.doesNotMatch(out, /nothing to spoil/); assert.notEqual(r.status, 0, `${file}: spoiled, and the check «${only}» is green`); assert.match(out, says)
}
