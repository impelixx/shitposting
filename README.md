# impelix blog

Статический блог на [Astro](https://astro.build): статьи — MDX-файлы в git, сайт собирается и деплоится на Vercel при каждом пуше. Бэкенда нет.

## Запуск

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # сборка в dist/ + поисковый индекс Pagefind
npm run preview   # посмотреть собранный сайт (поиск работает только тут)
```

## Новая статья

```bash
npm run new-post "Заголовок статьи"
```

Создаёт черновик `src/content/posts/<slug>/index.mdx`. Обложка рисуется сама (генеративная, в палитре блога) — или положи `cover.jpg` рядом и пропиши `image: ./cover.jpg`. Шпаргалка по формату — [`docs/how-to-write.mdx`](docs/how-to-write.mdx).

## Деплой на Vercel

Настройки сборки уже лежат в `vercel.json` (Astro, `npm run build` вместе с поиском Pagefind, папка `dist`, кэш для статики), Node ≥ 22 указан в `package.json`. Остаётся один раз подключить проект:

1. vercel.com → **Add New → Project** → импортируй `impelixx/shitposting`. Ничего не меняй, нажми **Deploy**.
2. **Settings → Git → Production Branch** — `main`. Пока ветка `astro-migration` не влита, каждый её пуш даёт превью-ссылку, прод не трогается.
3. **Settings → Domains** → добавь `impelix.space` и пропиши у регистратора записи, которые покажет Vercel.
4. **Analytics** → Enable — счётчик подключится сам (скрипт вставляется только на Vercel).
5. Для комментариев добавь `PUBLIC_GISCUS_*` в **Settings → Environment Variables** (см. ниже) и сделай Redeploy.

Дальше всё само: пуш в `main` → прод, пуш в любую другую ветку или PR → превью.

## Анонсы в Telegram (необязательно)

Workflow `.github/workflows/telegram-announce.yml` после пуша новой статьи в `main` ждёт деплой и публикует анонс в канал.

1. Создай бота у @BotFather и добавь его админом в канал.
2. В настройках репозитория: секрет `TELEGRAM_BOT_TOKEN` и переменная `TELEGRAM_CHANNEL` (например, `@impelix_channel`).

Без них workflow просто пропускается.

## Комментарии (необязательно)

Комментарии через [giscus](https://giscus.app) (GitHub Discussions). Включи Discussions в репозитории, получи значения на giscus.app и добавь переменные окружения в Vercel:

```
PUBLIC_GISCUS_REPO=impelixx/shitposting
PUBLIC_GISCUS_REPO_ID=…
PUBLIC_GISCUS_CATEGORY=Comments
PUBLIC_GISCUS_CATEGORY_ID=…
```

Пока переменных нет, блок комментариев не показывается.

## Что где

| Путь | Что там |
| --- | --- |
| `src/content/posts/` | статьи (файлом или папкой с картинками) |
| `src/lib/cover.ts` | генератор обложек |
| `src/pages/og/` | превью для соцсетей |
| `scripts/` | `new-post`, анонс в Telegram |
| `src/components/cover/` | обложка главной: «живая гравюра» на canvas |
| `src/components/` | навбар, карточки, обложки, сайдбар |
| `src/pages/` | главная, статья, теги, поиск, о блоге, RSS, `llms.txt` |
| `src/styles/global.css` | цвета, шрифты и вся вёрстка |

На главной — «живая гравюра»: линии моря перекатываются, солнце садится при скролле, на островке бегает краб, лента статей выезжает поверх. Ночная тема — месяц и звёзды. С «уменьшить движение» — один неподвижный кадр.
