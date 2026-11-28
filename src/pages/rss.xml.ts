import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getPosts } from "../lib/posts";

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: "impelix blog",
    description: "То, что не поместилось в канал знатока, но написать надо",
    site: context.site!,
    items: posts.map((p) => ({ title: p.data.title, description: p.data.description, pubDate: p.data.date, link: `/posts/${p.id}/`, categories: p.data.tags })),
    customData: "<language>ru</language>",
  });
}
