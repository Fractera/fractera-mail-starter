import { guide, pageOf, structured } from "../../../_libs/guide"
import { Foot, Head, PageView } from "./frame"
import css from "./guide.module.css"

// THE GUIDE (step 11): one drawing for all 45 pages. The look is the parchment sheet of fractera.ai's documents (the design skill «kami» by tw93, MIT) with its own colours, which stay inside this widget.
export function MailGuide({ slug }: { slug: string }) {
  const s = guide(), page = pageOf(s, slug)
  if (!page) return null
  return (
    <div data-block="mg0a1" className={css.guide}>
      <link rel="stylesheet" href="/fonts/source-serif-4.css" precedence="default" />
      <link rel="stylesheet" href="/fonts/jetbrains-mono.css" precedence="default" />
      {structured(s, page).map((x, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x).replace(/</g, "\\u003c") }} />)}
      <Head s={s} />
      <PageView s={s} page={page} />
      <Foot s={s} />
    </div>
  )
}
