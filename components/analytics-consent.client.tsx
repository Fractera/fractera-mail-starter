"use client"
import { useEffect } from "react"

/** Google Analytics after «Accept» and never before it (step 11): the banner keeps the choice and says it by this event. Nothing is asked of Google until then. */
export const CONSENT = "fractera-cookie-consent"

export function AnalyticsConsent({ id }: { id: string }) {
  useEffect(() => {
    const start = () => {
      const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void }
      let choice: string | null = null
      try { choice = localStorage.getItem(CONSENT) } catch { /* no storage, no consent */ }
      if (choice !== "accepted" || w.gtag) return
      const layer = (w.dataLayer ??= [])
      w.gtag = function gtag() { layer.push(arguments) } // eslint-disable-line prefer-rest-params
      w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" })
      w.gtag("js", new Date())
      w.gtag("config", id)
      const s = document.createElement("script")
      s.async = true
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
      document.head.append(s)
    }
    start()
    window.addEventListener(CONSENT, start)
    return () => window.removeEventListener(CONSENT, start)
  }, [id])
  return null
}
