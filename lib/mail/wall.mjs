// THE CLOCK ON THE PERSON'S WALL (steps 3.1, 4.4): a day, an hour and the moment of the digest in a zone. Pure: no box, no card.
import { QUARTER } from './threads.mjs'

const clocks = new Map()
const clockOf = (zone) => { if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })); return clocks.get(zone) }
/** @returns {{ day: string, hour: string }} «2026-12-26» and «11:48» on the clock of this zone */
export function timeIn(at, zone) { const p = Object.fromEntries(clockOf(zone).formatToParts(at * 1000).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, hour: `${p.hour}:${p.minute}` } }
export const isZone = (zone) => { try { return typeof zone === 'string' && Boolean(clockOf(zone)) } catch { return false } }
export const isDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().startsWith(day)
export const dayAfter = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
/** The first second of the day there. By quarters: every zone stands at a whole number of them, and a midnight that a change of the clock swallows is passed over. */
export function dayStartIn(day, zone) { let at = Date.parse(`${day}T00:00:00Z`) / 1000 - 15 * 3600; while (timeIn(at, zone).day < day) at += QUARTER; return at }
/** The second when the clock there shows «08:00» on this day. An hour that a change of the clock swallows gives the moment beside it. */
export function momentIn(day, hour, zone) {
  const min = (x) => { const [h, m] = x.split(':').map(Number); return h * 60 + m }
  const at = dayStartIn(day, zone) + min(hour) * 60, there = timeIn(at, zone)
  return there.day === day ? at + (min(hour) - min(there.hour)) * 60 : at
}

/** How late a digest may come: the computer slept. */
export const LATE = 4 * 3600
/**
 * The digest whose hour has come and that was not said, or null (step 4.4). One that began yesterday late in the evening keeps its own day. An hour that was set after it had passed, or a first pass that
 * ended after it, begins with the next day. @param {{ zone: string, digest: { on: boolean, at: string }, since: number, said?: { day: string, tries?: number, end?: true } }} o
 * @returns {{ day: string, to: number } | null}
 */
export function digestDue({ zone, digest, since, said }, at) {
  if (!digest.on) return null
  const today = timeIn(at, zone).day, day = [today, timeIn(dayStartIn(today, zone) - 1, zone).day].find((d) => momentIn(d, digest.at, zone) <= at), to = momentIn(day, digest.at, zone)
  if (at - to > LATE || since > to || (said && (said.day > day || (said.day === day && (said.end || (said.tries ?? 0) >= 2))))) return null
  return { day, to }
}
/** The next moment of the digest after `at`. */
export function digestNext({ zone, digest }, at) {
  if (!digest.on) return null
  const today = timeIn(at, zone).day, to = momentIn(today, digest.at, zone)
  return to > at ? to : momentIn(dayAfter(today), digest.at, zone)
}
