// Social preview image for every post (and the home page), rendered at build time with satori → resvg.
import fs from "node:fs";
import { createRequire } from "node:module";
import type { APIContext } from "astro";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { coverSvg, HEX_PALETTE, type Motif } from "../../lib/cover";
import { fmtLong, getPosts } from "../../lib/posts";

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => fs.readFileSync(require.resolve(`${pkg}/files/${file}`));
const FONTS = [
  { name: "Lora", data: font("@fontsource/lora", "lora-latin-700-normal.woff"), weight: 700 as const, style: "normal" as const },
  { name: "LoraCyr", data: font("@fontsource/lora", "lora-cyrillic-700-normal.woff"), weight: 700 as const, style: "normal" as const },
  { name: "Mono", data: font("@fontsource/jetbrains-mono", "jetbrains-mono-latin-500-normal.woff"), weight: 500 as const, style: "normal" as const },
  { name: "MonoCyr", data: font("@fontsource/jetbrains-mono", "jetbrains-mono-cyrillic-500-normal.woff"), weight: 500 as const, style: "normal" as const },
];

type El = { type: string; props: Record<string, unknown> & { style?: Record<string, unknown>; children?: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown): El => ({ type, props: { style: { display: "flex", ...style }, children } });

export async function getStaticPaths() {
  const posts = await getPosts();
  return [
    { params: { slug: "home" }, props: { id: "home", cover: "horizon" as const, title: "impelix blog", kicker: "блог", sub: "То, что не поместилось в канал знатока, но написать надо", tags: [] as string[] } },
    ...posts.map((p) => ({ params: { slug: p.id }, props: { id: p.id, cover: p.data.cover, title: p.data.title, kicker: fmtLong(p.data.date), sub: p.data.description, tags: p.data.tags } })),
  ];
}

export async function GET({ props }: APIContext) {
  const { id, cover, title, kicker, sub, tags } = props as { id: string; cover: Motif | "auto"; title: string; kicker: string; sub: string; tags: string[] };
  const card = h("div", { width: 1200, height: 630, background: "#fbf8f2", fontFamily: "Lora, LoraCyr" }, [
    h("div", { flexDirection: "column", justifyContent: "space-between", width: 760, padding: "64px 56px 56px 72px" }, [
      h("div", { flexDirection: "column" }, [
        h("div", { fontFamily: "Mono, MonoCyr", fontSize: 24, color: "#b5532d", letterSpacing: 2, textTransform: "uppercase" }, kicker),
        h("div", { fontSize: title.length > 40 ? 58 : 70, lineHeight: 1.08, color: "#2a2520", marginTop: 22, letterSpacing: -1 }, title),
        h("div", { fontFamily: "Mono, MonoCyr", fontSize: 24, lineHeight: 1.45, color: "#6f665c", marginTop: 24 }, sub.length > 120 ? sub.slice(0, 117) + "…" : sub),
      ]),
      h("div", { alignItems: "center", justifyContent: "space-between" }, [
        h("div", { gap: 10 }, tags.slice(0, 3).map((t) => h("div", { fontFamily: "Mono, MonoCyr", fontSize: 20, color: "#b5532d", background: "#fbe3cf", borderRadius: 30, padding: "6px 16px" }, `#${t}`))),
        h("div", { fontFamily: "Mono, MonoCyr", fontSize: 24, color: "#2a2520" }, "impelix.space"),
      ]),
    ]),
    h("div", { width: 440, height: 630 }),
  ]);
  const svg = await satori(card as unknown as Parameters<typeof satori>[0], { width: 1200, height: 630, fonts: FONTS });
  // the right panel is the post's generative cover, nested as plain SVG (resvg renders its grain filter)
  const art = coverSvg(id, cover, HEX_PALETTE, "og", [440, 630]).replace('width="100%" height="100%"', 'x="760" y="0" width="440" height="630"');
  const full = svg.replace(/<\/svg>\s*$/, `${art}</svg>`);
  const png = new Resvg(full, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
}
