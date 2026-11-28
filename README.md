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

Создай `src/content/posts/имя.mdx` — имя файла станет адресом `/posts/имя`:

```mdx
---
title: Заголовок
description: Одно-два предложения для карточки и превью.
date: 2026-12-01
tags: [dev, жизнь]
cover: sea        # sea · sand · sunset · paper · night · git · palm
image: /images/cover.jpg   # необязательно: своя картинка вместо нарисованной обложки
draft: false
---
```

В MDX доступна плашка `<Callout type="note|tip|warn">…</Callout>`. Картинки — в `public/images/`.
Подробная шпаргалка — в статье `src/content/posts/how-to-write.mdx` (её можно удалить вместе с остальными статьями-примерами).

## Деплой на Vercel

1. Импортируй репозиторий в Vercel — Astro определяется автоматически.
2. Build command: `npm run build`, output: `dist`.
3. Включи **Analytics** в настройках проекта — счётчик подключится сам.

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
| `src/content/posts/` | статьи |
| `src/components/island/` | 3D-обложка: остров, океан, краб, загрузчик |
| `src/components/` | навбар, карточки, обложки, сайдбар |
| `src/pages/` | главная, статья, теги, поиск, о блоге, RSS, `llms.txt` |
| `src/styles/global.css` | цвета, шрифты и вся вёрстка |

На главной: загрузчик с крабом → кинематографичный пролёт камеры → лента статей выезжает поверх обложки при скролле. Если устройство не тянет 3D или включено «уменьшить движение», показывается статичная картинка.
