// THE INSTRUMENTS THIS ELEMENT GIVES (core step 1011-4). Empty in the template: an element that is an instrument of the node — a mailbox, a browser, a search — names it here by the same word
// as in its passport's `provides`, and does the work in a file of its own. What `run` gets and must keep to — README «Jobs».
//
//   import { send } from '../mail/send.mjs'
//   export const TOOLS = { mail: { seats: 1, check: (input) => (input.to?.length ? null : 'nobody to write to'), run: send } }
/** @type {Record<string, import('./jobs.mjs').Tool>} */
export const TOOLS = {}
