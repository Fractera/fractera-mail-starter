// @local — the heading of «Ask Google»: a line breaks between its two sentences first, and only then inside one.
import { Fragment } from "react"
import s from "./ask-google.module.css"

export function AskTitle({ text }: { text: string }) {
  return text.split(/(?<=\.) /).map((part, i) => <Fragment key={part}>{i > 0 && " "}<span data-block="ag005" className={s.part}>{part}</span></Fragment>)
}
