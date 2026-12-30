import Link from "next/link"
import { AskSection } from "@/components/ask-google/ask-section"
import { PICTURE } from "../../../_libs/guide-load.mjs"
import type { Guide, GuidePage } from "../../../_libs/guide-types"
import css from "./guide.module.css"
import { blur, Parts, To } from "./parts"
import { WorkingDocument } from "./working-document"

// The head with the menu of the whole guide, the page around the text, the foot. The menu needs no script: it is <details>, its links are always in the HTML.
export function Head({ s }: { s: Guide }) {
  return (
    <div data-block="mg0e1" className={css.head}>
      <div data-block="mg0e2" className={css.row}>
        <Link href="/" className={css.brand}><img src={PICTURE.logo} alt="" width={28} height={28} style={blur(PICTURE.logo)} /><b>{s.brand}</b></Link>
        <nav data-block="mg0e3" className={css.top} aria-label="Sections">{s.sections.map((x) => <To key={x.path} page={x} />)}</nav>
        <details data-block="mg0e4" className={css.menu}> {/* @no-js the menu opens without a script and a crawler reads every link */}
          <summary aria-label="All pages"><span>All pages</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></summary>
          <nav data-block="mg0e5" className={css.panel} aria-label="All pages">
            <div data-block="mg0e6" className={css.columns}>
              {s.sections.map((x) => (
                <div key={x.path} data-block="mg0e7" className={x.groups.length > 1 ? css.broad : undefined}>
                  <To page={x} className={css.name} />
                  <div data-block="mg0e8" className={css.groups}>{x.groups.map((g, i) => <div key={g.title ?? i} data-block="mg0e9">{g.title && <p data-block="gl0kb">{g.title}</p>}<ul data-block="mg0ea">{g.pages.map((k) => <li key={k.path} data-block="mg0eb"><To page={k} /></li>)}</ul></div>)}</div>
                </div>
              ))}
            </div>
          </nav>
        </details>
      </div>
    </div>
  )
}

const MARK: Record<string, string> = {
  Telegram: "M21.9 4.3 18.8 19c-.2 1-.9 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.8 8.7-7.9c.4-.3-.1-.5-.6-.2L6.7 12.9l-4.6-1.4c-1-.3-1-1 .2-1.5l18-6.9c.8-.3 1.5.2 1.2 1.2Z",
  X: "M13.6 10.6 20.9 2h-1.7l-6.3 7.5L7.8 2H2l7.7 11.2L2 22h1.7l6.7-8 5.4 8H21.6L13.6 10.6Zm-2.4 2.8-.8-1.1L4.4 3.3h2.7l5 7.2.8 1.1 6.5 9.3h-2.7l-5.3-7.6Z",
}
/** The foot of fractera.ai, whole; this site's own links stand first. */
export function Foot({ s }: { s: Guide }) {
  const { foot } = s, out = ([a, t]: [string, string]) => <a key={a} href={`${foot.site}${a}`}>{t}</a>
  return (
    <footer data-block="mg0f1" className={css.foot}>
      <div data-block="mg0f2" className={css.rows}>
        <nav data-block="mg0f3" aria-label="This site"><WorkingDocument /><Link href="/">{s.name}</Link><a href={s.starter.href}>{s.starter.key}</a><a href={s.code.href}>Code on GitHub</a><a href="/llms-full.txt">Text for your agent</a></nav>
        <nav data-block="mg0f4" aria-label="Fractera">{foot.main.map(out)}</nav>
        <nav data-block="mg0f5" aria-label="Legal" className={css.legal}>{foot.legal.map(out)}</nav>
        <div data-block="mg0f6" className={css.end}>
          {/* «Powered by Fractera» is the last line of every page by the law of the layer: it is not said twice */}
          <span>© {s.maker.name}</span>
          <div data-block="mg0f7" className={css.social}>{s.social.map((x) => <a key={x.href} href={x.href} rel="me noopener" aria-label={x.name}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={MARK[x.name]} /></svg></a>)}</div>
        </div>
      </div>
    </footer>
  )
}

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
const Actions = ({ s }: { s: Guide }) => <p data-block="t0qek" className={css.actions}><a href={s.starter.href} className={css.go}>{s.starter.button}</a><a href={s.code.href} className={css.also}>{s.code.button}</a></p>

/** The front page says at once that this is a starter; every other page says it once, quietly, above «Read next». Words — `own` of site.json. */
const Starter = ({ s }: { s: Guide }) => <section data-block="izvdr" className={css.starter}><h2 data-block="tjvd7">{s.own.title}</h2><p data-block="qhx61">{s.own.text}</p><a href={`#${s.own.at}`}>{s.own.link}</a></section>
const Note = ({ s }: { s: Guide }) => <aside data-block="om02o" className={css.note}><p data-block="g4xkb">{s.own.note} <Link href={`/#${s.own.at}`}>{s.own.link}</Link></p></aside>

export function PageView({ s, page }: { s: Guide; page: GuidePage }) {
  const heads = page.parts.flatMap((b) => (b.kind === "h2" ? [b] : [])), after = page.next.length ? page.next : s.pages.filter((p) => p.parent === page.parent && p !== page).slice(0, 3), cover = page.coverName && PICTURE.cover(page.coverName)
  return (
    <article data-block="mg0g1">
      {page.path && <nav data-block="mg0g2" className={css.crumbs} aria-label="Breadcrumb"><Link href="/">{s.name}</Link>{page.crumbs.map((c) => <span key={c.path}> / <To page={c} /></span>)}<span> / <b>{page.menu}</b></span></nav>}
      <h1 data-block="ldtgs">{page.meta.h1.replace(" | ", "\u00a0| ")}</h1>
      <p data-block="nmz3g" className={css.by}>Updated <time dateTime={page.meta.updated}>{day(page.meta.updated)}</time></p>
      <Actions s={s} />
      {!page.path && <Starter s={s} />}
      {cover && <img className={css.cover} src={cover} alt={page.coverAlt} width={1280} height={720} style={blur(cover)} fetchPriority="high" />}
      {heads.length > 3 && <nav data-block="mg0g3" className={css.contents} aria-label="On this page"><p data-block="rvxkh">On this page · {heads.length}</p><ol data-block="mg0g4">{heads.map((h) => <li key={h.id} data-block="mg0g5"><a href={`#${h.id}`}>{h.text}</a></li>)}</ol></nav>}
      <Parts s={s} page={page} />
      {!page.path && s.ask && <AskSection w={s.ask} />}
      {page.path && <Note s={s} />}
      <section data-block="mg0g6" className={css.next}><h2 data-block="qw5xy">Read next</h2><dl data-block="mg0g7" className={css.lines}>{after.map((p) => <div key={p.path} data-block="mg0g8"><dt data-block="n2yod"><To page={p} /></dt></div>)}</dl></section>
      <Actions s={s} />
    </article>
  )
}
