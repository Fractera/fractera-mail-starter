// @local — the section «Don't take our word for it. Ask Google» of the front page, after the questions and before «Read next». It promises nothing about the answer. It is in the HTML and its first question works without JavaScript.
import { H2 } from "@/components/ui/typography"
import { AskForm } from "./ask-form.client"
import { AskTitle } from "./ask-title"
import type { AskWords } from "./google"
import s from "./ask-google.module.css"

export function AskSection({ w }: { w: AskWords }) {
  return (
    <section data-block="ag001" id="ask" className={s.sec}>
      <H2 data-block="ag003" className={s.title}><AskTitle text={w.title} /></H2>
      <p data-block="ag004" className={s.sub}>{w.sub}</p>
      <AskForm w={w} start={w.items[0] ?? ""} />
    </section>
  )
}
