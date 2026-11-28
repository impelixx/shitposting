// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://impelix.dev",
  integrations: [mdx(), react(), sitemap()],
  markdown: {
    shikiConfig: { theme: "github-light", wrap: true },
  },
  vite: {
    ssr: { noExternal: ["three", "@react-three/fiber", "@react-three/drei", "@react-three/postprocessing", "postprocessing"] },
  },
});
