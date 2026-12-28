// СТОРОЖ МАРШРУТОВ (node step 314-2): файлы маршрутов элемента — ЗАКРЫТЫЙ СПИСОК.
//
// ✗ Измерено на узле (шаг 298): 300 страниц отдельными `page.tsx` собирались 1252 с, те же 300 страниц одним шаблоном —
// 98 с. Каждый файл маршрута Next компилирует отдельно, и сборка растёт от ЧИСЛА ФАЙЛОВ, а не страниц. Поэтому у ветки в
// коде только корень (`layout.tsx`, `page.tsx`) и один ребёнок `[slug]/page.tsx`; новая страница — это ПАПКА ДАННЫХ
// `<ветка>/_pages/<slug>/` (`meta.json` + `<язык>.json`), а не новый файл маршрута (навык `.claude/skills/build-skills/skills/use-page-tree`).
//
// Файл вне списка — отказ сборки. Новая ВЕТКА (новый корень) — решение человека: строка сюда вместе с причиной.
// 🛑 Папка `pages/` в корне — Pages Router Next: любая папка там стала бы маршрутом. Запрещена.
import { readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const ROUTE_FILE = /^(page|route|layout|default|template|sitemap|robots|manifest)\.(tsx?|jsx?)$/

const ALLOWED = new Map([
  // корень приложения
  ['app/layout.tsx', 'корневой макет'],
  ['app/sitemap.ts', 'карта сайта — из дерева данных'],
  ['app/robots.ts', 'robots.txt'],
  ['app/manifest.ts', 'манифест PWA'],
  ['app/favicon.ico/route.ts', 'значок сайта'],
  ['app/og-default.png/route.ts', 'картинка соцсетей по умолчанию'],
  ['app/llms.txt/route.ts', 'карта для ИИ-агентов'],
  ['app/llms-full.txt/route.ts', 'полные тексты для ИИ-агентов'],
  ['app/[lang]/layout.tsx', 'макет языка: <html>; шапку и подвал рисуют слои (925)'],
  ['app/[lang]/llms.txt/route.ts', 'карта для ИИ-агентов на языке'],
  ['app/[lang]/llms-full.txt/route.ts', 'полные тексты для ИИ-агентов на языке'],
  ['app/[lang]/manifest.webmanifest/route.ts', 'манифест на языке'],
  // ветка «публичная»
  ['app/[lang]/(publicLayer)/layout.tsx', 'лицо нативного элемента: без шапки, без входа, только знак Fractera (шаг ядра 925)'],
  ['app/[lang]/(publicLayer)/page.tsx', 'КОРЕНЬ публичной ветки — главная'],
  ['app/[lang]/(publicLayer)/index.md/route.ts', 'главная для агентов (markdown)'],
  ['app/[lang]/(publicLayer)/[slug]/page.tsx', 'РЕБЁНОК публичной ветки — все страницы _pages/'],
  ['app/[lang]/(publicLayer)/[slug]/index.md/route.ts', 'markdown-двойник любого ребёнка публичной ветки'],
  // сниппеты страниц (шаг узла 458-3; владелец 2026-10-12: «Картинка рядом со страницей»): PNG при первом запросе, без пересборки
  ['app/[lang]/(publicLayer)/snippet.png/route.ts', 'сниппет главной'],
  ['app/[lang]/(publicLayer)/[slug]/snippet.png/route.ts', 'сниппет любого ребёнка публичной ветки'],
  ['app/api/own-service-props/route.ts', 'паспорт элемента — главная дверь (шаг узла 417; владелец 2026-10-06: «сервер который возвращает этот файл наружу, пока … без ключа»)'],
  ['app/api/a2a/route.ts', 'конечная точка A2A (привязка JSON-RPC, A2A v1.0; владелец 2026-10-05: «сейчас, делай конечную точку A2A»)'],
  // step 11 (the owner's yes of 2026-12-27 to the 45 pages): the second level of the public branch, /<section>/<page>
  ['app/[lang]/(publicLayer)/[slug]/[page]/page.tsx', 'второй уровень публичной ветки — страницы _pages/<раздел>/<страница>/'],
  ['app/[lang]/(publicLayer)/[slug]/[page]/index.md/route.ts', 'markdown-двойник страницы второго уровня'],
  ['app/[lang]/(publicLayer)/[slug]/[page]/snippet.png/route.ts', 'сниппет страницы второго уровня'],
  ['app/.well-known/agent-card.json/route.ts', 'визитка A2A элемента (спецификация A2A v1.0, шаг узла 406-3)'],
  ['app/api/a2a/tasks/[id]/route.ts', 'ответ агента элемента в задачу A2A (шаг узла 409-2; владелец 2026-10-05: «Разрешить дверь»)'],
  // защищённый слой: четыре ветки-категории
  ['app/[lang]/(protectedLayer)/layout.tsx', 'слой закрыт от поиска'],
  ['app/[lang]/(protectedLayer)/account/layout.tsx', 'замок ветки account'],
  ['app/[lang]/(protectedLayer)/account/page.tsx', 'КОРЕНЬ ветки account'],
  ['app/[lang]/(protectedLayer)/account/[...slug]/page.tsx', 'РЕБЁНОК ветки account: страница и страница в папке роли (402)'],
  ['app/[lang]/(protectedLayer)/staff/layout.tsx', 'замок ветки staff'],
  ['app/[lang]/(protectedLayer)/staff/page.tsx', 'КОРЕНЬ ветки staff'],
  ['app/[lang]/(protectedLayer)/staff/[...slug]/page.tsx', 'РЕБЁНОК ветки staff: страница и страница в папке роли (402)'],
  ['app/[lang]/(protectedLayer)/finance/layout.tsx', 'замок ветки finance'],
  ['app/[lang]/(protectedLayer)/finance/page.tsx', 'КОРЕНЬ ветки finance'],
  ['app/[lang]/(protectedLayer)/finance/[...slug]/page.tsx', 'РЕБЁНОК ветки finance: страница и страница в папке роли (402)'],
  ['app/[lang]/(protectedLayer)/admin/layout.tsx', 'замок ветки admin'],
  ['app/[lang]/(protectedLayer)/admin/page.tsx', 'КОРЕНЬ ветки admin'],
  ['app/[lang]/(protectedLayer)/admin/[...slug]/page.tsx', 'РЕБЁНОК ветки admin: страница и страница в папке роли (402)'],
  // ветка «messenger-h2a» (шаг узла 459, владелец 2026-10-12: «H2H Messenger – H2A Messenger … только при входе архитектора»)
  ['app/[lang]/(protectedLayer)/messenger-h2a/layout.tsx', 'замок ветки messenger-h2a: только архитектор'],
  ['app/[lang]/(protectedLayer)/messenger-h2a/page.tsx', 'КОРЕНЬ ветки messenger-h2a: список бесед'],
  ['app/[lang]/(protectedLayer)/messenger-h2a/[...slug]/page.tsx', 'РЕБЁНОК ветки messenger-h2a: одна беседа, динамический маршрут'],
  // ветка «гостевая»
  ['app/[lang]/(guestLayer)/guest/layout.tsx', 'замок гостевой ветки: гостевой вход'],
  ['app/[lang]/(guestLayer)/guest/page.tsx', 'КОРЕНЬ гостевой ветки'],
  ['app/[lang]/(guestLayer)/guest/[slug]/page.tsx', 'РЕБЁНОК гостевой ветки'],
  // двери API — не страницы
  ['app/api/config-image/[slot]/route.ts', 'картинки настроек'],
  ['app/api/health/route.ts', 'жив ли элемент — для сторожа узла'],
  ['app/api/task-report/route.ts', 'отчёт о задаче для окна предпросмотра (узел, шаг 356-2)'],
  ['app/api/i18n/translate/route.ts', 'перевод строк'],
  ['app/api/auth/callback/route.ts', 'возврат из центра единого входа (328-3)'],
  ['app/api/auth/guest-leave/route.ts', 'гость удаляет свою запись и уходит (331-2)'],
  ['app/api/settings/platform/route.ts', 'архитектор закрывает индикатор ширины (333-4)'],
  // 717-9d: the design workshop of the custom template in a native element — prototypes, the brief, the own design door.
  ['app/[lang]/(protectedLayer)/prototypes/layout.tsx', 'замок ветки prototypes: только архитектор (711-4)'],
  ['app/[lang]/(protectedLayer)/prototypes/page.tsx', 'КОРЕНЬ ветки prototypes: список прототипов дизайна (711-4)'],
  ['app/[lang]/(protectedLayer)/prototypes/[slug]/page.tsx', 'РЕБЁНОК ветки prototypes: прототип со своей копией токенов (711-4)'],
  ['app/api/prototypes/[id]/shot/route.ts', 'снимок прототипа дизайна для превью в списке, только архитектору (узел, шаг 715; владелец 2026-11-10: «справа как раз поставь маленькое превью»)'],
  ['app/[lang]/(protectedLayer)/admin/api/settings/design/route.ts', 'дверь своей мастерской оформления: DESIGN-CONFIG элемента при выключенной связи с «Дизайном» (579-1)'],
  ['app/[lang]/(protectedLayer)/admin/api/settings/brief/route.ts', 'бриф дизайна элемента — часть design паспорта (узел, шаг 706-4)'],
  ['app/api/settings/brief/route.ts', 'пульт ядра: бриф дизайна элемента и его объявление (712-1)'],
  ['app/api/core-origin/route.ts', 'адрес ядра своего узла (324-6)'],
  ['app/api/me/route.ts', 'кто вошёл'],
  ['app/api/media-proxy/[...path]/route.ts', 'медиа через узел'],
  ['app/api/media/[id]/file/route.ts', 'файл медиа'],
  ['app/api/media/icons/[setId]/file/[name]/route.ts', 'значки медиа'],
  ['app/api/media/upload/route.ts', 'загрузка медиа'],
  ['app/api/menu/[lang]/route.ts', 'меню проекта'],
  ['app/api/jobs/route.ts', 'door jobs: a job for an instrument of this element (core step 1011-4)'],
  ['app/api/jobs/[key]/route.ts', 'one job of a caller: how it goes, stop it (core step 1011-4)'],
  ['app/api/revalidate/route.ts', 'перерисовать страницы'],
  ['app/[lang]/(protectedLayer)/admin/api/settings/app/route.ts', 'дверь виджета widget-dynamic-site-settings: свои настройки элемента (324-8, 422 — дверь в своей ветке)'],
  ['app/api/settings/changed/route.ts', 'сигнал CONFIG и «Дизайна»'],
  ['app/api/settings/design/route.ts', 'дверь дизайна элемента'],
  ['app/api/shell/[lang]/route.ts', 'шапка и подвал для служб узла'],
  ['app/api/users/[id]/route.ts', 'одна учётная запись'],
  ['app/api/users/route.ts', 'учётные записи'],
  ['app/api/working-document/[file]/route.ts', 'a picture of the working document, kept in the data folder outside git (step 11, the word of the core of 28 December 2026)'],
  ['app/api/mailbox/route.ts', 'door mailbox: name the caller\'s mailbox, sign in, tell its state (door:add, node step 548-16)'],
  ['app/api/mail-settings/route.ts', 'door mail-settings: switch the mail on or off and keep its settings (door:add, node step 548-16)'],
  ['app/api/mail-closed/route.ts', 'door mail-closed: keep the senders whose letters are never read (door:add, node step 548-16)'],
  ['app/api/mail-topics/route.ts', 'door mail-topics: give the mail by topics and states with counts (door:add, node step 548-16)'],
  ['app/api/mail-threads/route.ts', 'door mail-threads: list correspondences and take the person\'s correction of one (door:add, node step 548-16)'],
  ['app/api/mail-look/route.ts', 'door mail-look: look into the caller\'s mailbox now, not in ten minutes (door:add, node step 548-16)'],
  ['app/api/contract/route.ts', 'door contract: give an example of every body and answer (door:add, node step 548-16)'],
  ['app/api/mail-day/route.ts', 'door mail-day: give one day of the mail: waiting, done, rest and counts (door:add, node step 548-16)'],
  ['app/api/mail-letter/route.ts', 'door mail-letter: open one correspondence: its newest letters read from the mailbox now (door:add, node step 548-16)'],
  ['app/api/mail-ask/route.ts', 'door mail-ask: answer a person\'s question about their own letters, in their words (door:add, node step 548-16)'],
  ['app/api/mail-draft/route.ts', 'door mail-draft: a reply in the words of a person, for them to read (step 5.3)'],
  ['app/api/mail-rules/route.ts', 'door mail-rules: the rules of the mail, understood before they are kept (step 6.1)'],
  ['app/api/mail-asked/route.ts', 'door mail-asked: what the person asked elsewhere, so that its answer is known (step 6.2)'],
  ['app/api/mail-group/route.ts', 'door mail-group: the letters of one rule, unread first, and their opening (step 6.4)'],
  ['app/api/mail-find/route.ts', 'door mail-find: find the earlier letters of a talk or of an address (door:add, node step 548-16)'],
])

const found = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (ROUTE_FILE.test(name)) found.push(relative(ROOT, p).split(sep).join('/'))
  }
}
walk(join(ROOT, 'app'))

const extra = found.filter((f) => !ALLOWED.has(f))
const pagesRouter = existsSync(join(ROOT, 'pages'))
if (extra.length || pagesRouter) {
  console.error('===ROUTES_FAILED=== файл маршрута вне закрытого списка:')
  for (const f of extra) console.error(`  ${f}`)
  if (pagesRouter) console.error('  pages/ — это Pages Router Next, папка запрещена')
  console.error('Новая страница = папка <ветка>/_pages/<slug>/ (meta.json + <язык>.json), а не page.tsx.')
  console.error('Навык: .claude/skills/build-skills/skills/use-page-tree. Новая ветка — решение человека: строка в ALLOWED этого файла, с причиной.')
  process.exit(1)
}
// ОБЯЗАТЕЛЬНЫЕ ПАПКИ ВЕТКИ (владелец 2026-10-07: «мы их совершенно забыли указать … проверь чтобы они существовали в проекте для
// всех маршрутов»): у каждого КОРНЯ ветки — `_components/`, `_libs/`, `_widgets/`, в каждой README.md о назначении её файлов.
// Корни берутся из этого же списка (строки «КОРЕНЬ»), второго списка веток нет.
const REQUIRED_FOLDERS = ['_components', '_libs', '_widgets']
const branchRoots = [...ALLOWED].filter(([, why]) => why.startsWith('КОРЕНЬ')).map(([f]) => f.slice(0, f.lastIndexOf('/')))
const noFolder = branchRoots.flatMap((b) => REQUIRED_FOLDERS.filter((d) => !existsSync(join(ROOT, b, d, 'README.md'))).map((d) => `${b}/${d}/README.md`))
if (noFolder.length) {
  console.error('===ROUTES_FAILED=== у ветки нет обязательной папки или её README.md:')
  for (const f of noFolder) console.error(`  ${f}`)
  console.error('Каждая ветка: _components/ (свои компоненты), _libs/ (своя логика), _widgets/ (свои виджеты) — см. `.claude/modes/build.md`, «Tree».')
  process.exit(1)
}
const missing = [...ALLOWED.keys()].filter((f) => !found.includes(f))
if (missing.length) console.warn(`[check-routes] в списке, но файла нет (строку убрать): ${missing.join(', ')}`)
console.log(`===ROUTES_OK=== файлов маршрутов ${found.length}, все в закрытом списке`)
