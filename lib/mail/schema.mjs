// THE TABLES OF THE MAIL (step 10.1; the agreed plan, section 2) in this element's own base of the node's data layer. `store.mjs` alone reads and writes them (`check:mail-store`). 🔒 No word of a letter has a column:
// the text and the files stay in the person's mailbox; the password stays in the vault. The key of a letter is caller + box + number, so a letter told twice is one row.
// An empty column is a debt: `sorted_at` — a letter nobody sorted, `told_at` — one its caller was not told of.
export const SCHEMA = [
  // `account` — what the person named and their switches, `look` — how far the reading is, `hold` — nothing is read while it stands (a new box is born without it, one that came from a file stands on it till its trial ends), `held_by`, `held_to` — which server looks now
  `CREATE TABLE IF NOT EXISTS mail_boxes (caller TEXT NOT NULL, box TEXT NOT NULL, address TEXT NOT NULL, live INTEGER NOT NULL DEFAULT 1, hold INTEGER NOT NULL DEFAULT 1, account TEXT NOT NULL, look TEXT NOT NULL DEFAULT '{}',
    labels TEXT, offers TEXT, held_by TEXT, held_to INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, PRIMARY KEY (caller, box))`,
  // how far a folder is read, and in the same row the count of the closed letters: they have no row, so no key would keep a repeat from counting them twice
  `CREATE TABLE IF NOT EXISTS mail_marks (caller TEXT NOT NULL, box TEXT NOT NULL, folder TEXT NOT NULL, v TEXT NOT NULL, last INTEGER NOT NULL, shut TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (caller, box, folder))`,
  // `mid` — a hash of the letter's own Message-ID, `head` — what the header says (letter, notice, mailing, auto), `kind` — what the entry says (letter, junk, access), `language` — of the letter itself, `steps` — the field `case`, `offer` — what is kept of a mailing,
  // `answers` — the job and the address whose letter it answers, `guess` — whose matter it may be, until it is told; `tries`, `tried_at` — in how many looks the router was silent of it, and when last; `refused_at` — when its caller refused it last: told again in a day; `vector_at` — when its vector was made, 0 — it is on its way;
  // `left_at` — the person threw it out (left.mjs): the row goes at once, or when the caller has heard that its urgent word is over
  `CREATE TABLE IF NOT EXISTS mail_letters (caller TEXT NOT NULL, box TEXT NOT NULL, letter TEXT NOT NULL, thread TEXT NOT NULL, mid TEXT NOT NULL, folder TEXT NOT NULL, uid INTEGER NOT NULL, head TEXT NOT NULL, mine INTEGER NOT NULL DEFAULT 0,
    spam INTEGER NOT NULL DEFAULT 0, re INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, got_at INTEGER NOT NULL, address TEXT, who TEXT, firm TEXT, sent_to TEXT NOT NULL DEFAULT '[]', proven INTEGER, links INTEGER, files TEXT NOT NULL DEFAULT '[]',
    kind TEXT, language TEXT, about TEXT, gist TEXT, term TEXT, amount TEXT, sum REAL, currency TEXT, place TEXT, numbers TEXT NOT NULL DEFAULT '[]', topic TEXT, state TEXT, request INTEGER, urgent INTEGER, steps INTEGER, sure INTEGER, offer TEXT, job TEXT, answers TEXT,
    label TEXT, seen_at INTEGER, said TEXT NOT NULL DEFAULT '[]', guess TEXT, tries INTEGER, tried_at INTEGER, sorted_at INTEGER, told_at INTEGER, refused_at INTEGER, vector_at INTEGER, left_at INTEGER, PRIMARY KEY (caller, box, letter))`,
  'CREATE INDEX IF NOT EXISTS mail_letters_thread ON mail_letters (caller, box, thread, at)',
  'CREATE INDEX IF NOT EXISTS mail_letters_at ON mail_letters (caller, box, at)',
  'CREATE INDEX IF NOT EXISTS mail_letters_address ON mail_letters (caller, box, address, at)',
  'CREATE INDEX IF NOT EXISTS mail_letters_mid ON mail_letters (caller, box, mid)',
  'CREATE INDEX IF NOT EXISTS mail_letters_unsorted ON mail_letters (caller, box, at) WHERE sorted_at IS NULL',
  'CREATE INDEX IF NOT EXISTS mail_letters_untold ON mail_letters (caller, box, at) WHERE told_at IS NULL',
  // `last` — the letter whose words the card shows (none sorted yet — empty), `fixed` — the person's own word, `word` — what was said to the person of it, `refs` — the letters it names, outside Gmail
  `CREATE TABLE IF NOT EXISTS mail_talks (caller TEXT NOT NULL, box TEXT NOT NULL, thread TEXT NOT NULL, subject TEXT, last TEXT NOT NULL, at INTEGER NOT NULL, who TEXT, address TEXT, topic TEXT, state TEXT, by TEXT, sure INTEGER, request INTEGER, urgent INTEGER,
    fixed TEXT, rules TEXT, first TEXT, refs TEXT, marks TEXT, word TEXT, touched INTEGER NOT NULL, PRIMARY KEY (caller, box, thread))`,
  'CREATE INDEX IF NOT EXISTS mail_talks_at ON mail_talks (caller, box, at)',
  // what the person taught stays when the mailbox changes: no box in these three keys. `sort` — sender, topic, ready, own, draft
  'CREATE TABLE IF NOT EXISTS mail_rules (caller TEXT NOT NULL, id TEXT NOT NULL, sort TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, until INTEGER, PRIMARY KEY (caller, id))',
  'CREATE TABLE IF NOT EXISTS mail_closed (caller TEXT NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL, name TEXT, live INTEGER NOT NULL DEFAULT 1, at INTEGER NOT NULL, PRIMARY KEY (caller, id))',
  'CREATE TABLE IF NOT EXISTS mail_asked (caller TEXT NOT NULL, key TEXT NOT NULL, how TEXT NOT NULL, host TEXT, name TEXT, address TEXT, line TEXT, at INTEGER NOT NULL, answered INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (caller, key))',
  // one letter of a job to one address: new, sending, sent, maybe, failed
  'CREATE TABLE IF NOT EXISTS mail_jobs (caller TEXT NOT NULL, box TEXT NOT NULL, job TEXT NOT NULL, address TEXT NOT NULL, name TEXT, mid TEXT NOT NULL, state TEXT NOT NULL, at INTEGER, letter TEXT, thread TEXT, gist TEXT, language TEXT, why TEXT, ended_at INTEGER, PRIMARY KEY (caller, job, address))',
  // the vectors whose letters are gone, till the store of vectors has forgotten them: the names of letters, nothing else
  'CREATE TABLE IF NOT EXISTS mail_gone (letter TEXT NOT NULL PRIMARY KEY, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS mail_jobs_mid ON mail_jobs (caller, box, mid)',
  // the trial of a box on hold (step 9.6): numbers alone, and they outlive its rows and its box. `round` — how many times it was asked for, `picked` — its letters are chosen, `ready_at` — its rows go three days after, `next_at` — not before this hour
  `CREATE TABLE IF NOT EXISTS mail_trials (caller TEXT NOT NULL, box TEXT NOT NULL, state TEXT NOT NULL, round INTEGER NOT NULL DEFAULT 1, picked INTEGER NOT NULL DEFAULT 0, ready_at INTEGER, trouble TEXT, next_at INTEGER, counts TEXT, PRIMARY KEY (caller, box))`,
  // a letter of the trial: `gate`, `done` — the round in which the entry spoke of it, and in which all was said; `part` — where the list shows it (lost, doubtful, access, junk), a living letter has none and no word of it stands here; `wrong` — the person's press, or a lost one
  `CREATE TABLE IF NOT EXISTS mail_trial (caller TEXT NOT NULL, box TEXT NOT NULL, letter TEXT NOT NULL, thread TEXT NOT NULL, folder TEXT NOT NULL, uid INTEGER NOT NULL, head TEXT NOT NULL, at INTEGER NOT NULL, answered INTEGER NOT NULL DEFAULT 0, gate INTEGER NOT NULL DEFAULT 0,
    done INTEGER NOT NULL DEFAULT 0, urgent INTEGER, kind TEXT, part TEXT, why TEXT, who TEXT, address TEXT, subject TEXT, line TEXT, state TEXT, wrong INTEGER, PRIMARY KEY (caller, box, letter))`,
]
export const TABLES = SCHEMA.flatMap((s) => /^CREATE TABLE IF NOT EXISTS (\w+)/.exec(s)?.[1] ?? [])
