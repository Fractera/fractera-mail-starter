// THE INSTRUMENTS THIS ELEMENT GIVES (core step 1011-4). `mail-reply` — an answer into a talk of the box; `mail` — a letter to several, each gets one of their own (step 10.6). An element that is an instrument of the node — a mailbox, a browser, a search — names it here by the same word
// as in its passport's `provides`, and does the work in a file of its own. What `run` gets and must keep to — README «Jobs».
import { mailTool } from '../mail/letters.mjs'
import { replyTool } from '../mail/send.mjs'

/** `env` — the bench of the mail has a world of its own. @returns {Record<string, import('./jobs.mjs').Tool>} */
export const toolsOf = (env = process.env) => ({ mail: mailTool({ env }), 'mail-reply': replyTool({ env }) })
// The server gives what the passport's `provides` says and nothing else (jobs.test.mjs).
export const TOOLS = toolsOf()
