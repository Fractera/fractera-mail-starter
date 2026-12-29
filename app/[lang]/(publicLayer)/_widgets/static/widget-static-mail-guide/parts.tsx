import Link from "next/link"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { IMAGE_PREVIEWS } from "@/lib/images/previews.generated"
import { inline } from "../../../_libs/doc.mjs"
import { about, describe, PICTURE } from "../../../_libs/guide-load.mjs"
import type { Guide, GuidePage } from "../../../_libs/guide-types"
import css from "./guide.module.css"

// The parts of a page's text, each kind drawn once.
/** The blur of a picture stands in the HTML itself until the file comes. */
export const blur = (src: string) => ({ backgroundImage: `url("${IMAGE_PREVIEWS[src]?.blurDataURL ?? ""}")` })

export function To({ page, children, className }: { page: GuidePage; children?: React.ReactNode; className?: string }) {
  return <Link href={`/${page.path}`} className={className}>{children ?? page.menu}</Link>
}

function Text({ children }: { children: string }) {
  return <>{inline(children).map((p, i) => (p.b ? <strong key={i}>{p.b}</strong> : p.code ? <code key={i}>{p.code}</code> : p.a ? (p.href?.startsWith("/") ? <Link key={i} href={p.href}>{p.a}</Link> : <a key={i} href={p.href}>{p.a}</a>) : p.t))}</>
}

function Screens({ s, names }: { s: Guide; names: string[] }) {
  return names.map((n) => {
    const x = s.screens[n], src = PICTURE.screen(n)
    return (
      <figure key={n} data-block="mg0b1" className={css.screen}>
        <img src={src} alt={x.alt} width={x.width} height={x.height} style={blur(src)} loading="lazy" decoding="async" />
        <figcaption data-block="mg0b2">
          <div data-block="b7kv2" className={css.told}>
            <ol data-block="mg0b3">{x.notes.map((k) => <li key={k.name} data-block="mg0b4"><b>{k.name}</b>{k.text}</li>)}</ol>
            <div data-block="fdpqo" className={css.answer}><p data-block="vzgrj"><b>{x.question}</b></p><p data-block="spwcb">{x.answer}</p></div>
          </div>
          <details className={css.whole}> {/* @no-js the words are in the HTML from the start and open without a script */}
            <summary>Everything on this screen</summary>
            <p data-block="be8j1">{x.figure.what}</p>
            <dl data-block="n3b4j">{x.figure.parts.map((p, i) => <div data-block="ynwd7" key={i}><dt data-block="k3u58">{p.n && <i>{p.n}</i>}{p.words}</dt><dd data-block="uadfw">{about(p)}</dd></div>)}</dl>
          </details>
        </figcaption>
      </figure>
    )
  })
}

function Pages({ s, page }: { s: Guide; page: GuidePage }) {
  if (!page.path) return <dl data-block="mg0c1" className={css.lines}>{s.sections.map((x) => <div key={x.path} data-block="mg0c2"><dt data-block="cw2g7"><To page={x} /></dt><dd data-block="io5hj">{x.kids.map((k, i) => <span key={k.path}>{i > 0 && " · "}<To page={k} /></span>)}</dd></div>)}</dl>
  return page.groups.map((g, i) => (
    <dl key={g.title ?? i} data-block="mg0c3" className={css.lines}>{g.title && <div data-block="mg0c4" className={css.group}>{g.title}</div>}{g.pages.map((k) => <div key={k.path} data-block="mg0c5"><dt data-block="n96wu"><To page={k} /></dt><dd data-block="zujkf">{describe(k)}</dd></div>)}</dl>
  ))
}

export function Parts({ s, page }: { s: Guide; page: GuidePage }) {
  const lead = page.parts.findIndex((b) => b.kind === "p")
  return page.parts.map((b, i) => {
    if (b.kind === "p") return <p data-block="n1pmw" key={i} className={i === lead ? css.lead : undefined}><Text>{b.text}</Text></p>
    if (b.kind === "h2") return <h2 data-block="x113u" key={i} id={b.id}>{b.text}</h2>
    if (b.kind === "h3") return <h3 data-block="mvrbg" key={i} id={b.id}>{b.text}</h3>
    if (b.kind === "say") return <div key={i} data-block="mg0d1" className={css.say} role="group" aria-label="What you say">{b.items.map((x) => <q key={x}>{x}</q>)}</div>
    if (b.kind === "list") return <ul key={i} data-block="mg0d2">{b.items.map((x) => <li key={x} data-block="mg0d3"><Text>{x}</Text></li>)}</ul>
    if (b.kind === "steps") return <ol key={i} data-block="mg0d4">{b.items.map((x) => <li key={x} data-block="mg0d5"><Text>{x}</Text></li>)}</ol>
    if (b.kind === "table") return <div key={i} data-block="mg0d6" className={css.table}><Table data-block="mg0d7"><TableHeader><TableRow>{b.head.map((x) => <TableHead key={x}>{x}</TableHead>)}</TableRow></TableHeader><TableBody>{b.rows.map((r) => <TableRow key={r[0]}>{r.map((x, n) => <TableCell key={n}><Text>{x}</Text></TableCell>)}</TableRow>)}</TableBody></Table></div>
    if (b.kind === "screens") return <Screens key={i} s={s} names={b.names} />
    return <Pages key={i} s={s} page={page} />
  })
}
