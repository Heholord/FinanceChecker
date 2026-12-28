import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue2";

export default defineConfig(({ command, mode }) => ({
  // The public site is served from a subpath. Getting this wrong silently breaks
  // gh-pages, so it stays explicit rather than inferring from env vars.
  base: command === "build" ? "/FinanceChecker/" : "/",
  plugins: [vue()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
    // Vite does not resolve .vue by default the way @vue/cli did, and every
    // existing import here is extensionless. Listing it avoids touching every file.
    extensions: [".mjs", ".js", ".json", ".vue"],
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify(
      mode === "production" ? "production" : "development"
    ),
  },
  css: {
    preprocessorOptions: {
      // Replaces vue.config.js's additionalData; the "~@/" tilde form is
      // a webpack convention Vite does not understand.
      scss: { additionalData: `@import "@/variables.scss";` },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
  },
  server: {
    host: true,
    port: 8080,
  },
  test: {
    // Scoped on purpose: everything under src/plugin is plain JS, which is what
    // makes these tests portable across the Vue 3 port. No component mounting.
    include: ["src/plugin/**/*.test.js"],
    environment: "node",
  },
}));
