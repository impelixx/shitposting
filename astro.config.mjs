// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import expressiveCode from "astro-expressive-code";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://impelix.space",
  integrations: [
    // code blocks: file names, copy button, marked lines; follows the site theme (data-theme on <html>)
    expressiveCode({
      themes: ["github-light", "github-dark"],
      themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
      useDarkModeMediaQuery: false,
      styleOverrides: {
        borderRadius: "12px",
        codeFontFamily: "var(--font-mono)",
        codeFontSize: "14px",
        uiFontFamily: "var(--font-sans)",
        frames: { shadowColor: "transparent" },
      },
    }),
    mdx(),
    react(),
    sitemap(),
  ],
  vite: {
    ssr: { noExternal: ["three", "@react-three/fiber", "@react-three/drei", "@react-three/postprocessing", "postprocessing"] },
  },
});
