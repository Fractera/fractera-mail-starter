import type { ComponentProps } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { Toc } from "@/components/content-page/toc"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { H1, H2, H3, P } from "@/components/ui/typography"
import { cn } from "@/lib/utils"
import { notFound } from "next/navigation"
import { MARKS, parse } from "./document.mjs"
import { aboutDocument, mailDocument } from "./words"

// THE LIVING PAGE OF THE MAIL (step 2.8). A document a person works on, like the page of «Браузер»: calm reading width for the text, room for the screens. Everything it says stands in one Markdown file of the data folder.
type Part = ReturnType<typeof parse>["text"][number]

const TEXT = "text-[length:var(--fs-body)] md:text-[length:var(--fs-body-md)] leading-[var(--type-leading)] text-foreground"
/** Two columns fit a phone; three scroll inside their own frame. */
const CELL = "whitespace-normal align-top py-3 pr-4 pl-0 first:min-w-24 last:pr-0"
/** The yellow number of the picture: the same circle beside its line, in both themes. */
const NUMBER = "relative min-h-7 pl-10 [counter-increment:callout] before:absolute before:left-0 before:top-0 before:flex before:size-7 before:items-center before:justify-center before:rounded-full before:border before:border-[#a16207] before:bg-[#facc15] before:text-sm before:font-semibold before:text-black before:tabular-nums before:content-[counter(callout)]"

const Strong = ({ children }: ComponentProps<"strong">) => <strong className="font-semibold">{children}</strong>
const Code = ({ children }: ComponentProps<"code">) => <code className="font-mono text-[0.9em] [overflow-wrap:anywhere]">{children}</code>
/** What is no longer so: `~~…~~`, quieter than the words that took its place. The chosen palette makes `muted-foreground` as strong as the text, so the grey of the charts is taken: it is quiet in both themes. */
const Del = ({ children }: ComponentProps<"del">) => <del className="text-[color:var(--chart-3)] line-through decoration-1">{children}</del>
/** A single `~` is a sign of its own, only two strike through. */
const GFM: ComponentProps<typeof ReactMarkdown>["remarkPlugins"] = [[remarkGfm, { singleTilde: false }]]
/** A picture in the text: one file for every window, no wider than a phone. */
function TextPicture({ src, alt }: ComponentProps<"img">) {
  const name = /^gallery\/(.+)\.webp$/.exec(String(src))?.[1] ?? "", [width, height] = aboutDocument().sizes[name] ?? []
  return <img src={`/api/working-document/${name}.webp`} alt={alt} width={width} height={height} loading="lazy" decoding="async" className="h-auto w-full max-w-[360px]" />
}
const parts: Components = {
  img: TextPicture,
  h3: ({ children }) => <H3 data-block="zoov3" className="mt-4 scroll-mt-8 text-balance">{children}</H3>,
  p: ({ children }) => <P data-block="wdfvy" className="text-pretty text-foreground">{children}</P>,
  strong: Strong,
  code: Code,
  del: Del,
  ul: ({ children }) => <ul data-block="m3dxz" className={cn(TEXT, "flex list-disc flex-col gap-2 pl-6")}>{children}</ul>,
  ol: ({ children }) => <ol data-block="o7l2z" className={cn(TEXT, "flex list-decimal flex-col gap-2 pl-6 marker:tabular-nums")}>{children}</ol>,
  li: ({ children }) => <li data-block="slake" className="text-pretty">{children}</li>,
  pre: ({ children }) => (
    <pre tabIndex={0} className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-lg bg-muted p-4 font-mono text-[length:var(--fs-small)] leading-[1.35] whitespace-pre text-foreground [&_code]:text-[1em] [&_code]:[overflow-wrap:normal]">
      {children}
    </pre>
  ),
  table: ({ children }) => <Table data-block="rvud7" className={cn(TEXT, "has-[th:nth-child(3)]:min-w-[34rem]")}>{children}</Table>,
  thead: ({ children }) => <TableHeader>{children}</TableHeader>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ children }) => <TableHead className={cn(CELL, "h-auto align-bottom")}>{children}</TableHead>,
  td: ({ children }) => <TableCell className={CELL}>{children}</TableCell>,
}
const Text = ({ children }: { children: string }) => <ReactMarkdown remarkPlugins={GFM} components={parts}>{children}</ReactMarkdown>
/** One line of a list: its words without a paragraph around them. */
const Line = ({ children }: { children: string }) => <ReactMarkdown remarkPlugins={GFM} components={{ ...parts, p: ({ children: c }) => <>{c}</> }}>{children}</ReactMarkdown>

function Screen({ s, redrawn }: { s: Extract<Part, { kind: "screen" }>; redrawn: Record<string, string> }) {
  // a redrawn picture gets a new name: the old address may still stand in a browser or at the edge
  const file = redrawn[s.file] ?? s.file
  return (
    <section data-block="pit16" className="mt-4 grid grid-cols-1 gap-x-10 gap-y-5 pb-6 lg:grid-cols-[minmax(0,35rem)_minmax(0,1fr)] lg:items-start">
      <H3 data-block="vfkiy" id={s.id} className="mt-4 scroll-mt-8 text-balance lg:col-span-2">{s.heading}</H3>
      {s.notes.length > 0 && <div data-block="q7n2d" className="flex max-w-[45rem] min-w-0 flex-col gap-2 lg:col-span-2">{s.notes.map((x) => <Text key={x}>{x}</Text>)}</div>}
      <picture className="block w-full max-w-[360px] lg:max-w-none">
        <source media="(min-width: 1024px)" srcSet={`/api/working-document/${file}.webp`} width={1062} height={1328} />
        <img src={`/api/working-document/${file}-m.webp`} alt={s.alt} width={723} height={1328} loading="lazy" decoding="async" className="h-auto w-full" />
      </picture>
      <div data-block="fjptp" className="flex min-w-0 flex-col gap-4">
        {s.answers.map((a) => <Text key={a}>{a}</Text>)}
        <ol data-block="e4hic" className={cn(TEXT, "mt-2 flex list-none flex-col gap-3 [counter-reset:callout]")}>
          {s.items.map((x) => <li data-block="kd1ns" key={x} className={NUMBER}><Line>{x}</Line></li>)}
        </ol>
        {s.after.map((x) => <Text key={x}>{x}</Text>)}
      </div>
    </section>
  )
}

const Parts = ({ list, redrawn }: { list: Part[]; redrawn: Record<string, string> }) => list.map((p, i) =>
  p.kind === "h2" ? <H2 data-block="ykw7n" key={i} id={p.id} className="mt-10 scroll-mt-8 text-balance">{p.text}</H2> : p.kind === "screen" ? <Screen key={i} s={p} redrawn={redrawn} /> : <Text key={i}>{p.md}</Text>)

export function MailPage() {
  const md = mailDocument()
  if (md === null) notFound()
  const { language, redrawn, words: w } = aboutDocument(), d = parse(md), all = MARKS.reduce((n, m) => n + d.marks[m], 0)
  return (
    <article data-block="eabnv" lang={language} className="w-full px-6 py-[var(--page-py-content)]">
      <div data-block="xr6oy" className="mx-auto flex w-full max-w-[45rem] flex-col gap-4">
        <H1 data-block="ptpuu" className="text-balance">{d.title}</H1>
        <Text>{d.intro}</Text>
        <blockquote data-block="ql9is" className="border-l-2 border-primary pl-4">
          <P data-block="caazt" className="whitespace-pre-line text-pretty text-foreground">{d.legend}</P>
        </blockquote>
        <Table data-block="qfx1k" className={TEXT}>
          <TableHeader><TableRow><TableHead className={CELL}>{w.ready}</TableHead><TableHead className={CELL}>{w.of.replace("{n}", String(all))}</TableHead></TableRow></TableHeader>
          <TableBody>
            {MARKS.map((m) => <TableRow key={m}><TableCell className={CELL}>{m} {w[m]}</TableCell><TableCell className={cn(CELL, "tabular-nums")}>{d.marks[m]}</TableCell></TableRow>)}
          </TableBody>
        </Table>
        <Toc items={d.toc} heading={w.contents} />
        <Parts list={d.text} redrawn={redrawn} />
      </div>
      <div data-block="bwjzn" className="mx-auto flex w-full max-w-[70rem] flex-col gap-4 [&>p]:max-w-[45rem]">
        <Parts list={d.gallery} redrawn={redrawn} />
      </div>
    </article>
  )
}
