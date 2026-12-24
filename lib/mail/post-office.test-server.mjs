// The post office of the tests (core step 1011-7): a real IMAP and a real SMTP server on this machine, nothing leaves it. SMTP keeps every letter it took; `deliver` puts a letter into a folder.
import { createRequire } from 'node:module'
import { SMTPServer } from 'smtp-server'
const hoodiecrow = createRequire(import.meta.url)('hoodiecrow-imap')

export const OWN = 'shtab@nash-dom.test', PASSWORD = 'a-test-password'
const lines = (o) => `${Object.entries(o.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n${o.text.replace(/\r?\n/g, '\r\n')}`

export async function postOffice({ noSuch = [], later = {}, breakAfter = null } = {}) {
  const taken = [], state = { later: { ...later }, breakAfter }
  const imap = hoodiecrow({ plugins: ['IDLE', 'SPECIAL-USE', 'UIDPLUS', 'MOVE', 'LITERALPLUS', 'UNSELECT'], users: { [OWN]: { password: PASSWORD } }, storage: {
    INBOX: {}, '': { separator: '/', folders: { 'Correo no deseado': { 'special-use': '\\Junk' }, Enviados: { 'special-use': '\\Sent' }, Papelera: { 'special-use': '\\Trash' } } },
  } })
  const smtp = new SMTPServer({ disabledCommands: ['STARTTLS'], allowInsecureAuth: true, logger: false,
    onAuth: (a, _s, done) => (a.username === OWN && a.password === PASSWORD ? done(null, { user: OWN }) : done(Object.assign(new Error('bad password'), { responseCode: 535 }))),
    onRcptTo: (a, _s, done) => {
      if (noSuch.includes(a.address)) return done(Object.assign(new Error('no such user here'), { responseCode: 550 }))
      if (state.later[a.address]-- > 0) return done(Object.assign(new Error('greylisted, come later'), { responseCode: 451 }))
      return done()
    },
    onData: (stream, session, done) => {
      const parts = []
      stream.on('data', (c) => parts.push(c)).on('end', () => {
        taken.push({ to: session.envelope.rcptTo[0].address, raw: Buffer.concat(parts).toString('utf8') })
        if (state.breakAfter === session.envelope.rcptTo[0].address) { smtp.connections.forEach((c) => c._socket.destroy()); return }
        done()
      })
    } })
  smtp.on('error', () => {})
  await new Promise((ok) => imap.listen(0, '127.0.0.1', ok))
  await new Promise((ok) => smtp.listen(0, '127.0.0.1', ok))
  const ports = { imap: (imap.server ?? imap).address().port, smtp: smtp.server.address().port }
  return {
    taken, state, ports,
    box: { address: OWN, imap: { host: '127.0.0.1', port: ports.imap }, smtp: { host: '127.0.0.1', port: ports.smtp }, plus: true },
    deliver: (folder, letter, flags = []) => imap.appendMessage(folder, flags, new Date(), Buffer.from(lines(letter), 'utf8')),
    make: (folder) => imap.createMailbox(folder),
    count: (folder) => imap.getMailbox(folder).messages.length,
    close: async () => { await new Promise((ok) => { smtp.close(ok) }); await new Promise((ok) => { imap.close(ok); setTimeout(ok, 500).unref() }) },
  }
}
