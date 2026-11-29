// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://impelix.dev",
  integrations: [mdx(), react(), sitemap()],
  markdown: {
    shikiConfig: { themes: { light: "github-light", dark: "github-dark" }, wrap: true },
  },
  vite: {
    ssr: { noExternal: ["three", "@react-three/fiber", "@react-three/drei", "@react-three/postprocessing", "postprocessing"] },
  },
});
