// npm run new-post "Заголовок статьи" → creates src/content/posts/<slug>/index.mdx (a draft) and prints the path.
// Drop cover.jpg next to it if you want your own picture; otherwise a generative cover is drawn at build.
import fs from "node:fs";
import path from "node:path";

const title = process.argv.slice(2).join(" ").trim();
if (!title) { console.error('Usage: npm run new-post "Заголовок"'); process.exit(1); }

const map = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"ts",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
const slug = title.toLowerCase().split("").map((c) => map[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const dir = path.join("src/content/posts", slug);
if (fs.existsSync(dir) || fs.existsSync(`${dir}.mdx`)) { console.error(`Already exists: ${dir}`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(dir, "index.mdx"), `---
title: ${JSON.stringify(title)}
description: ""
date: ${today}
tags: []
cover: auto       # auto · horizon · layers · halftone · contours · engraving · starmap
# image: ./cover.jpg   # своя картинка: положи файл рядом
draft: true       # убери, когда статья готова
---
import Callout from "../../../components/Callout.astro";

Текст статьи…
`);
console.log(`✎ ${path.join(dir, "index.mdx")}`);
