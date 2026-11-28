import type { APIContext } from "astro";
import { getPosts } from "../lib/posts";

export async function GET({ site }: APIContext) {
  const posts = await getPosts();
  const base = site!.toString().replace(/\/$/, "");
  const lines = [
    "# impelix blog", "> То, что не поместилось в канал знатока, но написать надо", "",
    "Personal technical blog by impelix. Articles about programming, graphics, tools and life.", `Site: ${base}`, "",
    "## Articles", "", ...posts.map((p) => `- [${p.data.title}](${base}/posts/${p.id}/): ${p.data.description}`), "",
    "## Navigation", "", `- [All posts](${base})`, `- [Tags](${base}/tags)`, `- [About](${base}/about)`, `- [RSS](${base}/rss.xml)`,
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
