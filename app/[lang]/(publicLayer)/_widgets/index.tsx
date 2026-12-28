import type { ReactNode } from 'react'
import { PolicyAnalytics } from './static/widget-static-policy-analytics'
import { ReferenceTitle } from './static/widget-static-reference-title'
import { NativeLanding } from './static/widget-static-native-landing'
import { MailGuide } from './static/widget-static-mail-guide'
import { MailPage } from './static/widget-static-mail-page'

// ВИДЖЕТЫ ЭТОЙ ВЕТКИ (владелец 2026-10-07: «удалили маршрут — проект чистый»). Страница ветки называет виджет в `meta.json` →
// `"widget"`; ищется он только здесь. Удалили ветку — список ушёл вместе с ней.
export const WIDGETS: Record<string, (lang: string, slug?: string) => ReactNode> = {
  // Policy pages — the Google Analytics section, only while it is on (node step 449-2).
  'widget-static-policy-analytics': (lang) => <PolicyAnalytics lang={lang} />,
  // Главная эталонного стартового шаблона — одна надпись по центру (узел, шаг 542).
  // Главная элемента — лендинг по образцу Stripe (узел, шаг 660).
  'widget-static-native-landing': (lang) => <NativeLanding lang={lang} />,
  // The guide of the mail: the front page and the 44 pages under it (step 11).
  'widget-static-mail-guide': (_lang, slug = '') => <MailGuide slug={slug} />,
  // The living page of the mail (step 2.8), at /working-document.
  'widget-static-mail-page': () => <MailPage />,
  'widget-static-reference-title': (lang) => <ReferenceTitle lang={lang} />,
}
