"use client"
// @local — the question box of «Ask Google»: the visitor picks or writes a question, a plain link takes it to Google's AI Mode with the starter's opening line before it.
// The key is a link from the first paint, so the first question goes out without JavaScript too. Used by the section and by the window of the corner button.
import { useEffect, useId, useRef, useState } from "react"
import { ArrowUpRight } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { type AskWords, googleHref, LEFT, MAX } from "./google"
import s from "./ask-google.module.css"

/** `start` — the question the box opens with; an empty one puts the cursor into the field. */
export function AskForm({ w, start }: { w: AskWords; start: string }) {
  const [question, setQuestion] = useState(start)
  const field = useRef<HTMLTextAreaElement>(null)
  const go = useRef<HTMLAnchorElement>(null)
  const id = useId()
  useEffect(() => { if (!start) field.current?.focus() }, [start])

  return (
    <div data-block="ag010" className={s.form}>
      <div data-block="ag011" className={s.box}>
        <div data-block="ag012" className={s.ask}>
          <Label data-block="ag013" htmlFor={id} className={s.label}>{w.label}</Label>
          <Textarea
            id={id} ref={field} rows={1} maxLength={MAX} value={question} placeholder={w.own} className={s.field} enterKeyHint="go"
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              // the Enter that picks a character of an input method (Chinese) is not a press of the key
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              go.current?.click()
            }}
          />
        </div>
      </div>
      <ul data-block="ag014" className={s.chips}>
        {w.items.map((item) => (
          <li data-block="ag015" key={item}>
            <Button type="button" variant="bare" size="bare" className={s.chip} aria-pressed={item === question} onClick={() => setQuestion(item)}>{item}</Button>
          </li>
        ))}
      </ul>
      <a
        data-block="ag016" ref={go} href={googleHref(w.prefix, question)} target="_blank" rel="noopener noreferrer nofollow" className={cn(buttonVariants({ variant: "bare", size: "bare" }), s.go)}
        onClick={(e) => {
          if (question.trim()) window.dispatchEvent(new CustomEvent(LEFT, { detail: question.trim() }))
          else { e.preventDefault(); field.current?.focus() }
        }}
      >
        {w.go}<ArrowUpRight aria-hidden />
      </a>
      <p data-block="ag017" className={s.foot}>{w.foot}</p>
    </div>
  )
}
