// THE INSTRUMENTS THIS ELEMENT GIVES (core step 1011-4): the mail (1011-7). What `run` gets and must keep to — README «Jobs».
import { lookSoon, talkWith } from '../mail/look.mjs'
import { send, wrongLetter } from '../mail/send.mjs'

/** @type {Record<string, import('./jobs.mjs').Tool>} */
export const TOOLS = {
  mail: {
    seats: 3,
    check: wrongLetter,
    run: (ctx) => send(ctx, { talk: (caller, address, key) => talkWith(caller, address, key, ctx.jobs) }),
    look: lookSoon,
  },
}
