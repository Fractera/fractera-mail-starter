// WHERE THE QUESTION GOES: a visitor's question, with the starter's own opening line before it, as a plain link to Google's AI Mode (`udm=50`). No request of ours, no key, no token: the visitor's browser opens Google.
// Google's brand rules allow a link and the plain word «Google»; its logo in a business's marketing they do not, so no logo stands here.
export const MAX = 300
export const googleHref = (prefix: string, question: string) => `https://www.google.com/search?${new URLSearchParams({ udm: "50", q: `${prefix} ${question.trim().slice(0, MAX)}` })}`

/** The form tells the corner that the visitor has left for Google with this question. */
export const LEFT = "ask-google-left"

/** The words of one starter. `prefix` is the opening line that goes to Google before the question, `label` its short form in the box, `back` the window that meets a visitor who has returned, `start` where its button leads. */
export type AskWords = {
  title: string; sub: string; label: string; prefix: string; items: string[]; own: string; go: string; foot: string; corner: string; close: string
  back: { title: string; text: string; get: string; own: string }
  start: string
}
